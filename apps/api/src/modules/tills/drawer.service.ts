import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CashMovementType, Prisma, TillSessionStatus, VarianceStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { personFromPin } from '../../common/money/digits';
import { useLimit } from '../../common/auth/limits';
import { onShift } from '../../common/auth/on-shift';
import { clock } from '../../common/clock';
import { QuickPinService } from '../auth/quick-pin.service';
import { ApprovalRequestsService } from '../approval-requests/approval-requests.service';
import { TillsService } from './tills.service';
import { drawerLockExclusive } from './drawer-lock';

type Ctx = { organizationId: string; branchId: string };

/** S-14: more than this off needs a reason and goes to the manager. */
export const COUNT_OFF_LIMIT = new Decimal(5000);

/**
 * T19 part 6: the drawer.
 *  - Take-over (V3-62): two people count, each with a PIN; the old till closes with its own
 *    difference; a new one opens in the new name with what was counted; someone else checks it.
 *  - A surprise count (B-TIL-009), with a second name.
 *  - A second name with PIN for the safe, a deposit and change money always; for a pay-out above
 *    20,000, and once one-name pay-outs pass 60,000 in an evening (S-12).
 *  - A count's answer never says what should have been there (S-13). More than 5,000 off needs a
 *    reason and goes to the manager (S-14).
 */
