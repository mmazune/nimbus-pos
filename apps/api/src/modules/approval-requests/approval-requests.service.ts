import { allocateNumber } from '../../common/numbering/allocate';
import { PinRefusal, underPinTries } from '../../common/pin/pin-on-device';
import { rightsHere } from '../../common/auth/rights-here';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  Optional,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import {
  ApprovalChannel,
  ApprovalKind,
  ApprovalLevel,
  ApprovalRequest,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { QuickPinService } from '../auth/quick-pin.service';
import { SAFE_USER_SELECT } from '../../common/projection/people';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';

/** Answer a request at supervisor level (supervisor, manager, owner). */
export const ANSWER_KEY = 'pos:approvals:answer';
/** Answer a request at manager level (manager, owner). */
export const ANSWER_MANAGER_KEY = 'pos:approvals:answer-manager';

export const MAX_PIN_TRIES_PER_REQUEST = 5;

type Tx = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId: string };

/** What happens to the thing that asked, when its request is answered. */
export interface ApprovalEffect {
  approve(tx: Tx, req: ApprovalRequest, approverId: string): Promise<void>;
  decline(tx: Tx, req: ApprovalRequest, approverId: string): Promise<void>;
  /**
   * T13 phase 1: why the thing asked about can no longer be done (the line was voided or
   * paid, the bill closed), checked under the same transaction before an approval. A reason
   * cancels the request instead of leaving it waiting and climbing for ever.
   */
  stale?(tx: Tx, req: ApprovalRequest): Promise<string | null>;
  /** T13 phase 1: when the request is cancelled as stale, inside that transaction. */
  cancel?(tx: Tx, req: ApprovalRequest): Promise<void>;
  /** T13 phase 1: after the answer commits (events that must follow the write). */
  after?(req: ApprovalRequest, decision: 'APPROVE' | 'DECLINE', approverId: string): Promise<void>;
}

/** Thrown inside the answer's transaction when the request went stale; it rolls back the claim. */
class StaleRequest extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

export function mayAnswer(permissions: string[], level: ApprovalLevel): boolean {
  return level === ApprovalLevel.MANAGER
    ? permissions.includes(ANSWER_MANAGER_KEY)
    : permissions.includes(ANSWER_KEY) || permissions.includes(ANSWER_MANAGER_KEY);
}

/**
 * T6 — requests for approval (07-scenarios-and-rules.md, Sensitive actions; 04-alerts.md
 * APPROVAL_WAITING). A request is answered either by a supervisor typing their PIN on the
 * device that asked, or from Approvals. A supervisor-level request climbs after the venue's
 * wait: from then on managers are asked too. The climb is worked out when anyone reads or
 * answers (no queue), so it is exact to the minute it is next looked at.
 */
