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
import { bestLevel } from '../../common/auth/levels';
import { LimitCode, LimitReached, useLimit } from '../../common/auth/limits';
import { onShift, tillHeld } from '../../common/auth/on-shift';
import { clock } from '../../common/clock';

/** S-15, V3-62: the evening limit each kind of yes counts against. */
const LIMIT_OF_KIND: Partial<Record<ApprovalKind, LimitCode>> = {
  DISCOUNT: 'GIVE_AWAY',
  VOID_LINE: 'TAKE_OFF',
};
/** Asks about money at the till: the answerer is on shift here (T19-D17). */
const TILL_KINDS: ApprovalKind[] = ['REFUND', 'TILL_VARIANCE', 'VOID_LINE', 'DISCOUNT'];
/** What a supervisor holding a till may do alone after the climb (V3-62). */
const ALONE_KINDS: ApprovalKind[] = ['DISCOUNT', 'VOID_LINE'];
export const ACT_ALONE_KEY = 'pos:approvals:act-alone';
export const CHECK_ALONE_KEY = 'pos:approvals:check';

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
   * Why the thing asked about can no longer be done (the line was voided or
   * paid, the bill closed), checked under the same transaction before an approval. A reason
   * cancels the request instead of leaving it waiting and climbing for ever.
   */
  stale?(tx: Tx, req: ApprovalRequest): Promise<string | null>;
  /** When the request is cancelled as stale, inside that transaction. */
  cancel?(tx: Tx, req: ApprovalRequest): Promise<void>;
  /** After the answer commits (events that must follow the write). */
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
 * Requests for approval (07-scenarios-and-rules.md, Sensitive actions; 04-alerts.md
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
    const now = clock.now();
    const minutes = await this.climbMinutes(ctx.organizationId, tx);
    // T19 part 5 (S-16, V3-62): where it goes.
    const routed = await this.route(tx, ctx, args.requestedById, args.level);
    args = { ...args, level: routed.level };
    const created = await tx.approvalRequest.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        number: await allocateNumber(tx, 'approvalRequest', ctx.branchId),
        kind: args.kind,
        level: args.level,
        subjectType: args.subjectType,
        subjectId: args.subjectId,
        summary: args.summary,
        amount: args.amount ?? null,
        payload: args.payload ?? Prisma.JsonNull,
        requestedById: args.requestedById,
        requestedAt: now,
        climbedToId: routed.climbedToId,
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
  async sweepClimbs(ctx: Ctx, now = clock.now()) {
    const due = await this.prisma.approvalRequest.findMany({
      where: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        status: 'PENDING',
        climbedAt: null,
        climbsAt: { lte: now },
      },
      select: { id: true, requestedById: true, climbedToId: true },
    });
    for (const r of due) {
      // T19 part 5: it climbs to the managers, or to a manager's stand-in when none is on shift.
      const to =
        r.climbedToId ?? (await this.awayManagersStandIn(this.prisma, ctx, r.requestedById));
      const done = await this.prisma.approvalRequest.updateMany({
        where: { id: r.id, climbedAt: null, status: 'PENDING' },
        data: { climbedAt: now, climbedToId: to },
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
    // Who may answer is judged on the roles of this branch.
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
    // The person who asked, or someone who may answer; nobody else reads a request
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
    o: { version?: number; amount?: string } = {},
  ) {
    // The approver's rights in this branch, not every role in the token.
    const here = await rightsHere(this.prisma, approver.id, ctx);
    return this.answer(ctx, id, approver.id, here.permissions, decision, 'APPROVALS', note, o);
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
    o: { version?: number; amount?: string } = {},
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
    // A try is taken atomically BEFORE the PIN is checked, so PINs sent at once cannot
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

    // The device's own limit too (five wrong PINs in fifteen minutes, one check
    // at a time), so a waiter who may now ask freely cannot try five PINs per request.
    const approver = await underPinTries(
      this.prisma,
      requester.id,
      ctx.branchId,
      'approval',
      async (tx) => {
        const u = await tx.user.findUnique({
          where: { id: await this.quickPin.ownerOf(tx, ctx.branchId, String(pin)) },
          include: {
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
    // T19-D3: the PIN's owner's rights here, from the one resolver (extras, stand-ins, removals).
    const perms = (await rightsHere(this.prisma, approver!.id, ctx)).permissions;
    return this.answer(ctx, id, approver!.id, perms, decision, 'PIN_ON_DEVICE', note, o);
  }

  private async answer(
    ctx: Ctx,
    id: string,
    approverId: string,
    permissions: string[],
    decision: 'APPROVE' | 'DECLINE',
    via: ApprovalChannel,
    note?: string,
    o: { version?: number; amount?: string } = {},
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
    // T19 part 5: the answer is for this ask, at this version and amount, once (RS48).
    if (o.version != null && o.version !== req.version)
      throw new ConflictException({
        code: 'ASK_CHANGED',
        message: 'The ask changed: read it again',
      });
    if (o.amount != null && (req.amount == null || !new Prisma.Decimal(o.amount).eq(req.amount)))
      throw new ConflictException({
        code: 'ASK_CHANGED',
        message: 'The amount is not the one asked',
      });
    const who = await this.whoMayAnswer(ctx, req, approverId, via === 'PIN_ON_DEVICE');
    const effect = this.effects.get(req.kind);
    if (!effect) throw new ConflictException(`No engine answers ${req.kind} requests`);

    const now = new Date();
    const status = decision === 'APPROVE' ? 'APPROVED' : 'DECLINED';
    // S-15: a yes from anybody below the manager counts against their own evening limit, with
    // their own word (T21A 0d: not only level 3). The manager's stand-in answers as the manager.
    const limitCode =
      decision === 'APPROVE' && who.level > 1 ? LIMIT_OF_KIND[req.kind] : undefined;
    const grantLimit = decision === 'APPROVE' ? who.grantLimit : null;
    let done: ApprovalRequest;
    try {
      done = await this.prisma.$transaction(
        async (tx) => {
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
            if (limitCode && fresh.amount && new Prisma.Decimal(fresh.amount).gt(0)) {
              await useLimit(tx, ctx, {
                code: limitCode,
                userId: approverId,
                byUserId: approverId,
                amount: fresh.amount,
                how: 'yes',
                subjectType: 'ApprovalRequest',
                subjectId: fresh.id,
                approvalId: fresh.id,
              });
            }
            // T21A 0c: the right's own limit, for one act or for the evening.
            if (grantLimit && fresh.amount && new Prisma.Decimal(fresh.amount).gt(0)) {
              const amt = new Prisma.Decimal(fresh.amount);
              if (grantLimit.per === 'ACT') {
                if (amt.gt(grantLimit.amount))
                  throw new LimitReached('ANSWER', grantLimit.amount, new Prisma.Decimal(0), amt);
              } else {
                await useLimit(tx, ctx, {
                  code: 'ANSWER',
                  limit: grantLimit.amount,
                  userId: approverId,
                  byUserId: approverId,
                  amount: amt,
                  how: 'yes',
                  subjectType: 'ApprovalRequest',
                  subjectId: fresh.id,
                  approvalId: fresh.id,
                });
              }
            }
            await effect.approve(tx, fresh, approverId);
          } else await effect.decline(tx, fresh, approverId);
          return fresh;
        },
        { timeout: 20_000, maxWait: 20_000 },
      );
    } catch (e) {
      if (e instanceof LimitReached) {
        // S-15: above her limit the question goes to the manager by itself.
        await this.prisma.approvalRequest.updateMany({
          where: { id: req.id, status: 'PENDING' },
          data: { level: 'MANAGER', climbedAt: new Date() },
        });
        const body = e.getResponse() as Record<string, unknown>;
        throw new ConflictException({ ...body, code: 'LIMIT_REACHED', goneTo: 'MANAGER' });
      }
      if (!(e instanceof StaleRequest)) throw e;
      // The thing asked about changed meanwhile; the request is cancelled with the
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
        standInFor: who.standInFor,
      },
    });
    return { ...this.shape(done), answeredBy: await this.answeredBy(approverId, who.standInFor) };
  }

  /** RS21: an accepted stand-in between these two, either way round, now. */
  private standInPair(ctx: Ctx, a: string, b: string, db: Tx | PrismaService = this.prisma) {
    const at = clock.now();
    return (db as Tx).standIn.findFirst({
      where: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        status: 'ACCEPTED',
        fromAt: { lte: at },
        untilAt: { gt: at },
        OR: [
          { coveredUserId: a, standInUserId: b },
          { coveredUserId: b, standInUserId: a },
        ],
      },
    });
  }

  /**
   * T19 part 5, the rules every channel obeys before an answer: not the asker (checked before),
   * never the two of a stand-in (RS21), on shift here for an ask about money at the till, and not
   * a supervisor who holds a till (S-16) for an ask made since she took it. The owner is on
   * shift wherever he is (RS5).
   */
  private async whoMayAnswer(ctx: Ctx, req: ApprovalRequest, approverId: string, pinHere = false) {
    const here = await rightsHere(this.prisma, approverId, ctx);
    const ownLevel = bestLevel(here.jobRoles);
    const via = here.sources.find(
      (s) => (s.key === ANSWER_KEY || s.key === ANSWER_MANAGER_KEY) && s.from === 'STAND_IN',
    );
    const ownSource = here.sources.find(
      (s) => (s.key === ANSWER_KEY || s.key === ANSWER_MANAGER_KEY) && s.from !== 'STAND_IN',
    );
    // T21A 0a: a stand-in is never the second person for giving a right (RS17).
    if (req.kind === 'GRANT' && here.sources.some((s) => s.from === 'STAND_IN'))
      throw new ForbiddenException({
        code: 'STAND_IN_NOT_SECOND',
        message: 'A stand-in is never the second person for giving a right',
      });
    // T21A 0e: answering in somebody's place is answering at their level, with both names.
    const needsManager = req.level === 'MANAGER';
    const throughStandIn =
      !!via &&
      (!ownSource ||
        (needsManager && via.key === ANSWER_MANAGER_KEY && ownSource.key !== ANSWER_MANAGER_KEY));
    let level = ownLevel;
    let standInFor: string | null = null;
    if (throughStandIn && via?.standInForId) {
      standInFor = via.standInForId;
      const theirs = await rightsHere(this.prisma, standInFor, ctx, { noStandIn: true });
      level = Math.min(ownLevel, bestLevel(theirs.jobRoles));
    }
    // T21A 0c: a right to answer given with its own limit carries that limit.
    const own = !throughStandIn ? ownSource : undefined;
    const grantLimit =
      own?.from === 'EXTRA' && own.limitAmount
        ? { amount: new Prisma.Decimal(own.limitAmount), per: own.limitPer ?? 'EVENING' }
        : null;
    if (await this.standInPair(ctx, approverId, req.requestedById))
      throw new ForbiddenException({
        code: 'STAND_IN_PAIR',
        message: 'A stand-in and the one they stand for never answer each other (RS21)',
      });
    const handedTo = (req.payload as any)?.handedToId;
    if (handedTo && handedTo === approverId)
      throw new ForbiddenException({
        code: 'OWN_REQUEST',
        message: 'This ask was handed to you: someone else answers it',
      });
    if (TILL_KINDS.includes(req.kind) && level !== 0) {
      // T19-D32: a PIN typed on this branch's terminal, at the asker's side, is the person here
      // now (RS46: active at that branch); the PIN is matched in this branch only.
      if (!pinHere && !(await onShift(this.prisma, ctx, approverId)))
        throw new ForbiddenException({
          code: 'NOT_ON_SHIFT',
          message: 'Only someone on shift here answers this (T19 part 5)',
        });
      // T21A 0d: everybody below the manager who holds a till answers nothing new (S-16).
      if (level > 1) {
        const till = await tillHeld(this.prisma, ctx, approverId);
        if (till && req.requestedAt >= till.openedAt)
          throw new ForbiddenException({
            code: 'HOLDS_A_TILL',
            message: 'Somebody holding a till answers nothing new: the manager does (S-16)',
          });
      }
    }
    return { level, standInFor, grantLimit };
  }

  /** T21A 0e: the names on an answer: who answered, and for whom. */
  private async answeredBy(userId: string, forUserId: string | null) {
    const ids = forUserId ? [userId, forUserId] : [userId];
    const us = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, firstName: true, lastName: true, displayName: true },
    });
    const nameOf = (id: string) => {
      const u = us.find((x) => x.id === id);
      return u ? (u.displayName ?? [u.firstName, u.lastName].filter(Boolean).join(' ')) : null;
    };
    return {
      userId,
      name: nameOf(userId),
      forUserId,
      forName: forUserId ? nameOf(forUserId) : null,
    };
  }

  /**
   * S-16 and V3-62: who an ask goes to. A supervisor who holds a till asks the manager. A manager
   * who is not on shift has his stand-in asked in his place (`climbedToId`).
   */
  async route(tx: Tx, ctx: Ctx, askerId: string, level: ApprovalLevel) {
    let lv = level;
    const asker = await rightsHere(tx, askerId, ctx);
    if (
      lv === 'SUPERVISOR' &&
      bestLevel(asker.jobRoles) === 3 &&
      (await tillHeld(tx, ctx, askerId))
    )
      lv = 'MANAGER';
    let to: string | null = null;
    if (lv === 'MANAGER') to = await this.awayManagersStandIn(tx, ctx, askerId);
    return { level: lv, climbedToId: to };
  }

  /** The stand-in of a manager, when no manager is on shift here (RS21). */
  private async awayManagersStandIn(tx: Tx | PrismaService, ctx: Ctx, askerId: string) {
    const shifts = await (tx as Tx).shift.findMany({
      where: { branchId: ctx.branchId, status: 'OPEN', NOT: { openedById: askerId } },
      select: { openedById: true },
    });
    for (const s of shifts) {
      const r = await rightsHere(tx, s.openedById, ctx, { noStandIn: true });
      if (r.permissions.includes(ANSWER_MANAGER_KEY) && !r.jobRoles.includes('OWNER')) return null;
    }
    const at = clock.now();
    const sis = await (tx as Tx).standIn.findMany({
      where: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        status: 'ACCEPTED',
        fromAt: { lte: at },
        untilAt: { gt: at },
      },
      orderBy: { createdAt: 'asc' },
    });
    for (const s of sis) {
      if (s.standInUserId === askerId || s.coveredUserId === askerId) continue;
      const covered = await rightsHere(tx, s.coveredUserId, ctx, { noStandIn: true });
      if (covered.permissions.includes(ANSWER_MANAGER_KEY)) return s.standInUserId;
    }
    return null;
  }

  /**
   * V3-62: nobody answered in the venue's wait (3 minutes): the supervisor who asked, holding a
   * till, acts alone, up to her evening limit (S-15 counted too). It is not an answer: nobody is
   * named as deciding; it is marked "acted alone", told to the managers, first on the owner's
   * list until someone checks it.
   */
  async actAlone(ctx: Ctx, userId: string, id: string, o: { version?: number } = {}) {
    const req = await this.prisma.approvalRequest.findFirst({
      where: { id, orgId: ctx.organizationId, branchId: ctx.branchId },
    });
    if (!req) throw new NotFoundException('Request not found');
    if (req.requestedById !== userId)
      throw new ForbiddenException({
        code: 'NOT_YOURS',
        message: 'Only the one who asked acts alone',
      });
    if (req.status !== 'PENDING') throw new ConflictException(`Request is ${req.status}`);
    if (o.version != null && o.version !== req.version)
      throw new ConflictException({
        code: 'ASK_CHANGED',
        message: 'The ask changed: read it again',
      });
    if (!ALONE_KINDS.includes(req.kind))
      throw new ForbiddenException({
        code: 'NOT_ALONE',
        message: 'This kind of ask is never done alone',
      });
    const here = await rightsHere(this.prisma, userId, ctx);
    if (!here.permissions.includes(ACT_ALONE_KEY))
      throw new ForbiddenException({ code: 'NO_RIGHT', message: 'You may not act alone' });
    if (!(await tillHeld(this.prisma, ctx, userId)))
      throw new ForbiddenException({
        code: 'NO_TILL',
        message: 'Only a supervisor who holds a till acts alone (V3-62)',
      });
    const minutes = await this.climbMinutes(ctx.organizationId);
    const now = clock.now();
    if (now.getTime() - req.requestedAt.getTime() < minutes * 60_000)
      throw new ConflictException({
        code: 'TOO_SOON',
        message: `Wait ${minutes} minutes for an answer first`,
      });
    const effect = this.effects.get(req.kind);
    if (!effect) throw new ConflictException(`No engine answers ${req.kind} requests`);
    const amount = new Prisma.Decimal(req.amount ?? 0);
    const done = await this.prisma.$transaction(
      async (tx) => {
        const claimed = await tx.approvalRequest.updateMany({
          where: { id: req.id, status: 'PENDING', version: req.version },
          data: {
            status: 'APPROVED',
            actedAlone: true,
            decidedAt: now,
            decisionNote: 'Acted alone: nobody answered',
          },
        });
        if (claimed.count !== 1) throw new ConflictException('Request already answered');
        const fresh = await tx.approvalRequest.findUniqueOrThrow({ where: { id: req.id } });
        const why = effect.stale ? await effect.stale(tx, fresh) : null;
        if (why)
          throw new ConflictException({
            code: 'REQUEST_STALE',
            message: `This request can no longer be done: ${why}`,
          });
        if (amount.gt(0)) {
          const use = {
            userId,
            byUserId: userId,
            amount,
            subjectType: 'ApprovalRequest',
            subjectId: req.id,
            approvalId: req.id,
            at: now,
          };
          await useLimit(tx, ctx, { ...use, code: 'ACT_ALONE', how: 'alone' });
          const also = LIMIT_OF_KIND[req.kind];
          if (also) await useLimit(tx, ctx, { ...use, code: also, how: 'own' });
        }
        await effect.approve(tx, fresh, userId);
        if (this.alerts) {
          for (const k of ['APPROVAL_WAITING', 'TILL_DIFFERENCE'] as const)
            await this.alerts.clear(tx, ctx, k, 'ApprovalRequest', req.id, 'acted alone');
          await this.alerts.raise(tx, ctx, {
            kind: 'ACTED_ALONE',
            subjectType: 'ApprovalRequest',
            subjectId: req.id,
            summary: `Acted alone: ${req.summary}`,
            payload: { kind: req.kind, amount: amount.toFixed(2), by: userId },
          });
        }
        return fresh;
      },
      { timeout: 20_000, maxWait: 20_000 },
    );
    if (effect.after) await effect.after(done, 'APPROVE', userId);
    await this.audit.log({
      actorUserId: userId,
      action: 'APPROVAL_ACTED_ALONE',
      entityType: 'ApprovalRequest',
      entityId: req.id,
      metadata: { branchId: ctx.branchId, kind: req.kind, amount: amount.toFixed(2) },
    });
    return this.shape(done);
  }

  /** A manager checks an act done alone; it leaves the owner's list. Never the one who acted. */
  async checkAlone(ctx: Ctx, userId: string, id: string, note?: string) {
    const req = await this.prisma.approvalRequest.findFirst({
      where: { id, orgId: ctx.organizationId, branchId: ctx.branchId, actedAlone: true },
    });
    if (!req) throw new NotFoundException('Not an act done alone');
    if (req.requestedById === userId)
      throw new ForbiddenException({
        code: 'OWN_REQUEST',
        message: 'Someone else checks what you did alone',
      });
    const here = await rightsHere(this.prisma, userId, ctx);
    if (!here.permissions.includes(CHECK_ALONE_KEY))
      throw new ForbiddenException({ code: 'NO_RIGHT', message: 'You may not check this' });
    const n = await this.prisma.approvalRequest.updateMany({
      where: { id, checkedAt: null },
      data: {
        checkedById: userId,
        checkedAt: clock.now(),
        decisionNote: note ? `Acted alone; checked: ${note}` : undefined,
      },
    });
    if (n.count !== 1) throw new ConflictException('Already checked');
    if (this.alerts)
      await this.alerts.clear(this.prisma, ctx, 'ACTED_ALONE', 'ApprovalRequest', id, 'checked');
    await this.audit.log({
      actorUserId: userId,
      action: 'APPROVAL_ALONE_CHECKED',
      entityType: 'ApprovalRequest',
      entityId: id,
      metadata: { branchId: ctx.branchId },
    });
    return this.shape(await this.prisma.approvalRequest.findUniqueOrThrow({ where: { id } }));
  }
}
