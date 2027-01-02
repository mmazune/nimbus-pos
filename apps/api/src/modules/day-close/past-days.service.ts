import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { clock } from '../../common/clock';
import { rightsHere } from '../../common/auth/rights-here';
import { bestLevel } from '../../common/auth/levels';
import { clockDay, endsHourHere, dayStartsAt, dayAfter } from '../../common/day/day-here';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { QuickSaleService } from '../quick-sale/quick-sale.service';
import { QuickSaleDto } from '../quick-sale/dto';
import { DaysService } from './days.service';
import { StockService, TAKE_OUT_REASONS, TakeOutReason } from '../stock/stock.service';
import { toBase } from '../stock/units';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string };
export type PastKind = 'LATE' | 'BACKDATED' | 'ADJUSTMENT';

/** RS34: the reasons, from a list (plus words). */
export const PAST_REASONS: Record<PastKind, string[]> = {
  LATE: ['OFFLINE_DEVICE', 'NETWORK_DOWN', 'POWER_CUT'],
  BACKDATED: ['COUNT_NOT_ENTERED', 'WASTE_NOT_ENTERED', 'DELIVERY_NOT_ENTERED'],
  ADJUSTMENT: ['TIP_WRONG', 'COVERS_WRONG', 'METHOD_WRONG', 'OTHER'],
};

/** The right each kind needs of its second person (RS35). */
const RIGHT_OF: Record<PastKind, string> = {
  LATE: 'pos:period:offline:accept-late',
  BACKDATED: 'pos:period:backdate:stock',
  ADJUSTMENT: 'pos:period:closed-day:post',
};

/**
 * RS35: days back, by the best level of whoever lets the entry in. Supervisor 0; store keeper 2
 * (stock only); manager 3 for closed days (7 for stock); accountant 7; the owner has no limit.
 */
export function daysBackFor(kind: PastKind, level: number, roles: string[]): number {
  if (level === 0) return 100_000;
  if (level === 1) return kind === 'BACKDATED' ? 7 : 3;
  if (level === 2) return 7;
  if (kind === 'BACKDATED' && (roles.includes('STOCK_MANAGER') || roles.includes('STORE_MANAGER')))
    return 2;
  return 0;
}

/** RS33: a device clock more than 2 minutes off is flagged. */
const DRIFT_MS = 2 * 60_000;

/**
 * T21A part 6: after the close, three different things, never one.
 *  - A late entry: rung that night, arrived later (a tablet alone). It lands on its own day,
 *    as a new version of the report; the first version stands.
 *  - A back-dated entry: a stock count, waste or a delivery entered into a closed day. Never a
 *    sale or a payment (a check in the table refuses it too).
 *  - An adjustment: a correction of a closed day (a tip, covers, a method), as its own entry.
 * Each has its right, its days back, its reason, its second person and its three clocks (RS33).
 * A signed day never moves: the entry is today's and points back.
 */