@Injectable()
export class ApprovalRequestsService {
  private readonly effects = new Map<ApprovalKind, ApprovalEffect>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly quickPin: QuickPinService,
    @Optional() private readonly alerts?: StaffAlertsService,
  ) {}

  registerEffect(kind: ApprovalKind, effect: ApprovalEffect) {
    this.effects.set(kind, effect);
  }

  async climbMinutes(orgId: string, tx: Tx | PrismaService = this.prisma): Promise<number> {
    const s = await tx.orgSettings.findUnique({
      where: { orgId },
      select: { approvalClimbMinutes: true },
    });
    return s?.approvalClimbMinutes ?? 3;
  }

  /** Made by the engine that needs the answer (refund, till), inside its own transaction. */
  async open(
    tx: Tx,
    ctx: Ctx,
    args: {
      kind: ApprovalKind;
      level: ApprovalLevel;
      subjectType: string;
      subjectId: string;
      summary: string;
      amount?: Prisma.Decimal | string | null;
      payload?: Prisma.InputJsonValue;
      requestedById: string;
    },
  ) {
    const now = new Date();
    const minutes = await this.climbMinutes(ctx.organizationId, tx);
    const created = await tx.approvalRequest.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        number: await allocateNumber(tx, 'approvalRequest', ctx.branchId), // T13 phase 2
        kind: args.kind,
        level: args.level,
        subjectType: args.subjectType,
        subjectId: args.subjectId,
        summary: args.summary,
        amount: args.amount ?? null,
        payload: args.payload ?? Prisma.JsonNull,
        requestedById: args.requestedById,
        requestedAt: now,
        // A manager-level request has nowhere higher to climb.
        climbsAt:
          args.level === ApprovalLevel.SUPERVISOR
            ? new Date(now.getTime() + minutes * 60_000)
            : null,
      },
    });
    // T9 phase 2 (04-alerts.md): the request is an alert to the supervisors on shift, climbing
    // to the managers with the request; a manager-level one is the managers' from the start.
    if (this.alerts) {
      const kind = args.kind === 'TILL_VARIANCE' ? 'TILL_DIFFERENCE' : 'APPROVAL_WAITING';
      await this.alerts.raise(tx, ctx, {
        kind,
        subjectType: 'ApprovalRequest',
        subjectId: created.id,
        summary: args.summary,
        payload: { kind: args.kind, level: args.level },
      });
      await tx.staffAlert.updateMany({
        where: { subjectType: 'ApprovalRequest', subjectId: created.id, state: 'OPEN' },
        data:
          args.level === ApprovalLevel.SUPERVISOR
            ? { climbsAt: created.climbsAt }
            : { climbsAt: now, climbedAt: now },
      });
    }
    return created;
  }

  /** Marks every due request as climbed. Safe to call any time; idempotent. */
  async sweepClimbs(ctx: Ctx, now = new Date()) {
    const due = await this.prisma.approvalRequest.findMany({
      where: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        status: 'PENDING',
        climbedAt: null,
        climbsAt: { lte: now },
      },
      select: { id: true },
    });
    for (const r of due) {
      const done = await this.prisma.approvalRequest.updateMany({
        where: { id: r.id, climbedAt: null, status: 'PENDING' },
        data: { climbedAt: now },
      });
      if (done.count === 1) {
        await this.audit.log({
          actorUserId: null,
          action: 'APPROVAL_CLIMBED',
          entityType: 'ApprovalRequest',
          entityId: r.id,
          metadata: { branchId: ctx.branchId, climbedAt: now.toISOString(), to: 'MANAGER' },
        });
      }
    }
    return due.length;
  }

  private shape(
    r: ApprovalRequest & { requestedBy?: unknown; decidedBy?: unknown },
    now = new Date(),
  ) {
    const askedOf: string[] = r.level === 'MANAGER' ? ['Manager'] : ['Supervisor'];
    if (r.level === 'SUPERVISOR' && r.climbedAt) askedOf.push('Manager');
    return {
      ...r,
      askedOf,
      waitingSeconds: Math.max(0, Math.floor((now.getTime() - r.requestedAt.getTime()) / 1000)),
    };
  }

  /**
   * `waiting` (default): what this person may answer now. A supervisor sees supervisor-level
   * requests; a manager sees manager-level ones and every supervisor-level one that has
   * climbed. `mine`: what this person asked. `all`: every request in the branch, for anyone
   * who may answer at either level.
   */
  async list(
    ctx: Ctx,
    user: { id: string; permissions: string[] },
    scope: 'waiting' | 'mine' | 'all' = 'waiting',
  ) {
    // T13 (RT9 F25): who may answer is judged on the roles of this branch.
    user = { id: user.id, permissions: (await rightsHere(this.prisma, user.id, ctx)).permissions };
    await this.sweepClimbs(ctx);
    const base: Prisma.ApprovalRequestWhereInput = {
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
    };
    let where: Prisma.ApprovalRequestWhereInput;
    const canSup = mayAnswer(user.permissions, 'SUPERVISOR');
    const canMgr = mayAnswer(user.permissions, 'MANAGER');
    if (scope === 'mine') {
      where = { ...base, requestedById: user.id };
    } else if (scope === 'all') {
      if (!canSup) throw new ForbiddenException('Only someone who answers requests sees them all');
      where = base;
    } else {
      const or: Prisma.ApprovalRequestWhereInput[] = [];
      if (canMgr) {
        or.push({ level: 'MANAGER' }, { level: 'SUPERVISOR', climbedAt: { not: null } });
      }
      if (canSup && !user.permissions.includes(ANSWER_MANAGER_KEY))
        or.push({ level: 'SUPERVISOR' });
      if (or.length === 0) return { data: [], total: 0 };
      where = { ...base, status: 'PENDING', OR: or, NOT: { requestedById: user.id } };
    }
    const rows = await this.prisma.approvalRequest.findMany({
      where,
      orderBy: { requestedAt: 'asc' },
      take: 100,
    });
    const now = new Date();
    return { data: rows.map((r) => this.shape(r, now)), total: rows.length };
  }

  async get(ctx: Ctx, id: string, viewer?: { id: string; permissions: string[] }) {
    if (viewer) {
      viewer = {
        id: viewer.id,
        permissions: (await rightsHere(this.prisma, viewer.id, ctx)).permissions,
      };
    }
    await this.sweepClimbs(ctx);
    const r = await this.prisma.approvalRequest.findFirst({
      where: { id, orgId: ctx.organizationId, branchId: ctx.branchId },
    });
    if (!r) throw new NotFoundException('Request not found');
    // RT6 R8: the person who asked, or someone who may answer; nobody else reads a request
    // (a till's holds the counted and expected cash). 404, so its existence is not confirmed.
    if (
      viewer &&
      r.requestedById !== viewer.id &&
      !viewer.permissions.includes(ANSWER_KEY) &&
      !viewer.permissions.includes(ANSWER_MANAGER_KEY)
    ) {
      throw new NotFoundException('Request not found');
    }
    const [requestedBy, decidedBy] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: r.requestedById }, select: SAFE_USER_SELECT }),
      r.decidedById
        ? this.prisma.user.findUnique({ where: { id: r.decidedById }, select: SAFE_USER_SELECT })
        : null,
    ]);
    return { ...this.shape(r), requestedBy, decidedBy };
  }

  /** From Approvals: the signed-in approver answers. */
  async decide(
    ctx: Ctx,
    approver: { id: string; permissions: string[] },
    id: string,
    decision: 'APPROVE' | 'DECLINE',
    note?: string,
  ) {
    // T13 (RT9 F25): the approver's rights in this branch, not every role in the token.
    const here = await rightsHere(this.prisma, approver.id, ctx);
    return this.answer(ctx, id, approver.id, here.permissions, decision, 'APPROVALS', note);
  }

  /**
   * On the device that asked: the requester's session sends a supervisor's (or, for a
   * manager-level request, a manager's) PIN. The PIN is matched in this branch like a PIN
   * sign-in; it is never stored, logged or returned. Five wrong PINs close this door for the
   * request (Approvals still works).
   */
  async answerWithPin(
    ctx: Ctx,
    requester: { id: string },
    id: string,
    pin: string,
    decision: 'APPROVE' | 'DECLINE',
    note?: string,
  ) {
    const req = await this.prisma.approvalRequest.findFirst({
      where: { id, orgId: ctx.organizationId, branchId: ctx.branchId },
    });
    if (!req) throw new NotFoundException('Request not found');
    if (req.requestedById !== requester.id) {
      // Only the device that asked can be handed over; anyone else answers from Approvals.
      throw new ForbiddenException('Only the person who asked can take a PIN for this request');
    }
    if (req.status !== 'PENDING') throw new ConflictException(`Request is ${req.status}`);
    // RT6 R5: a try is taken atomically BEFORE the PIN is checked, so PINs sent at once cannot
    // all pass a count read earlier. Every PIN typed on the device uses one of the five.
    const taken = await this.prisma.$queryRaw<{ tries: number }[]>`
      UPDATE "approval_requests"
         SET "payload" = jsonb_set(COALESCE("payload", '{}'::jsonb), '{pinTries}',
               to_jsonb(COALESCE(("payload"->>'pinTries')::int, 0) + 1))
       WHERE "id" = ${req.id} AND "status" = 'PENDING'
         AND COALESCE(("payload"->>'pinTries')::int, 0) < ${MAX_PIN_TRIES_PER_REQUEST}
      RETURNING (("payload"->>'pinTries')::int) AS "tries"`;
    if (taken.length !== 1) {
      throw new HttpException(
        { code: 'PIN_TRIES_USED', message: 'Too many wrong PINs; answer it from Approvals' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const tries = taken[0].tries;

    // T13 (RT9 F15): the device's own limit too (five wrong PINs in fifteen minutes, one check
    // at a time), so a waiter who may now ask freely cannot try five PINs per request.
    const approver = await underPinTries(
      this.prisma,
      requester.id,
      ctx.branchId,
      'approval',
      async (tx) => {
        const u = await tx.user.findUnique({
          where: { pinLookupHash: this.quickPin.derivePinLookupHash(ctx.branchId, String(pin)) },
          include: {
            userRoles: {
              include: {
                role: { include: { rolePermissions: { include: { permission: true } } } },
              },
            },
            memberships: {
              where: { branchId: ctx.branchId, status: 'ACTIVE' },
              select: { id: true },
            },
          },
        });
        const ok =
          !!u &&
          u.isActive &&
          u.quickPinEnabled &&
          !!u.quickPinHash &&
          u.memberships.length > 0 &&
          !(u.pinLockedUntil && u.pinLockedUntil > new Date()) &&
          (await bcrypt.compare(String(pin), u.quickPinHash));
        if (!ok) {
          await this.audit.log({
            actorUserId: requester.id,
            action: 'APPROVAL_PIN_REFUSED',
            entityType: 'ApprovalRequest',
            entityId: req.id,
            metadata: { branchId: ctx.branchId, tries },
          });
          return new PinRefusal(
            new UnauthorizedException({
              code: 'PIN_NOT_RECOGNISED',
              message: 'PIN not recognised',
            }),
          );
        }
        return u!;
      },
    );
    const perms = [
      ...new Set(
        approver!.userRoles
          // RT6 R10: only roles that apply here (no org/branch on the role = everywhere).
          .filter(
            (ur) =>
              (!ur.orgId || ur.orgId === ctx.organizationId) &&
              (!ur.branchId || ur.branchId === ctx.branchId),
          )
          .flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.action)),
      ),
    ];
    return this.answer(ctx, id, approver!.id, perms, decision, 'PIN_ON_DEVICE', note);
  }

  private async answer(
    ctx: Ctx,
    id: string,
    approverId: string,
    permissions: string[],
    decision: 'APPROVE' | 'DECLINE',
    via: ApprovalChannel,
    note?: string,
  ) {
    if (decision !== 'APPROVE' && decision !== 'DECLINE') {
      throw new BadRequestException('decision must be APPROVE or DECLINE');
    }
    await this.sweepClimbs(ctx);
    const req = await this.prisma.approvalRequest.findFirst({
      where: { id, orgId: ctx.organizationId, branchId: ctx.branchId },
    });
    if (!req) throw new NotFoundException('Request not found');
    if (req.status !== 'PENDING') throw new ConflictException(`Request is ${req.status}`);
    if (req.requestedById === approverId) {
      throw new ForbiddenException({
        code: 'OWN_REQUEST',
        message: 'Someone else answers your request',
      });
    }
    if (!mayAnswer(permissions, req.level)) {
      throw new ForbiddenException({
        code: req.level === 'MANAGER' ? 'NEEDS_MANAGER' : 'NEEDS_SUPERVISOR',
        message:
          req.level === 'MANAGER' ? 'A manager answers this one' : 'A supervisor answers this one',
      });
    }
    const effect = this.effects.get(req.kind);
    if (!effect) throw new ConflictException(`No engine answers ${req.kind} requests`);

    const now = new Date();
    const status = decision === 'APPROVE' ? 'APPROVED' : 'DECLINED';
    let done: ApprovalRequest;
    try {
      done = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.approvalRequest.updateMany({
          where: { id: req.id, status: 'PENDING' },
          data: {
            status,
            decidedById: approverId,
            decidedAt: now,
            decidedVia: via,
            decisionNote: note ?? null,
          },
        });
        if (claimed.count !== 1) throw new ConflictException('Request already answered');
        if (this.alerts) {
          for (const k of ['APPROVAL_WAITING', 'TILL_DIFFERENCE'] as const) {
            await this.alerts.clear(tx, ctx, k, 'ApprovalRequest', req.id, 'answered');
          }
        }
        const fresh = await tx.approvalRequest.findUniqueOrThrow({ where: { id: req.id } });
        if (decision === 'APPROVE') {
          const why = effect.stale ? await effect.stale(tx, fresh) : null;
          if (why) throw new StaleRequest(why);
          await effect.approve(tx, fresh, approverId);
        } else await effect.decline(tx, fresh, approverId);
        return fresh;
      });
    } catch (e) {
      if (!(e instanceof StaleRequest)) throw e;
      // T13 phase 1: the thing asked about changed meanwhile; the request is cancelled with the
      // reason (never left PENDING and climbing), its alert cleared, and the answer says why.
      await this.prisma.$transaction(async (tx) => {
        const c = await tx.approvalRequest.updateMany({
          where: { id: req.id, status: 'PENDING' },
          data: {
            status: 'CANCELLED',
            decidedById: approverId,
            decidedAt: now,
            decidedVia: via,
            decisionNote: `Cancelled: ${e.reason}`,
          },
        });
        if (c.count === 1 && effect.cancel) await effect.cancel(tx, req);
        if (c.count === 1 && this.alerts) {
          for (const k of ['APPROVAL_WAITING', 'TILL_DIFFERENCE'] as const) {
            await this.alerts.clear(tx, ctx, k, 'ApprovalRequest', req.id, 'cancelled');
          }
        }
      });
      await this.audit.log({
        actorUserId: approverId,
        action: 'APPROVAL_CANCELLED',
        entityType: 'ApprovalRequest',
        entityId: req.id,
        metadata: { branchId: ctx.branchId, kind: req.kind, reason: e.reason },
      });
      throw new ConflictException({
        code: 'REQUEST_STALE',
        message: `This request can no longer be done: ${e.reason}`,
        reason: e.reason,
      });
    }
    if (effect.after) await effect.after(done, decision, approverId);

    await this.audit.log({
      actorUserId: approverId,
      action: decision === 'APPROVE' ? 'APPROVAL_GRANTED' : 'APPROVAL_DECLINED',
      entityType: 'ApprovalRequest',
      entityId: req.id,
      metadata: {
        branchId: ctx.branchId,
        kind: req.kind,
        subjectType: req.subjectType,
        subjectId: req.subjectId,
        via,
        climbed: !!req.climbedAt,
        requestedById: req.requestedById,
      },
    });
    return this.shape(done);
  }
}
