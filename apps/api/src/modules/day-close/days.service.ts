import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { StationsService } from '../stations/stations.service';
import { DishesService } from '../dishes/dishes.service';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { clock } from '../../common/clock';
import { rightsHere } from '../../common/auth/rights-here';
import { bestLevel } from '../../common/auth/levels';
import { personFromPin } from '../../common/money/digits';
import { lockDayExclusive } from '../../common/day/day-open';
import {
  DayStatus,
  IS_CLOSED,
  NOT_CLOSED,
  dayAfter,
  dayStartsAt,
  endsHourHere,
  openDay,
  clockDay,
} from '../../common/day/day-here';
import { whatIsLeft, LeftLine, BLOCKING } from '../../common/day/what-is-left';
import { TILL_COUNTED, TillCounted } from '../../common/day/day-events';
import { ReportBookService } from '../stock/report-book.service';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { DayTotalsService } from '../../measures/day-totals.service';
import { RegistersService } from '../../measures/registers.service';
import { JobsService } from '../jobs/jobs.service';
import { QuickPinService } from '../auth/quick-pin.service';
import { logChange, DEFAULT_LOW_AT } from '../menu/availability-engine';
import { wipeWaitingPhones } from '../money-capture/waiting-list';
import { HandedInService } from './handed-in.service';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string };
type Tx = Prisma.TransactionClient;
export type CloseHow = 'BY_ITSELF' | 'BY_HAND' | 'FORCED';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** RS-O6 / T21A part 7: how far back a person may open a signed day again, by level. */
const REOPEN_DAYS_BACK: Record<number, number> = { 0: 100_000, 1: 1, 2: 3 };
/** G-94: days closed and not signed, after this many days the owner is told once a day. */
export const UNSIGNED_AFTER_DAYS = 3;

/**
 * T21A parts 2, 3, 4, 7 and 8: the life of a business day. It opens at the first act (dayHere),
 * at the cut-off for whoever was not on last night's shift, or by hand; one list says what is
 * left (whatIsLeft); it closes by itself when nothing is left, by the manager, or forced with two
 * names; it is signed by somebody who did not close it, and opened again only with a second
 * person. The phones and the card machine are read once for the house, blind.
 */