@Injectable()
export class PastDaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
    private readonly quickSale: QuickSaleService,
    private readonly days: DaysService,
    private readonly stock: StockService,
  ) {}

  private async today(ctx: Ctx) {
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    return clockDay(clock.now(), E);
  }

  /**
   * POST /api/days/:day/late-entries (and /backdated, /adjustments): the entry waits for its
   * second person. A late bill carries the sale as the tablet rang it.
   */
  async enter(
    ctx: Ctx,
    me: Me,
    day: string,
    kind: PastKind,
    b: {
      reasonCode: string;
      words?: string;
      deviceAt?: string;
      sale?: QuickSaleDto;
      subjectType?: string;
      amount?: string;
      payload?: Record<string, unknown>;
    },
  ) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day))
      throw new BadRequestException('A day is written YYYY-MM-DD');
    if (!PAST_REASONS[kind].includes(b.reasonCode)) {
      throw new BadRequestException({
        code: 'REASON',
        message: `The reason is one of ${PAST_REASONS[kind].join(', ')}`,
      });
    }
    if (kind === 'BACKDATED' && ['Order', 'Payment', 'Sale'].includes(b.subjectType ?? 'Sale')) {
      throw new BadRequestException({
        code: 'NEVER_A_SALE',
        message: 'A sale or a payment is never back-dated: ring it today',
      });
    }
    // T16B 0d (V3-110): a wrong way of paying is not an adjustment of a closed day; the payment
    // is reversed and taken again today, by its own right.
    if (kind === 'ADJUSTMENT' && b.reasonCode === 'METHOD_WRONG')
      throw new ConflictException({
        code: 'NOT_OFFERED',
        message: 'A wrong way of paying is put right on the payment itself, not as an adjustment',
      });
    // T16B 0d: an entry that would change nothing is not offered: a count or waste names its
    // lines, a tip or covers its bill and the right figure.
    const pl = (b.payload ?? {}) as Record<string, unknown>;
    if (
      kind === 'BACKDATED' &&
      b.reasonCode !== 'DELIVERY_NOT_ENTERED' &&
      !(Array.isArray(pl.lines) && pl.lines.length)
    )
      throw new BadRequestException({
        code: 'LINES',
        message: 'A back-dated count or waste names its lines',
      });
    if (kind === 'ADJUSTMENT' && b.reasonCode === 'TIP_WRONG' && (!pl.orderId || !b.amount))
      throw new BadRequestException({
        code: 'TIP',
        message: 'A tip names its bill and the difference',
      });
    if (
      kind === 'ADJUSTMENT' &&
      b.reasonCode === 'COVERS_WRONG' &&
      (!pl.orderId || pl.guests == null)
    )
      throw new BadRequestException({
        code: 'COVERS',
        message: 'Covers name the bill and the right number',
      });
    if (kind === 'LATE' && !b.sale)
      throw new BadRequestException({ code: 'SALE', message: 'A late entry carries its sale' });
    const perms = (await rightsHere(this.prisma, me.id, ctx)).permissions;
    const mayEnter =
      kind === 'LATE'
        ? perms.includes('pos:orders:write') && perms.includes('pos:orders:close')
        : perms.includes(RIGHT_OF[kind]) || perms.includes('pos:period:closed-day:post');
    if (!mayEnter)
      throw new ForbiddenException({
        code: 'MAY_NOT',
        message: 'This entry is not yours to make here',
      });
    const d = await this.prisma.businessDay.findUnique({
      where: { branchId_day: { branchId: ctx.branchId, day } },
    });
    if (!d || !['CLOSED', 'SIGNED'].includes(d.status)) {
      throw new ConflictException({
        code: 'DAY_NOT_CLOSED',
        message: `${day} is not closed: it takes the act as it is`,
      });
    }
    const deviceAt = b.deviceAt ? new Date(b.deviceAt) : null;
    if (deviceAt && Number.isNaN(deviceAt.getTime()))
      throw new BadRequestException('deviceAt is a time');
    const now = clock.now();
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    // A late sale was rung that night: its device clock names a moment inside the day.
    if (kind === 'LATE' && deviceAt) {
      const inDay = deviceAt >= dayStartsAt(day, E) && deviceAt < dayStartsAt(dayAfter(day), E);
      if (!inDay)
        throw new BadRequestException({
          code: 'NOT_THAT_NIGHT',
          message: 'It was not rung on that day',
        });
    }
    const today = await this.today(ctx);
    const e = await this.prisma.pastDayEntry.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        kind,
        businessDay: day,
        // A signed day never moves: what comes later is posted today and points back.
        postedDay: d.status === 'SIGNED' ? today : day,
        recordedAt: now,
        deviceAt,
        reasonCode: b.reasonCode,
        reasonWords: b.words ?? null,
        enteredById: me.id,
        state: 'WAITING',
        subjectType: kind === 'LATE' ? 'Order' : (b.subjectType ?? null),
        amount: b.amount ? new Decimal(b.amount) : b.sale ? null : null,
        payload: {
          ...(b.payload ?? {}),
          ...(b.sale ? { sale: b.sale } : {}),
          // RS33: the three clocks, and the drift flagged.
          clockOff: deviceAt ? Math.abs(now.getTime() - deviceAt.getTime()) > DRIFT_MS : false,
        } as unknown as Prisma.InputJsonValue,
      },
    });
    await this.alerts.raise(this.prisma as unknown as Prisma.TransactionClient, ctx, {
      kind: 'LATE_ENTRY_WAITING',
      subjectType: 'PastDayEntry',
      subjectId: e.id,
      summary: `A ${kind.toLowerCase()} entry for ${day} waits for its second person`,
      payload: { kind, day },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'PAST_DAY_ENTERED',
      entityType: 'PastDayEntry',
      entityId: e.id,
      metadata: { branchId: ctx.branchId, kind, day, reasonCode: b.reasonCode },
    });
    return this.shape(e);
  }

  /** POST /api/days/entries/:id/let-in: the second person lets it in, or refuses it (with words). */
  async decide(ctx: Ctx, me: Me, id: string, yes: boolean, words?: string) {
    const e = await this.prisma.pastDayEntry.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!e) throw new NotFoundException('No such entry here');
    if (e.state !== 'WAITING')
      throw new ConflictException({ code: 'DECIDED', message: `It is ${e.state.toLowerCase()}` });
    if (e.enteredById === me.id)
      throw new ForbiddenException({
        code: 'SECOND',
        message: 'The second person is somebody else',
      });
    const kind = e.kind as PastKind;
    const r = await rightsHere(this.prisma, me.id, ctx);
    if (!r.permissions.includes(RIGHT_OF[kind])) {
      throw new ForbiddenException({
        code: 'MAY_NOT',
        message: 'Letting this in is not yours here',
      });
    }
    if (!yes && (!words || words.trim().length < 2))
      throw new BadRequestException({ code: 'R4', message: 'A no has a reason in words' });
    const lv = bestLevel(r.jobRoles);
    const today = await this.today(ctx);
    const back = Math.round(
      (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${e.businessDay}T00:00:00Z`)) / 86_400_000,
    );
    const may = daysBackFor(kind, lv, r.jobRoles);
    if (yes && back > may) {
      throw new ForbiddenException({
        code: 'TOO_FAR_BACK',
        message: `You may let in entries up to ${may} days back`,
        daysBack: back,
        mayGoBack: may,
      });
    }
    const now = clock.now();
    if (!yes) {
      const n = await this.prisma.pastDayEntry.updateMany({
        where: { id: e.id, state: 'WAITING' },
        data: { state: 'REFUSED', secondById: me.id, decidedAt: now },
      });
      if (n.count !== 1)
        throw new ConflictException({ code: 'DECIDED', message: 'Decided already' });
      await this.alerts.clear(
        this.prisma as unknown as Prisma.TransactionClient,
        ctx,
        'LATE_ENTRY_WAITING',
        'PastDayEntry',
        e.id,
        'refused',
      );
      return this.shape(await this.prisma.pastDayEntry.findUniqueOrThrow({ where: { id: e.id } }));
    }
    // Claim it first, so two second people never let it in twice.
    const claimed = await this.prisma.pastDayEntry.updateMany({
      where: { id: e.id, state: 'WAITING' },
      data: { state: 'ACCEPTED', secondById: me.id, decidedAt: now },
    });
    if (claimed.count !== 1)
      throw new ConflictException({ code: 'DECIDED', message: 'Decided already' });
    const d = await this.prisma.businessDay.findUniqueOrThrow({
      where: { branchId_day: { branchId: ctx.branchId, day: e.businessDay } },
    });
    // T16B part 0d (V3-110): the act an entry brings is done in the transaction that lets it in,
    // on its own day: the sale and its new report version, the back-dated waste or count as stock
    // rows of that day, an adjustment's own row. Any fault undoes all of it and it waits again.
    const stands = d.status === 'SIGNED' ? null : e.businessDay; // a signed day never moves
    const finish = async (tx: Prisma.TransactionClient, subjectId: string | null) => {
      if (kind === 'BACKDATED') subjectId = await this.backdatedAct(tx, ctx, e, me, stands);
      if (kind === 'ADJUSTMENT') subjectId = await this.adjustmentAct(tx, ctx, e, me, stands);
      await tx.pastDayEntry.update({
        where: { id: e.id },
        data: {
          subjectId,
          pointsAtType: d.status === 'SIGNED' ? 'BusinessDay' : null,
          pointsAtId: d.status === 'SIGNED' ? d.day : null,
        },
      });
      // A closed day gets a new version of its report; a signed day never moves.
      return d.status === 'CLOSED'
        ? this.days.newVersion(tx, ctx, e.businessDay, kind, me.id)
        : null;
    };
    let subjectId: string | null = null;
    let version: unknown = null;
    try {
      if (kind === 'LATE') {
        const sale = (e.payload as { sale?: QuickSaleDto } | null)?.sale;
        // A signed day never moves: the sale is today's and points back at the day it was rung.
        const res = await this.quickSale.quickSale(
          e.enteredById,
          ctx as never,
          sale as QuickSaleDto,
          {} as never,
          {
            lateInto: stands,
            pointsBackTo: e.businessDay,
            lateEntryId: e.id,
            inSameTx: async (tx, orderId) => {
              version = await finish(tx, orderId);
            },
          },
        );
        subjectId = (res as { order?: { id?: string } }).order?.id ?? null;
      } else {
        version = await this.prisma.$transaction((tx) => finish(tx, null), { timeout: 15000 });
        subjectId =
          (await this.prisma.pastDayEntry.findUniqueOrThrow({ where: { id: e.id } })).subjectId ??
          null;
      }
    } catch (err) {
      await this.prisma.pastDayEntry.update({
        where: { id: e.id },
        data: { state: 'WAITING', secondById: null, decidedAt: null },
      });
      throw err;
    }
    await this.alerts.clear(
      this.prisma as unknown as Prisma.TransactionClient,
      ctx,
      'LATE_ENTRY_WAITING',
      'PastDayEntry',
      e.id,
      'let in',
    );
    await this.audit.log({
      actorUserId: me.id,
      action: 'PAST_DAY_LET_IN',
      entityType: 'PastDayEntry',
      entityId: e.id,
      metadata: { branchId: ctx.branchId, kind, day: e.businessDay, subjectId, version },
    });
    return {
      ...this.shape(await this.prisma.pastDayEntry.findUniqueOrThrow({ where: { id: e.id } })),
      report: version,
    };
  }

  /**
   * T16B 0d: a back-dated waste or count writes its stock rows on the entry's day (or today,
   * pointing back, when that day is signed), in the caller's transaction. A delivery not entered
   * is written from the delivery screen with its date; here it is recorded and pointed at.
   */
  private async backdatedAct(
    tx: Prisma.TransactionClient,
    ctx: Ctx,
    e: { id: string; reasonCode: string; payload: Prisma.JsonValue; enteredById: string },
    me: Me,
    day: string | null,
  ) {
    const lines =
      (e.payload as { lines?: Record<string, unknown>[]; storeId?: string } | null)?.lines ?? [];
    if (e.reasonCode === 'DELIVERY_NOT_ENTERED') return null;
    if (!lines.length)
      throw new BadRequestException({
        code: 'LINES',
        message: 'A back-dated entry names its lines',
      });
    const storeId = (e.payload as { storeId?: string } | null)?.storeId;
    const store = storeId
      ? await tx.store.findFirstOrThrow({ where: { id: storeId, branchId: ctx.branchId } })
      : await this.stock.mainStore(tx, ctx);
    const stamp = day ?? (await this.today(ctx));
    let first: string | null = null;
    for (const [i, l] of lines.entries()) {
      const item = await tx.inventoryItem.findFirst({
        where: { id: String(l.inventoryItemId), branchId: ctx.branchId },
        select: { id: true, stockKind: true },
      });
      if (!item) throw new NotFoundException('Stock item not found in this branch');
      let amount: number;
      let type:
        | 'WASTE'
        | 'STAFF_MEAL'
        | 'ON_THE_HOUSE'
        | 'MISSING'
        | 'RETURN_TO_SUPPLIER'
        | 'COUNT_ADJUST';
      let reason: string;
      if (e.reasonCode === 'WASTE_NOT_ENTERED') {
        const why = String(l.reason ?? 'SPOILED_OR_EXPIRED') as TakeOutReason;
        if (!(why in TAKE_OUT_REASONS))
          throw new BadRequestException({ code: 'REASON', message: 'Not a reason for waste' });
        type = TAKE_OUT_REASONS[why];
        reason = why;
        amount = -toBase(String(l.amount), String(l.unit), item.stockKind);
      } else {
        const counted = toBase(String(l.counted), String(l.unit), item.stockKind);
        const lvl = await tx.storeLevel.findUnique({
          where: { storeId_inventoryItemId: { storeId: store.id, inventoryItemId: item.id } },
        });
        amount = counted - Number(lvl?.onHand ?? 0);
        type = 'COUNT_ADJUST';
        reason = 'COUNT_NOT_ENTERED';
        if (amount === 0) continue;
      }
      const row = await this.stock.move(tx, ctx, {
        storeId: store.id,
        inventoryItemId: item.id,
        amount,
        type,
        reason,
        note: `Back-dated to ${stamp}`,
        refType: 'PastDayEntry',
        refId: e.id,
        userId: e.enteredById,
        approvedById: me.id,
        businessDay: stamp,
        dedupeKey: `PAST:${e.id}:${i}`,
      });
      first = first ?? row?.id ?? null;
    }
    return first;
  }

  /**
   * T16B 0d: an adjustment is its own row on its day. A tip wrong is a new tip row (the old one
   * stands); covers wrong changes the bill's guests with the old number kept in the audit. A
   * wrong way of paying is not an adjustment (it is refused when entered).
   */
  private async adjustmentAct(
    tx: Prisma.TransactionClient,
    ctx: Ctx,
    e: { id: string; reasonCode: string; payload: Prisma.JsonValue; amount: Decimal | null },
    me: Me,
    day: string | null,
  ) {
    const p = (e.payload as Record<string, unknown> | null) ?? {};
    const orderId = p.orderId ? String(p.orderId) : null;
    if (e.reasonCode === 'TIP_WRONG') {
      if (!orderId || e.amount == null)
        throw new BadRequestException({
          code: 'TIP',
          message: 'A tip names its bill and the difference',
        });
      const o = await tx.order.findFirstOrThrow({ where: { id: orderId, branchId: ctx.branchId } });
      const t = await tx.tip.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          orderId: o.id,
          amount: e.amount,
          method: String(p.method ?? 'CASH') as never,
          byUserId: me.id,
          createdAt: clock.now(),
        },
      });
      await this.audit.log({
        actorUserId: me.id,
        action: 'TIP_ADJUSTED',
        entityType: 'Tip',
        entityId: t.id,
        metadata: {
          branchId: ctx.branchId,
          orderId: o.id,
          day: day ?? o.tradingDay,
          amount: String(e.amount),
        },
      });
      return t.id;
    }
    if (e.reasonCode === 'COVERS_WRONG') {
      if (!orderId || p.guests == null)
        throw new BadRequestException({
          code: 'COVERS',
          message: 'Covers name the bill and the right number',
        });
      const o = await tx.order.findFirstOrThrow({ where: { id: orderId, branchId: ctx.branchId } });
      await tx.order.update({ where: { id: o.id }, data: { guestCount: Number(p.guests) } });
      await this.audit.log({
        actorUserId: me.id,
        action: 'COVERS_ADJUSTED',
        entityType: 'Order',
        entityId: o.id,
        metadata: {
          branchId: ctx.branchId,
          from: o.guestCount,
          to: Number(p.guests),
          day: o.tradingDay,
        },
      });
      return o.id;
    }
    return null;
  }

  /** GET /api/days/:day/entries: the late-entries list (RS37): what, when, how late, who. */
  async list(ctx: Ctx, day: string) {
    const rows = await this.prisma.pastDayEntry.findMany({
      where: { branchId: ctx.branchId, OR: [{ businessDay: day }, { postedDay: day }] },
      orderBy: { recordedAt: 'asc' },
    });
    return { day, items: rows.map((r) => this.shape(r)) };
  }

  private shape(e: Record<string, any>) {
    return {
      id: e.id,
      kind: e.kind,
      day: e.businessDay,
      postedDay: e.postedDay,
      state: e.state,
      clocks: { business: e.businessDay, recorded: e.recordedAt, device: e.deviceAt },
      clockOff: !!(e.payload as { clockOff?: boolean } | null)?.clockOff,
      reasonCode: e.reasonCode,
      words: e.reasonWords,
      enteredById: e.enteredById,
      secondById: e.secondById,
      subjectType: e.subjectType,
      subjectId: e.subjectId,
      pointsAt: e.pointsAtType ? { type: e.pointsAtType, id: e.pointsAtId } : null,
      howLateMin: e.deviceAt
        ? Math.round((new Date(e.recordedAt).getTime() - new Date(e.deviceAt).getTime()) / 60_000)
        : null,
    };
  }
}