@Injectable()
export class DrawerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly quickPin: QuickPinService,
    private readonly tills: TillsService,
    private readonly approvals: ApprovalRequestsService,
  ) {}

  private hash = (b: string, p: string) => this.quickPin.derivePinLookupHash(b, p);

  /** The actor's own PIN, then a second person's: two names, never the same one. */
  private async twoNames(
    ctx: Ctx,
    actorId: string,
    pins: { myPin?: string; secondPin?: string },
    what: string,
  ) {
    if (!pins.secondPin)
      throw new BadRequestException({
        code: 'SECOND_NAME',
        message: 'A second person types their PIN (S-12)',
      });
    if (pins.myPin != null) {
      const me = await personFromPin(this.prisma, this.hash, ctx, pins.myPin, actorId, what, null);
      if (me !== actorId)
        throw new ForbiddenException({ code: 'NOT_YOUR_PIN', message: 'Type your own PIN first' });
    }
    const second = await personFromPin(
      this.prisma,
      this.hash,
      ctx,
      pins.secondPin,
      actorId,
      what,
      null,
    );
    if (second === actorId)
      throw new ForbiddenException({
        code: 'OWN_PIN',
        message: 'Someone else types the second PIN',
      });
    return second;
  }

  private async openTill(ctx: Ctx, id: string) {
    const t = await this.prisma.tillSession.findFirst({
      where: { id, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!t) throw new NotFoundException('Till session not found');
    if (t.status !== TillSessionStatus.OPEN) throw new ConflictException('The till is not open');
    return t;
  }

  /** A count off by more than 5,000 goes to the manager (S-14), as an ask on the till. */
  private async toManagerIfOff(
    tx: Prisma.TransactionClient,
    ctx: Ctx,
    tillId: string,
    diff: Decimal,
    why: string | undefined,
    askerId: string,
    code: string,
  ) {
    if (diff.abs().lte(COUNT_OFF_LIMIT)) return false;
    if (!why?.trim())
      throw new BadRequestException({
        code: 'COUNT_REASON',
        message: 'More than 5,000 off: say why (S-14)',
      });
    await this.approvals.open(tx, ctx, {
      kind: 'TILL_VARIANCE',
      level: 'MANAGER',
      subjectType: 'TillSession',
      subjectId: tillId,
      summary: `Drawer ${code} counted off by more than 5,000`,
      amount: diff.abs(),
      payload: { tillSessionId: tillId, why: why.trim() } as Prisma.InputJsonValue,
      requestedById: askerId,
    });
    return true;
  }

  /** V3-62: the drawer is taken over. Answer: the new till, never the expected or the difference. */
  async takeOver(
    ctx: Ctx,
    actorId: string,
    tillId: string,
    dto: { counted: string | number; myPin: string; secondPin: string; why?: string },
  ) {
    const old = await this.openTill(ctx, tillId);
    if (old.operatorUserId === actorId) throw new ConflictException('The till is already yours');
    const shift = await this.prisma.shift.findFirst({
      where: { branchId: ctx.branchId, openedById: actorId, status: 'OPEN' },
    });
    if (!shift)
      throw new BadRequestException({
        code: 'NO_SHIFT',
        message: 'Open your shift before taking a till',
      });
    const second = await this.twoNames(ctx, actorId, dto, 'take-over');
    const counted = new Decimal(dto.counted);
    if (counted.lt(0)) throw new BadRequestException('A count is not below zero');
    const out = await this.prisma.$transaction(async (tx) => {
      // T21A 0g: what should be there is worked out under the drawer's lock, inside this
      // transaction: a cash payment lands wholly before it (counted here) or after (the new till).
      await drawerLockExclusive(tx, ctx.branchId, old.tillCode);
      const now = clock.now();
      const expected = await this.tills.computeExpectedCash(
        old.id,
        old.openingFloat,
        ctx as any,
        tx,
        now,
      );
      const diff = counted.sub(expected);
      const claimed = await tx.tillSession.updateMany({
        where: { id: old.id, status: TillSessionStatus.OPEN },
        data: {
          status: TillSessionStatus.CLOSED,
          countedCash: counted,
          expectedCash: expected,
          variance: diff,
          varianceStatus: diff.abs().lte('0.01')
            ? VarianceStatus.MATCHED
            : diff.lt(0)
              ? VarianceStatus.SHORT
              : VarianceStatus.OVER,
          varianceSignOffRequired: diff.abs().gt(COUNT_OFF_LIMIT),
          reconciledAt: now,
          closedAt: now,
          closedById: actorId,
          metadata: {
            ...((old.metadata as object) ?? {}),
            takenOverBy: actorId,
            takenOverAt: now.toISOString(),
            secondName: second,
          },
        },
      });
      if (claimed.count !== 1) throw new ConflictException('The till was closed meanwhile');
      const fresh = await tx.tillSession.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          shiftId: shift.id,
          tillCode: old.tillCode,
          operatorUserId: actorId,
          openedById: actorId,
          openingFloat: counted,
          expectedCash: counted,
          status: TillSessionStatus.OPEN,
          openedAt: now,
          notes: `Taken over from ${old.id}`,
          metadata: {
            takenOverFrom: old.id,
            needsCheck: true,
            countedWith: second,
          } as Prisma.InputJsonValue,
        },
      });
      await tx.cashMovement.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          tillSessionId: fresh.id,
          shiftId: shift.id,
          type: CashMovementType.OPENING_FLOAT,
          amount: counted,
          reason: 'Taken over: what two people counted',
          createdById: actorId,
        },
      });
      await tx.moneyCount.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          tillSessionId: old.id,
          kind: 'TAKE_OVER',
          countedById: actorId,
          secondById: second,
          counted,
          expected,
          difference: diff,
          why: dto.why?.trim() || null,
          newTillId: fresh.id,
        },
      });
      // S-16: the count she took over goes to the manager.
      const toManager = await this.toManagerIfOff(
        tx,
        ctx,
        old.id,
        diff,
        dto.why,
        actorId,
        old.tillCode,
      );
      return { fresh, toManager };
    }, { timeout: 20_000, maxWait: 20_000 });
    await this.audit.log({
      actorUserId: actorId,
      action: 'TILL_TAKEN_OVER',
      entityType: 'TillSession',
      entityId: old.id,
      metadata: {
        branchId: ctx.branchId,
        newTillId: out.fresh.id,
        secondName: second,
        operator: old.operatorUserId,
      },
    });
    return {
      oldTillId: old.id,
      oldTillClosed: true,
      newTillId: out.fresh.id,
      tillCode: out.fresh.tillCode,
      operatorUserId: actorId,
      counted: counted.toFixed(2),
      checkedBySomeoneElse: false,
      goesToManager: out.toManager,
    };
  }

  /** B-TIL-009: a drawer counted without warning, with a second name. Blind (S-13). */
  async checkCount(
    ctx: Ctx,
    actorId: string,
    tillId: string,
    dto: { counted: string | number; myPin?: string; secondPin: string; why?: string },
  ) {
    const t = await this.openTill(ctx, tillId);
    if (t.operatorUserId === actorId)
      throw new ForbiddenException({
        code: 'OWN_TILL',
        message: 'Someone other than the till’s own holder checks it',
      });
    const second = await this.twoNames(ctx, actorId, dto, 'check-count');
    const counted = new Decimal(dto.counted);
    const expected = await this.tills.computeExpectedCash(t.id, t.openingFloat, ctx as any);
    const diff = counted.sub(expected);
    const toManager = await this.prisma.$transaction(async (tx) => {
      await tx.moneyCount.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          tillSessionId: t.id,
          kind: 'CHECK',
          countedById: actorId,
          secondById: second,
          counted,
          expected,
          difference: diff,
          why: dto.why?.trim() || null,
        },
      });
      const meta = (t.metadata as Record<string, unknown>) ?? {};
      await tx.tillSession.update({
        where: { id: t.id },
        data: {
          metadata: {
            ...meta,
            needsCheck: false,
            checkedById: actorId,
            checkedAt: clock.now().toISOString(),
          },
        },
      });
      return this.toManagerIfOff(tx, ctx, t.id, diff, dto.why, actorId, t.tillCode);
    });
    await this.audit.log({
      actorUserId: actorId,
      action: 'TILL_CHECKED',
      entityType: 'TillSession',
      entityId: t.id,
      metadata: { branchId: ctx.branchId, secondName: second },
    });
    return { tillId: t.id, counted: counted.toFixed(2), recorded: true, goesToManager: toManager };
  }

  /** S-12: a pay-out. Above 20,000, or past 60,000 an evening on one name: a second name. */
  async payOut(
    ctx: Ctx,
    actorId: string,
    tillId: string,
    dto: { amount: string | number; reason: string; secondPin?: string },
  ) {
    const t = await this.openTill(ctx, tillId);
    if (!dto.reason?.trim())
      throw new BadRequestException({ code: 'WHY', message: 'Say what it is for' });
    const amount = new Decimal(dto.amount);
    if (amount.lte(0)) throw new BadRequestException('An amount above zero');
    if (!(await onShift(this.prisma, ctx, actorId)))
      throw new ForbiddenException({
        code: 'NOT_ON_SHIFT',
        message: 'Only someone on shift pays out',
      });
    const s = await this.prisma.orgSettings.findUnique({ where: { orgId: ctx.organizationId } });
    const above = new Decimal(s?.payOutSecondNameAbove ?? 20000);
    const second = dto.secondPin
      ? await this.twoNames(ctx, actorId, { secondPin: dto.secondPin }, 'pay-out')
      : null;
    if (amount.gt(above) && !second)
      throw new ForbiddenException({
        code: 'SECOND_NAME',
        message: `More than ${above.toFixed(0)} by hand: a second person types their PIN (S-12)`,
      });
    const m = await this.prisma.$transaction(
      async (tx) => {
        if (!second) {
          const ok = await useLimit(tx, ctx, {
            code: 'PAY_OUT_ONE_NAME',
            userId: actorId,
            byUserId: actorId,
            amount,
            how: 'own',
            subjectType: 'TillSession',
            subjectId: t.id,
            orNull: true,
          });
          if (!ok)
            throw new ForbiddenException({
              code: 'SECOND_NAME',
              message:
                'Pay-outs on one name pass the evening limit: a second person types their PIN (S-12)',
            });
        }
        const mv = await tx.cashMovement.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            tillSessionId: t.id,
            shiftId: t.shiftId,
            type: CashMovementType.PAID_OUT,
            amount,
            reason: dto.reason.trim(),
            createdById: actorId,
            metadata: second ? ({ secondName: second } as Prisma.InputJsonValue) : undefined,
          },
        });
        await tx.tillSession.update({
          where: { id: t.id },
          data: { expectedCash: { decrement: amount } },
        });
        return mv;
      },
      { timeout: 20_000, maxWait: 20_000 },
    );
    await this.audit.log({
      actorUserId: actorId,
      action: 'TILL_PAID_OUT',
      entityType: 'CashMovement',
      entityId: m.id,
      metadata: {
        branchId: ctx.branchId,
        tillSessionId: t.id,
        amount: amount.toFixed(2),
        secondName: second,
      },
    });
    return { id: m.id, amount: amount.toFixed(2), secondName: !!second };
  }

  /** S-12: the safe, a deposit, change money: always two names. */
  async cashMove(
    ctx: Ctx,
    actorId: string,
    tillId: string,
    dto: {
      kind: 'SAFE' | 'DEPOSIT' | 'CHANGE';
      amount: string | number;
      reason: string;
      secondPin: string;
    },
  ) {
    const t = await this.openTill(ctx, tillId);
    const amount = new Decimal(dto.amount);
    if (amount.lte(0)) throw new BadRequestException('An amount above zero');
    if (!['SAFE', 'DEPOSIT', 'CHANGE'].includes(dto.kind))
      throw new BadRequestException('SAFE, DEPOSIT or CHANGE');
    const second = await this.twoNames(ctx, actorId, { secondPin: dto.secondPin }, 'cash-move');
    const reason = dto.reason?.trim() || dto.kind.toLowerCase();
    const moves: { type: CashMovementType; delta: Decimal }[] =
      dto.kind === 'SAFE'
        ? [{ type: CashMovementType.SAFE_DROP, delta: amount.neg() }]
        : dto.kind === 'DEPOSIT'
          ? [{ type: CashMovementType.PAID_IN, delta: amount }]
          : [
              { type: CashMovementType.SAFE_DROP, delta: amount.neg() },
              { type: CashMovementType.PAID_IN, delta: amount },
            ];
    const ids = await this.prisma.$transaction(async (tx) => {
      const out: string[] = [];
      for (const mv of moves) {
        const m = await tx.cashMovement.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            tillSessionId: t.id,
            shiftId: t.shiftId,
            type: mv.type,
            amount,
            reason: `${dto.kind}: ${reason}`,
            createdById: actorId,
            metadata: { secondName: second, kind: dto.kind } as Prisma.InputJsonValue,
          },
        });
        out.push(m.id);
        await tx.tillSession.update({
          where: { id: t.id },
          data: { expectedCash: { increment: mv.delta } },
        });
      }
      return out;
    });
    await this.audit.log({
      actorUserId: actorId,
      action: 'TILL_CASH_MOVED',
      entityType: 'TillSession',
      entityId: t.id,
      metadata: {
        branchId: ctx.branchId,
        kind: dto.kind,
        amount: amount.toFixed(2),
        secondName: second,
      },
    });
    return { ids, kind: dto.kind, amount: amount.toFixed(2) };
  }
}