@Injectable()
export class DaysService implements OnModuleInit {
  private readonly log = new Logger('Days');

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly reports: ReportBookService,
    private readonly alerts: StaffAlertsService,
    private readonly totals: DayTotalsService,
    private readonly registers: RegistersService,
    private readonly jobs: JobsService,
    private readonly quickPin: QuickPinService,
    private readonly papers: HandedInService,
    @Optional() private readonly stations?: StationsService,
    @Optional() private readonly dishes?: DishesService,
  ) {}

  onModuleInit() {
    // T21A-D5: every 5 minutes, each branch: a day past its cut-off with nothing left closes by
    // itself; papers past their hours climb; days unsigned after 3 days are told to the owner.
    this.jobs.register('days.tick', async (c) => {
      if (!c.run.orgId || !c.run.branchId) return { skipped: 'no venue' };
      return this.tick({ organizationId: c.run.orgId, branchId: c.run.branchId }, c.now);
    });
  }

  private perms(ctx: Ctx, id: string) {
    return rightsHere(this.prisma, id, ctx).then((r) => r.permissions);
  }

  private async need(ctx: Ctx, me: Me, keys: string[], code: string, message: string) {
    const p = await this.perms(ctx, me.id);
    if (!keys.some((k) => p.includes(k))) throw new ForbiddenException({ code, message });
    return p;
  }

  /** The day a reader means: the one asked, else the oldest day not closed, else the clock's. */
  async whichDay(ctx: Ctx, day?: string): Promise<string> {
    if (day) {
      if (!DAY.test(day)) throw new BadRequestException('A day is written YYYY-MM-DD');
      return day;
    }
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    const open = await this.prisma.businessDay.findFirst({
      where: { branchId: ctx.branchId, status: { in: NOT_CLOSED } },
      orderBy: { day: 'asc' },
      select: { day: true },
    });
    return open?.day ?? clockDay(clock.now(), E);
  }

  private async row(db: Tx | PrismaService, ctx: Ctx, day: string) {
    return db.businessDay.findUnique({ where: { branchId_day: { branchId: ctx.branchId, day } } });
  }

  private async names(ids: (string | null | undefined)[]) {
    const want = [...new Set(ids.filter(Boolean))] as string[];
    const us = want.length
      ? await this.prisma.user.findMany({
          where: { id: { in: want } },
          select: { id: true, firstName: true, displayName: true },
        })
      : [];
    const m = new Map(us.map((u) => [u.id, u.displayName || u.firstName || null]));
    return (id: string | null | undefined) => (id ? { id, name: m.get(id) ?? null } : null);
  }

  // ── Part 2 and 3: where the day stands ──────────────────────────────────────────────────

  /** GET /api/days/:day: its life, its number, who closes it, and every line left. */
  async state(ctx: Ctx, me: Me, dayIn?: string) {
    const day = await this.whichDay(ctx, dayIn);
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    const r = await this.row(this.prisma, ctx, day);
    const status: DayStatus = (r?.status as DayStatus) ?? 'OPEN';
    const closed = (IS_CLOSED as string[]).includes(status);
    const lines = closed
      ? []
      : await this.prisma.$transaction((tx) => whatIsLeft(tx, ctx, { day, endsHour: E }), {
          timeout: 20_000,
        });
    const perms = await this.perms(ctx, me.id);
    const who = await this.names([
      r?.openedById,
      r?.closerId,
      r?.closedById,
      r?.closeSecondId,
      r?.signedById,
    ]);
    const cutOff = dayStartsAt(dayAfter(day), E);
    const reads = await this.readsOf(ctx, day, perms, closed);
    return {
      day,
      number: r?.number ?? null,
      status,
      openedAt: r?.openedAt ?? null,
      openedHow: r?.openedHow ?? null,
      openedBy: who(r?.openedById),
      cutOffAt: cutOff.toISOString(),
      // The clock only warns (V3-66): past the cut-off the night still belongs to its day.
      pastCutOff: clock.now() >= cutOff,
      closer: who(r?.closerId),
      closedAt: r?.closedAt ?? null,
      closedHow: r?.closedHow ?? null,
      closedBy: who(r?.closedById),
      closeSecond: who(r?.closeSecondId),
      signedAt: r?.signedAt ?? null,
      signedBy: who(r?.signedById),
      reportVersion: r?.reportVersion ?? 0,
      lateCount: r?.lateCount ?? 0,
      left: lines,
      blocking: lines.filter((l) => l.blocks).length,
      canCloseByHand: !closed && lines.every((l) => !l.blocks),
      closesByItself: !closed && lines.length === 0 && clock.now() >= cutOff,
      reads,
    };
  }

  /** The reads of the day: who read what, never what should be there; the difference after close. */
  private async readsOf(ctx: Ctx, day: string, perms: string[], closed: boolean) {
    const rows = await this.prisma.houseRead.findMany({
      where: { branchId: ctx.branchId, businessDay: day, sentBackAt: null },
      orderBy: { at: 'asc' },
    });
    const showDiff = closed && perms.includes('pos:reports:day:read');
    let expected: Record<string, Decimal> = {};
    if (showDiff) expected = await this.expectedBySource(ctx, day);
    return rows.map((r) => ({
      id: r.id,
      source: r.source,
      byUserId: r.byUserId,
      at: r.at,
      ...(showDiff
        ? {
            amount: new Decimal(r.amount).toFixed(2),
            expected: (expected[r.source] ?? new Decimal(0)).toFixed(2),
            difference: new Decimal(r.amount).sub(expected[r.source] ?? new Decimal(0)).toFixed(2),
          }
        : {}),
    }));
  }

  /**
   * What each source took this day. The card is T17's `money.taken_card`; the register has no
   * split of mobile money by network yet (T23 builds the map on these reads), so MTN and Airtel
   * are read from the same payment rows the register reads, by their network (T21A-D19).
   */
  private async expectedBySource(ctx: Ctx, day: string): Promise<Record<string, Decimal>> {
    const card = await this.reports.cardTaken(ctx, day);
    // register-exempt: mobile money by network, for the house reads' difference after the close; the register has no network split (T21A-D19)
    const rows = await this.prisma.$queryRaw<{ net: string; amount: Prisma.Decimal }[]>`
      SELECT COALESCE(p.momo_network::text, 'MTN') AS net, COALESCE(sum(p.amount), 0) AS amount
        FROM payments p LEFT JOIN orders o ON o.id = p.order_id
       WHERE p.branch_id = ${ctx.branchId} AND p.method = 'MOMO' AND p.status IN ('COMPLETED', 'REFUNDED')
         AND COALESCE(p.trading_day, o.trading_day) = ${day}
       GROUP BY 1`;
    const of = (n: string) => new Decimal(rows.find((r) => r.net === n)?.amount ?? 0);
    return { MTN: of('MTN'), AIRTEL: of('AIRTEL'), CARD: card };
  }

  /** POST /api/days/open: the next day opened by hand, before its cut-off. */
  async openByHand(ctx: Ctx, me: Me) {
    await this.need(ctx, me, ['pos:day:open'], 'NEEDS_MANAGER', 'A manager opens the day by hand');
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    const now = clock.now();
    const d = await this.prisma.$transaction(async (tx) => {
      const last = await tx.businessDay.findFirst({
        where: { branchId: ctx.branchId },
        orderBy: { day: 'desc' },
      });
      const today = clockDay(now, E);
      if (last && (NOT_CLOSED as string[]).includes(last.status) && last.day >= today) {
        throw new ConflictException({
          code: 'DAY_OPEN',
          message: `${last.day} is open already`,
          day: last.day,
        });
      }
      const next = last && last.day >= today ? dayAfter(last.day) : today;
      return openDay(tx, ctx, next, 'BY_HAND', me.id, now);
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'BUSINESS_DAY_OPENED',
      entityType: 'BusinessDay',
      entityId: d.id,
      metadata: { branchId: ctx.branchId, day: d.day, number: d.number, how: 'BY_HAND' },
    });
    return d;
  }

  /** POST /api/days/:day/closer: who closes tonight is named, and told. */
  async nameCloser(ctx: Ctx, me: Me, dayIn: string | undefined, userId: string) {
    await this.need(
      ctx,
      me,
      ['pos:day:close'],
      'NEEDS_MANAGER',
      'A manager names who closes tonight',
    );
    const day = await this.whichDay(ctx, dayIn);
    const member = await this.prisma.membership.findFirst({
      where: { branchId: ctx.branchId, userId, status: 'ACTIVE' },
      select: { id: true },
    });
    if (!member) throw new BadRequestException('Only somebody who works here closes the day');
    const p = await this.perms(ctx, userId);
    if (!p.includes('pos:day:close') && !p.includes('pos:approvals:answer')) {
      throw new BadRequestException({
        code: 'CANNOT_CLOSE',
        message: 'Who closes is a supervisor or a manager',
      });
    }
    const r = await this.prisma.$transaction(async (tx) => {
      let d = await this.row(tx, ctx, day);
      if (!d) {
        await openDay(tx, ctx, day, 'BY_HAND', me.id, clock.now());
        d = await this.row(tx, ctx, day);
      }
      if ((IS_CLOSED as string[]).includes(d!.status)) {
        throw new ConflictException({ code: 'DAY_CLOSED', message: `${day} is closed` });
      }
      const row = await tx.businessDay.update({ where: { id: d!.id }, data: { closerId: userId } });
      await this.alerts.clear(tx, ctx, 'DAY_CLOSER_NAMED', 'BusinessDay', day, 'named again');
      await this.alerts.raise(tx, ctx, {
        kind: 'DAY_CLOSER_NAMED',
        subjectType: 'BusinessDay',
        subjectId: day,
        summary: `Who closes ${day}: named`,
        payload: { personId: userId, byUserId: me.id },
      });
      return row;
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'DAY_CLOSER_NAMED',
      entityType: 'BusinessDay',
      entityId: r.id,
      metadata: { branchId: ctx.branchId, day, closerId: userId },
    });
    const who = await this.names([userId]);
    return { day, closer: who(userId) };
  }

  /** POST /api/days/:day/carry-all: every open tab goes to tomorrow, in one act. */
  async carryAll(ctx: Ctx, me: Me, dayIn: string | undefined, reason?: string) {
    await this.need(
      ctx,
      me,
      ['pos:day:close', 'pos:approvals:answer', 'pos:approvals:answer-manager'],
      'NEEDS_SUPERVISOR',
      'A supervisor or manager carries the tabs over',
    );
    const day = await this.whichDay(ctx, dayIn);
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    const at = clock.now().toISOString();
    const batch = randomUUID();
    const moved = await this.prisma.$transaction(async (tx) => {
      const lines = await whatIsLeft(tx, ctx, { day, endsHour: E });
      const ids = lines.filter((l) => l.kind === 'OPEN_TABLE').map((l) => l.subjectId);
      for (const id of ids) {
        await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${id} FOR UPDATE`;
        const o = await tx.order.findUniqueOrThrow({ where: { id }, select: { metadata: true } });
        await tx.order.update({
          where: { id },
          data: {
            metadata: {
              ...((o.metadata as Prisma.JsonObject | null) ?? {}),
              carriedOver: { fromDay: day, byUserId: me.id, at, reason: reason ?? null, batch },
            } as Prisma.InputJsonValue,
          },
        });
      }
      return ids;
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'ORDERS_CARRIED_OVER',
      entityType: 'BusinessDay',
      entityId: day,
      metadata: { branchId: ctx.branchId, day, orderIds: moved, batch, reason: reason ?? null },
    });
    return { day, carried: moved.length, orderIds: moved, batch };
  }

  // ── Part 4: the close ─────────────────────────────────────────────────────────────────

  /**
   * POST /api/days/:day/close. BY_HAND: the manager alone, when no line that carries money is
   * left; each other line left becomes a follow-up in his name (T21A-D17). FORCED: with things
   * left, a second name by PIN and a reason; the state of every line is kept and each one becomes
   * a follow-up. Two at the same moment: the day lock lets one through, the other is told.
   */
  async close(
    ctx: Ctx,
    me: Me,
    dayIn: string | undefined,
    o: { how?: 'BY_HAND' | 'FORCED'; secondPin?: string; why?: string } = {},
  ) {
    const how = o.how ?? 'BY_HAND';
    await this.need(
      ctx,
      me,
      how === 'FORCED'
        ? ['pos:day:force-close']
        : ['pos:day:close', 'pos:approvals:answer-manager'],
      'NEEDS_MANAGER',
      how === 'FORCED'
        ? 'A manager forces the close, with a second name'
        : 'A manager closes the day',
    );
    const day = await this.whichDay(ctx, dayIn);
    let secondId: string | null = null;
    if (how === 'FORCED') {
      if (!o.why || o.why.trim().length < 3) {
        throw new BadRequestException({ code: 'WHY', message: 'A forced close says why' });
      }
      if (!o.secondPin) {
        throw new BadRequestException({
          code: 'SECOND',
          message: 'A forced close needs a second name',
        });
      }
      secondId = await personFromPin(
        this.prisma,
        (b, x) => this.quickPin.derivePinLookupHash(b, x),
        ctx,
        o.secondPin,
        me.id,
        'day.force-close',
        [
          'pos:day:close',
          'pos:day:force-close',
          'pos:approvals:answer',
          'pos:approvals:answer-manager',
        ],
      );
      if (secondId === me.id) {
        throw new BadRequestException({
          code: 'SECOND',
          message: 'The second name is somebody else',
        });
      }
    }
    return this.closeCore(ctx, day, how, me.id, secondId, o.why?.trim() ?? null);
  }

  /** The close by itself: only when nothing at all is left and the day is past its cut-off. */
  async closeByItself(ctx: Ctx, day: string, now = clock.now()) {
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    if (now < dayStartsAt(dayAfter(day), E)) return null;
    try {
      return await this.closeCore(ctx, day, 'BY_ITSELF', null, null, null, now);
    } catch (e) {
      const code = (e as { response?: { code?: string } })?.response?.code;
      if (code === 'LOOSE_ENDS' || code === 'DAY_CLOSED' || code === 'NOT_YET') return null;
      throw e;
    }
  }

  private async closeCore(
    ctx: Ctx,
    day: string,
    how: CloseHow,
    byId: string | null,
    secondId: string | null,
    why: string | null,
    nowIn?: Date,
  ) {
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    const start = dayStartsAt(day, E);
    const end = dayStartsAt(dayAfter(day), E);
    const batchId = randomUUID();
    const res = await this.prisma.$transaction(
      async (tx) => {
        // T13 (RT9 F5): the day lock, exclusive. Every writer asks dayHere, which takes it shared:
        // this waits for those in flight and holds new ones back; nothing lands between the read
        // of what is left and the closed day.
        await lockDayExclusive(tx, ctx.branchId);
        // The close's moment is read under the lock: every write that landed before it is before it.
        const now = nowIn ?? clock.now();
        let d = await this.row(tx, ctx, day);
        if (d && (IS_CLOSED as string[]).includes(d.status)) {
          throw new ConflictException({
            code: 'DAY_CLOSED',
            message: `${day} is already closed`,
            closedAt: d.closedAt,
            closedHow: d.closedHow,
          });
        }
        if (!d) {
          await openDay(tx, ctx, day, 'BY_HAND', byId, now);
          d = await this.row(tx, ctx, day);
        }
        const lines = await whatIsLeft(tx, ctx, { day, endsHour: E });
        if (how === 'BY_ITSELF' && lines.length > 0) {
          throw new ConflictException({
            code: 'LOOSE_ENDS',
            message: 'Something is left',
            left: lines,
          });
        }
        const blocking = lines.filter((l) => l.blocks);
        if (how === 'BY_HAND' && blocking.length > 0) {
          throw new ConflictException({
            code: 'LOOSE_ENDS',
            message: `${blocking.length} loose end${blocking.length === 1 ? '' : 's'} before the day can close`,
            looseEnds: blocking.map(oldShape),
            left: lines,
          });
        }
        const report = await this.reports.dayFigures(ctx, { from: day, to: day, start, end }, tx);
        const closerOf = byId ?? d!.closerId ?? null;
        const row = await tx.businessDay.update({
          where: { id: d!.id },
          data: {
            status: 'CLOSED',
            closedAt: now,
            closedById: byId,
            closedHow: how,
            closeSecondId: secondId,
            closeWhy: why,
            closeState: lines.length
              ? (lines as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            report: report as unknown as Prisma.InputJsonValue,
            reportVersion: 1,
            resetBatch: batchId,
            closerId: d!.closerId ?? byId,
          },
        });
        // T16B part 2: the day's close opens every station closed tonight.
        await this.stations?.openAfterClose(tx, ctx, day);
        // T16B-D23: prices and resting dishes whose day is tomorrow start at this close.
        const next = new Date(`${day}T00:00:00Z`);
        next.setUTCDate(next.getUTCDate() + 1);
        await this.dishes?.applyDue(tx, ctx, next.toISOString().slice(0, 10));
        await this.dishes?.wakeResting(tx, ctx, next.toISOString().slice(0, 10));
        await tx.dayReportVersion.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            businessDayId: row.id,
            day,
            version: 1,
            why: 'CLOSE',
            report: report as unknown as Prisma.InputJsonValue,
            lateCount: 0,
            madeById: byId,
            madeAt: now,
          },
        });
        // Each thing left becomes something to follow up, with a name and a date.
        const byWhen = new Date(end.getTime() + 24 * 3600_000);
        for (const l of lines) {
          await tx.followUp.create({
            data: {
              orgId: ctx.organizationId,
              branchId: ctx.branchId,
              businessDay: day,
              fromType: 'BusinessDay',
              fromId: row.id,
              whoId: l.personId ?? closerOf,
              what: `${l.summary} (${l.kind})`,
              byWhen,
              createdById: byId,
            },
          });
        }
        // T17 part 5: the day's kept totals are built again as it closes.
        await this.totals.build(tx, ctx.organizationId, ctx.branchId, day, 'CLOSE');
        await this.resets(tx, ctx, end, day, batchId, byId, now);
        await this.alerts.clear(tx, ctx, 'DAY_NOT_CLOSED', 'BusinessDay', day, 'closed');
        await this.alerts.clear(tx, ctx, 'DAY_CLOSER_NAMED', 'BusinessDay', day, 'closed');
        await this.alerts.raise(tx, ctx, {
          kind: 'DAY_CLOSED',
          subjectType: 'BusinessDay',
          subjectId: day,
          summary: `${day} closed ${how === 'BY_ITSELF' ? 'by itself' : how === 'FORCED' ? 'with things left' : 'by the manager'}`,
          payload: { how, byUserId: byId, secondId, left: lines.length },
        });
        // The manager's day report is drafted by the house now: figures and what went wrong.
        await this.papers.draftDayReport(tx, ctx, day, closerOf, report);
        return { row, report, lines };
      },
      { timeout: 30_000, maxWait: 30_000 },
    );
    await this.audit.log({
      actorUserId: byId,
      action: 'BUSINESS_DAY_CLOSED',
      entityType: 'BusinessDay',
      entityId: res.row.id,
      metadata: {
        branchId: ctx.branchId,
        day,
        how,
        secondId,
        why,
        left: res.lines.length,
        report: res.report,
      },
    });
    return {
      day,
      number: res.row.number,
      status: 'CLOSED' as const,
      closedAt: res.row.closedAt,
      closedHow: how,
      report: res.report,
      resetBatch: batchId,
      followUps: res.lines.length,
    };
  }

  /** What the close always did: sold-out marks, "we have it", the waiting list's phones. */
  private async resets(
    tx: Tx,
    ctx: Ctx,
    end: Date,
    day: string,
    batchId: string,
    byId: string | null,
    now: Date,
  ) {
    const rows = await tx.$queryRaw<{ menu_item_id: string }[]>`
      SELECT "menu_item_id" FROM "menu_item_availability"
       WHERE "branch_id" = ${ctx.branchId} AND ("state" = 'SOLD_OUT' OR "left" IS NOT NULL)
         AND "since" < (${end.toISOString()}::timestamptz AT TIME ZONE 'UTC')
       ORDER BY "menu_item_id" FOR UPDATE`;
    for (const { menu_item_id: menuItemId } of rows) {
      const before = await tx.menuItemAvailability.findUniqueOrThrow({ where: { menuItemId } });
      await tx.menuItemAvailability.update({
        where: { menuItemId },
        data: {
          state: 'AVAILABLE',
          source: 'MANUAL',
          left: null,
          lowAt: DEFAULT_LOW_AT,
          since: now,
          byUserId: byId,
        },
      });
      await logChange(tx, ctx, menuItemId, {
        change: 'RESET',
        fromState: before.state,
        toState: 'AVAILABLE',
        source: before.source,
        leftBefore: before.left,
        leftAfter: null,
        byUserId: byId,
        batchId,
        createdAt: now,
      });
    }
    await tx.stockAvailabilityOverride.updateMany({
      where: { branchId: ctx.branchId, businessDay: day, clearedAt: null },
      data: { clearedAt: now },
    });
    await wipeWaitingPhones(tx, ctx.branchId, day, now);
  }

  /** After a drawer is counted: the day it belongs to may close by itself. */
  @OnEvent(TILL_COUNTED, { async: true, promisify: true })
  async onTillCounted(e: TillCounted) {
    try {
      await this.papers.drawerCountIn(e);
      const t = await this.prisma.tillSession.findUnique({
        where: { id: e.tillId },
        select: { businessDay: true },
      });
      const day = t?.businessDay ?? (await this.whichDay(e.ctx));
      await this.closeByItself(e.ctx, day);
    } catch (err) {
      this.log.warn(`after a drawer count: ${(err as Error).message}`);
    }
  }

  /** The clock's beat (days.tick). */
  async tick(ctx: Ctx, now = clock.now()) {
    const open = await this.prisma.businessDay.findMany({
      where: { branchId: ctx.branchId, status: { in: NOT_CLOSED } },
      orderBy: { day: 'asc' },
      select: { day: true },
    });
    const closed: string[] = [];
    for (const d of open) {
      const r = await this.closeByItself(ctx, d.day, now);
      if (r) closed.push(d.day);
    }
    const climbed = await this.papers.climb(ctx, now);
    const told = await this.tellUnsigned(ctx, now);
    const late = await this.followUpsLate(ctx, now);
    return { closed, climbed, told, late };
  }

  /** G-94: days closed and not signed after 3 days: the owner is told, once a day. */
  async tellUnsigned(ctx: Ctx, now = clock.now()) {
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    const today = clockDay(now, E);
    const d0 = new Date(`${today}T00:00:00Z`);
    d0.setUTCDate(d0.getUTCDate() - UNSIGNED_AFTER_DAYS);
    const before = d0.toISOString().slice(0, 10);
    const waiting = await this.prisma.businessDay.findMany({
      where: {
        branchId: ctx.branchId,
        status: 'CLOSED',
        day: { lte: before },
        openedHow: { not: 'BEFORE_T21A' },
      },
      select: { day: true },
      orderBy: { day: 'asc' },
    });
    if (!waiting.length) {
      return 0;
    }
    // One a day: the alert's subject is today; it is raised once (ON CONFLICT), cleared tomorrow.
    await this.prisma.staffAlert.updateMany({
      where: {
        branchId: ctx.branchId,
        kind: 'DAYS_NOT_SIGNED',
        state: 'OPEN',
        subjectId: { not: today },
      },
      data: { state: 'CLEARED', clearedAt: now, clearedBy: 'a new day' },
    });
    const made = await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
      kind: 'DAYS_NOT_SIGNED',
      subjectType: 'Day',
      subjectId: today,
      summary: `${waiting.length} day${waiting.length === 1 ? '' : 's'} closed and not signed`,
      payload: { days: waiting.map((w) => w.day) },
    });
    return made ? waiting.length : 0;
  }

  private async followUpsLate(ctx: Ctx, now: Date) {
    const late = await this.prisma.followUp.findMany({
      where: { branchId: ctx.branchId, state: 'OPEN', byWhen: { lt: now } },
      select: { id: true, what: true, whoId: true },
      take: 200,
    });
    let n = 0;
    for (const f of late) {
      if (
        await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
          kind: 'FOLLOW_UP_LATE',
          subjectType: 'FollowUp',
          subjectId: f.id,
          summary: `Not followed up: ${f.what}`,
          payload: { whoId: f.whoId },
        })
      )
        n++;
    }
    return n;
  }

  // ── Part 7: the signature ───────────────────────────────────────────────────────────────

  /** POST /api/days/:day/sign: somebody who did not close it; one record L2 posts from. */
  async sign(ctx: Ctx, me: Me, dayIn: string, ticks?: Record<string, unknown>) {
    await this.need(
      ctx,
      me,
      ['pos:day:report:sign'],
      'NEEDS_SIGNER',
      'The accountant, the manager or the owner signs',
    );
    const day = await this.whichDay(ctx, dayIn);
    const out = await this.prisma.$transaction(async (tx) => {
      await lockDayExclusive(tx, ctx.branchId);
      const d = await this.row(tx, ctx, day);
      if (!d || d.status !== 'CLOSED') {
        throw new ConflictException({
          code: d?.status === 'SIGNED' ? 'DAY_SIGNED' : 'NOT_CLOSED',
          message: d?.status === 'SIGNED' ? `${day} is signed already` : `${day} is not closed`,
        });
      }
      if (me.id === d.closedById || me.id === d.closerId) {
        throw new ForbiddenException({
          code: 'CLOSER_SIGNS',
          message: 'Whoever closed the day does not sign it',
        });
      }
      // T16B part 0e (V3-111): the second name of a forced close stood beside it; not the signer.
      if (d.closeSecondId && me.id === d.closeSecondId) {
        throw new ForbiddenException({
          code: 'SECOND_SIGNS',
          message: 'You were the second name of this close: somebody else signs it',
        });
      }
      const v = await tx.dayReportVersion.findUniqueOrThrow({
        where: { businessDayId_version: { businessDayId: d.id, version: d.reportVersion } },
      });
      const sig = await tx.daySignature.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          businessDayId: d.id,
          day,
          version: d.reportVersion,
          what: 'SIGNED',
          byUserId: me.id,
          ticks: (ticks ?? null) as Prisma.InputJsonValue,
          figures: v.report as Prisma.InputJsonValue,
          at: clock.now(),
        },
      });
      await tx.businessDay.update({
        where: { id: d.id },
        data: { status: 'SIGNED', signedAt: sig.at, signedById: me.id },
      });
      return sig;
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'BUSINESS_DAY_SIGNED',
      entityType: 'BusinessDay',
      entityId: out.businessDayId,
      metadata: { branchId: ctx.branchId, day, version: out.version, signatureId: out.id },
    });
    return {
      day,
      status: 'SIGNED' as const,
      signatureId: out.id,
      version: out.version,
      at: out.at,
    };
  }

  /** POST /api/days/:day/reopen: a second person by PIN, a reason, and how far back one may go. */
  async reopen(ctx: Ctx, me: Me, dayIn: string, o: { secondPin?: string; why?: string }) {
    await this.need(
      ctx,
      me,
      ['pos:day:reopen'],
      'NEEDS_SIGNER',
      'The accountant, the manager or the owner opens a signed day',
    );
    const day = await this.whichDay(ctx, dayIn);
    if (!o.why || o.why.trim().length < 3)
      throw new BadRequestException({ code: 'WHY', message: 'Say why' });
    if (!o.secondPin)
      throw new BadRequestException({ code: 'SECOND', message: 'A second person is needed' });
    const secondId = await personFromPin(
      this.prisma,
      (b, x) => this.quickPin.derivePinLookupHash(b, x),
      ctx,
      o.secondPin,
      me.id,
      'day.reopen',
      // T16B part 0e: the second may open or sign a day; reading its report is not enough.
      ['pos:day:reopen', 'pos:day:report:sign'],
    );
    if (secondId === me.id)
      throw new BadRequestException({
        code: 'SECOND',
        message: 'The second person is somebody else',
      });
    const r = await rightsHere(this.prisma, me.id, ctx);
    const lv = bestLevel(r.jobRoles);
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    const today = clockDay(clock.now(), E);
    const back = Math.round(
      (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86_400_000,
    );
    const may = REOPEN_DAYS_BACK[lv] ?? -1;
    if (back > may) {
      throw new ForbiddenException({
        code: 'TOO_FAR_BACK',
        message: `You may open a signed day up to ${Math.max(may, 0)} day${may === 1 ? '' : 's'} back`,
        daysBack: back,
        mayGoBack: Math.max(may, 0),
      });
    }
    const out = await this.prisma.$transaction(async (tx) => {
      await lockDayExclusive(tx, ctx.branchId);
      const d = await this.row(tx, ctx, day);
      if (!d || d.status !== 'SIGNED') {
        throw new ConflictException({ code: 'NOT_SIGNED', message: `${day} is not signed` });
      }
      const sig = await tx.daySignature.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          businessDayId: d.id,
          day,
          version: d.reportVersion,
          what: 'REOPENED',
          byUserId: me.id,
          secondById: secondId,
          why: o.why!.trim(),
          figures: (d.report ?? {}) as Prisma.InputJsonValue,
          at: clock.now(),
        },
      });
      await tx.businessDay.update({
        where: { id: d.id },
        data: { status: 'CLOSED', signedAt: null, signedById: null },
      });
      return sig;
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'BUSINESS_DAY_REOPENED',
      entityType: 'BusinessDay',
      entityId: out.businessDayId,
      metadata: { branchId: ctx.branchId, day, secondId, why: o.why!.trim() },
    });
    return { day, status: 'CLOSED' as const, reopenedBy: me.id, secondId };
  }

  /** GET /api/days/month/:month: every day of the month with its state, in one answer. */
  async month(ctx: Ctx, month: string) {
    if (!/^\d{4}-\d{2}$/.test(month)) throw new BadRequestException('A month is written YYYY-MM');
    const rows = await this.prisma.businessDay.findMany({
      where: { branchId: ctx.branchId, day: { startsWith: month } },
      orderBy: { day: 'asc' },
    });
    const by = new Map(rows.map((r) => [r.day, r]));
    const first = new Date(`${month}-01T00:00:00Z`);
    const days: unknown[] = [];
    for (
      let d = new Date(first);
      d.getUTCMonth() === first.getUTCMonth();
      d.setUTCDate(d.getUTCDate() + 1)
    ) {
      const k = d.toISOString().slice(0, 10);
      const r = by.get(k);
      days.push({
        day: k,
        number: r?.number ?? null,
        status: r?.status ?? 'NONE',
        closedHow: r?.closedHow ?? null,
        closedAt: r?.closedAt ?? null,
        signedAt: r?.signedAt ?? null,
        reportVersion: r?.reportVersion ?? 0,
        lateCount: r?.lateCount ?? 0,
        // L1's lock on the month stands above the day's own state.
      });
    }
    const lock = await this.prisma.$queryRaw<{ locked: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM accounting_periods p JOIN branches b ON b.legal_entity_id = p.legal_entity_id
         WHERE b.id = ${ctx.branchId} AND p.status = 'LOCKED'
           AND to_char(p.starts_on, 'YYYY-MM') = ${month}) AS locked`.catch(() => [
      { locked: false },
    ]);
    return { month, locked: !!lock[0]?.locked, days };
  }

  // ── Part 6: versions of a closed day's report ───────────────────────────────────────────

  /** GET /api/days/:day/report: the report as closed, and now, with how many came late. */
  async report(ctx: Ctx, dayIn: string) {
    const day = await this.whichDay(ctx, dayIn);
    const d = await this.row(this.prisma, ctx, day);
    if (!d || !(IS_CLOSED as string[]).includes(d.status))
      throw new NotFoundException(`${day} is not closed`);
    const vs = await this.prisma.dayReportVersion.findMany({
      where: { businessDayId: d.id },
      orderBy: { version: 'asc' },
    });
    const first = vs[0];
    const last = vs[vs.length - 1];
    return {
      day,
      status: d.status,
      line:
        d.lateCount > 0
          ? `as closed, now, ${d.lateCount} late entr${d.lateCount === 1 ? 'y' : 'ies'}`
          : 'as closed',
      asClosed: first ? { version: 1, madeAt: first.madeAt, report: first.report } : null,
      now: last
        ? { version: last.version, madeAt: last.madeAt, why: last.why, report: last.report }
        : null,
      versions: vs.map((v) => ({
        version: v.version,
        why: v.why,
        madeAt: v.madeAt,
        lateCount: v.lateCount,
      })),
      lateCount: d.lateCount,
    };
  }

  /** A new version of a closed day's report, after something came in late (part 6). */
  async newVersion(
    tx: Tx,
    ctx: Ctx,
    day: string,
    why: 'LATE' | 'BACKDATED' | 'ADJUSTMENT',
    byId: string | null,
  ) {
    const d = await this.row(tx, ctx, day);
    if (!d || d.status !== 'CLOSED')
      throw new ConflictException({ code: 'NOT_CLOSED', message: `${day} is not closed` });
    const E = await endsHourHere(tx, ctx.organizationId);
    // T17: only the day that changed is built again, and before its figures are read: the register
    // answers a closed day from its kept build, so a version read first would show the entry
    // before. A figure that moved is told to the owner and the accountant (T17-D24).
    const lastBuilt = await tx.dayTotalBuild.findFirst({
      where: { branchId: ctx.branchId, businessDay: day },
      orderBy: { builtAt: 'desc' },
      select: { builtAt: true },
    });
    if (lastBuilt)
      await this.totals.rebuildLate(tx, ctx.organizationId, ctx.branchId, day, lastBuilt.builtAt);
    else await this.totals.build(tx, ctx.organizationId, ctx.branchId, day, 'LATE');
    const report = await this.reports.dayFigures(
      ctx,
      { from: day, to: day, start: dayStartsAt(day, E), end: dayStartsAt(dayAfter(day), E) },
      tx,
    );
    const lateCount = d.lateCount + 1;
    const version = d.reportVersion + 1;
    await tx.dayReportVersion.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        businessDayId: d.id,
        day,
        version,
        why,
        report: report as unknown as Prisma.InputJsonValue,
        lateCount,
        madeById: byId,
        madeAt: clock.now(),
      },
    });
    await tx.businessDay.update({
      where: { id: d.id },
      data: { reportVersion: version, lateCount },
    });
    return { version, lateCount };
  }

  // ── Part 8: the phones and the card machine, once for the house ─────────────────────────

  /** POST /api/days/:day/reads: one person reads each source, blind; the answer never says more. */
  async read(ctx: Ctx, me: Me, dayIn: string | undefined, source: string, amount: string) {
    await this.need(
      ctx,
      me,
      ['pos:day:reads:write'],
      'MAY_NOT',
      'Reading the phones is for the cashier or above',
    );
    if (!['MTN', 'AIRTEL', 'CARD'].includes(source))
      throw new BadRequestException('MTN, AIRTEL or CARD');
    let amt: Decimal;
    try {
      amt = new Decimal(amount);
    } catch {
      throw new BadRequestException('An amount is a number');
    }
    if (amt.isNeg() || amt.decimalPlaces() > 2)
      throw new BadRequestException('An amount is 0 or more');
    const day = await this.whichDay(ctx, dayIn);
    const r = await this.prisma.$transaction(async (tx) => {
      // The read goes in while the day is not closed; it is never replaced (law 3).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext(${`day:${ctx.branchId}`}))`;
      const d = await this.row(tx, ctx, day);
      if (d && (IS_CLOSED as string[]).includes(d.status)) {
        throw new ConflictException({ code: 'DAY_CLOSED', message: `${day} is closed` });
      }
      const had = await tx.houseRead.findFirst({
        where: { branchId: ctx.branchId, businessDay: day, source, sentBackAt: null },
        select: { id: true },
      });
      if (had) {
        throw new ConflictException({
          code: 'READ_ALREADY',
          message: `${source} is read for the house already`,
        });
      }
      return tx.houseRead.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          businessDay: day,
          source,
          amount: amt,
          byUserId: me.id,
          at: clock.now(),
        },
      });
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'HOUSE_READ',
      entityType: 'HouseRead',
      entityId: r.id,
      metadata: { branchId: ctx.branchId, day, source },
    });
    // Blind: what was read is not even echoed (a count is never shown against what should be).
    return { id: r.id, day, source, at: r.at, read: true };
  }
}

/** The five blocking kinds, in the old `/api/day-close` shape. */
export function oldShape(l: LeftLine) {
  return {
    kind: l.kind,
    subjectType: l.subjectType,
    subjectId: l.subjectId,
    summary: l.summary,
    waysOut: l.waysOut.filter((w) => !w.startsWith('POST /api/days/')),
  };
}

export { BLOCKING };
