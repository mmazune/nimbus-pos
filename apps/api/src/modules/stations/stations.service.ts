import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrepStation, Prisma, StationKind } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { clock } from '../../common/clock';
import { dayNow } from '../../common/day/day-here';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { allowedMinutesFor, minutesLate } from '../../measures/late';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string };
type Tx = Prisma.TransactionClient;
type Db = PrismaService | Tx;

/** T16B part 2 (T16B-D1): the four stations of before keep these codes in every branch. */
export const OLD_CODES: PrepStation[] = ['KITCHEN', 'BAR', 'COLD_KITCHEN', 'DESSERT'];
const OLD_NAME: Record<string, string> = {
  KITCHEN: 'Kitchen',
  BAR: 'Bar',
  COLD_KITCHEN: 'Cold kitchen',
  DESSERT: 'Desserts',
};
const OLD_KIND: Record<string, StationKind> = {
  KITCHEN: 'FOOD',
  BAR: 'DRINKS',
  COLD_KITCHEN: 'FOOD',
  DESSERT: 'FOOD',
};
/** A new station's tickets are filed under the old code of its kind, so older screens see them. */
export const CODE_OF_KIND: Record<StationKind, PrepStation> = { FOOD: 'KITCHEN', DRINKS: 'BAR' };

export interface StationInput {
  name?: string;
  code?: string;
  kind?: StationKind;
  sortOrder?: number;
  storeId?: string | null;
  lateMinutes?: number | null;
  printerId?: string | null;
  secondPrinterId?: string | null;
  screens?: unknown;
}

/**
 * T16B part 2 (V3-51): stations as records. Name, kind, order, the store it takes from, its late
 * minutes, its printers and screens, and whether it is open tonight. Closing one tonight moves its
 * unmade tickets to another, with the station's name on them; the day's close opens it again. A
 * station with work or history is put away, never deleted.
 */
@Injectable()
export class StationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {}

  /** The four of before, made for a branch that has none yet (a branch made after T16B). */
  async ensureOld(db: Db, ctx: Ctx) {
    return StationsService.ensureOldIn(db, ctx);
  }

  static async ensureOldIn(db: Db, ctx: Ctx) {
    const have = await db.station.count({ where: { branchId: ctx.branchId } });
    if (have) return;
    const links = await db.stationStore.findMany({ where: { branchId: ctx.branchId } });
    // skipDuplicates (ON CONFLICT DO NOTHING): safe inside a send's transaction, and when two
    // screens ask at once.
    await db.station.createMany({
      skipDuplicates: true,
      data: OLD_CODES.map((code, i) => ({
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        code,
        name: OLD_NAME[code],
        kind: OLD_KIND[code],
        prepStation: code,
        sortOrder: i + 1,
        storeId: links.find((l) => l.station === code)?.storeId ?? null,
      })),
    });
  }

  /**
   * The station record a dish goes to tonight: its own record, else the old code's record in the
   * branch; then, while that one is closed, where it sends. Null for a dish with no station.
   */
  static async target(db: Db, ctx: Ctx, item: { station: string; stationId: string | null }) {
    if (item.station === 'NONE' && !item.stationId) return null;
    let s = item.stationId
      ? await db.station.findUnique({ where: { id: item.stationId } })
      : await db.station.findUnique({
          where: { branchId_code: { branchId: ctx.branchId, code: item.station } },
        });
    const own = s;
    for (let hops = 0; s?.closedTonightAt && s.redirectToId && hops < 4; hops++)
      s = await db.station.findUnique({ where: { id: s.redirectToId } });
    return s ? { station: s, movedFrom: own && own.id !== s.id ? own : null } : null;
  }

  async list(ctx: Ctx, opts: { all?: boolean } = {}) {
    await this.ensureOld(this.prisma, ctx);
    const rows = await this.prisma.station.findMany({
      where: { branchId: ctx.branchId, ...(opts.all ? {} : { putAwayAt: null }) },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return { stations: rows.map((s) => this.shape(s, rows)) };
  }

  async one(ctx: Ctx, id: string, db: Db = this.prisma) {
    await this.ensureOld(db, ctx);
    const s = await db.station.findFirst({
      where: { branchId: ctx.branchId, OR: [{ id }, { code: id }] },
    });
    if (!s) throw new NotFoundException('No such station here');
    return s;
  }

  shape(s: Prisma.StationGetPayload<object>, all: Prisma.StationGetPayload<object>[] = []) {
    const to = s.redirectToId ? all.find((x) => x.id === s.redirectToId) : null;
    return {
      id: s.id,
      code: s.code,
      name: s.name,
      kind: s.kind,
      ticketsFiledAs: s.prepStation,
      sortOrder: s.sortOrder,
      storeId: s.storeId,
      lateMinutes: s.lateMinutes,
      printerId: s.printerId,
      secondPrinterId: s.secondPrinterId,
      screens: s.screens,
      tonight: s.closedTonightAt
        ? {
            open: false,
            closedAt: s.closedTonightAt,
            why: s.closedWhy,
            sendsTo: to ? { id: to.id, name: to.name } : s.redirectToId,
          }
        : { open: true },
      foodClosed: !!s.foodClosedAt,
      lastOrders: s.lastOrdersAt ? { calledAt: s.lastOrdersAt, endsAt: s.lastOrdersEndAt } : null,
      putAway: !!s.putAwayAt,
    };
  }

  async create(ctx: Ctx, me: Me, b: StationInput) {
    const name = b.name?.trim();
    if (!name) throw new BadRequestException({ code: 'NAME', message: 'A station has a name' });
    if (!b.kind || !['FOOD', 'DRINKS'].includes(b.kind))
      throw new BadRequestException({ code: 'KIND', message: 'A station makes food or drinks' });
    await this.ensureOld(this.prisma, ctx);
    const code =
      (b.code?.trim() || name)
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 30) || 'STATION';
    if (b.storeId) await this.storeHere(ctx, b.storeId);
    const s = await this.prisma.station
      .create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          code,
          name,
          kind: b.kind,
          prepStation: OLD_CODES.includes(code as PrepStation)
            ? (code as PrepStation)
            : CODE_OF_KIND[b.kind],
          sortOrder:
            b.sortOrder ??
            (await this.prisma.station.count({ where: { branchId: ctx.branchId } })) + 1,
          storeId: b.storeId ?? null,
          lateMinutes: b.lateMinutes ?? null,
          printerId: b.printerId ?? null,
          secondPrinterId: b.secondPrinterId ?? null,
          screens: (b.screens ?? undefined) as Prisma.InputJsonValue | undefined,
        },
      })
      .catch((e: unknown) => {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
          throw new ConflictException({
            code: 'CODE_TAKEN',
            message: `A station ${code} exists here`,
          });
        throw e;
      });
    await this.event(ctx, s.id, 'MADE', me.id, null, 0, name);
    await this.audit.log({
      actorUserId: me.id,
      action: 'STATION_MADE',
      entityType: 'Station',
      entityId: s.id,
      metadata: { branchId: ctx.branchId, code, kind: b.kind },
    });
    return this.shape(s);
  }

  async change(ctx: Ctx, me: Me, id: string, b: StationInput) {
    const s = await this.one(ctx, id);
    if (s.putAwayAt)
      throw new ConflictException({ code: 'PUT_AWAY', message: 'This station is put away' });
    if (b.storeId) await this.storeHere(ctx, b.storeId);
    if (b.lateMinutes != null && (b.lateMinutes < 0 || b.lateMinutes > 240))
      throw new BadRequestException({ code: 'LATE', message: 'Late minutes are 0 to 240' });
    const done = await this.prisma.station.update({
      where: { id: s.id },
      data: {
        name: b.name?.trim() || undefined,
        sortOrder: b.sortOrder ?? undefined,
        storeId: b.storeId === undefined ? undefined : b.storeId,
        lateMinutes: b.lateMinutes === undefined ? undefined : b.lateMinutes,
        printerId: b.printerId === undefined ? undefined : b.printerId,
        secondPrinterId: b.secondPrinterId === undefined ? undefined : b.secondPrinterId,
        screens: b.screens === undefined ? undefined : (b.screens as Prisma.InputJsonValue),
      },
    });
    await this.event(ctx, s.id, 'CHANGED', me.id, null, 0, JSON.stringify(b).slice(0, 300));
    return this.shape(done);
  }

  private async storeHere(ctx: Ctx, storeId: string) {
    const st = await this.prisma.store.findFirst({
      where: { id: storeId, branchId: ctx.branchId, isActive: true },
    });
    if (!st) throw new BadRequestException({ code: 'STORE', message: 'No such store here' });
  }

  /**
   * Close a station tonight and send its unmade tickets to another (A-KIT-013). The other must be
   * open, of the same kind and not itself; every moved ticket says where it came from.
   */
  async closeTonight(ctx: Ctx, me: Me, id: string, b: { sendToId?: string; why?: string }) {
    const s = await this.one(ctx, id);
    if (s.putAwayAt)
      throw new ConflictException({ code: 'PUT_AWAY', message: 'This station is put away' });
    if (s.closedTonightAt)
      throw new ConflictException({ code: 'CLOSED', message: `${s.name} is closed already` });
    if (!b.sendToId)
      throw new BadRequestException({
        code: 'SEND_TO',
        message: 'Say which station takes its tickets',
      });
    const to = await this.one(ctx, b.sendToId);
    if (to.id === s.id)
      throw new BadRequestException({ code: 'SAME', message: 'A station does not send to itself' });
    if (to.kind !== s.kind)
      throw new BadRequestException({
        code: 'KIND',
        message: `${to.name} makes ${to.kind === 'FOOD' ? 'food' : 'drinks'}`,
      });
    if (to.closedTonightAt || to.putAwayAt)
      throw new ConflictException({
        code: 'TARGET_CLOSED',
        message: `${to.name} is closed tonight`,
      });
    const day = await dayNow(this.prisma, ctx);
    const now = clock.now();
    const moved = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "stations" WHERE "id" = ${s.id} FOR UPDATE`;
      const again = await tx.station.findUniqueOrThrow({ where: { id: s.id } });
      if (again.closedTonightAt)
        throw new ConflictException({ code: 'CLOSED', message: `${s.name} is closed already` });
      await tx.station.update({
        where: { id: s.id },
        data: {
          closedTonightAt: now,
          closedTonightById: me.id,
          closedTonightDay: day,
          closedWhy: b.why?.trim() || null,
          redirectToId: to.id,
        },
      });
      const n = await this.moveTickets(tx, ctx, s, to);
      await this.event(ctx, s.id, 'CLOSED_TONIGHT', me.id, to.id, n, b.why ?? null, day, tx);
      return n;
    });
    await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
      kind: 'STATION_CLOSED',
      subjectType: 'Station',
      subjectId: s.id,
      summary: `${s.name} is closed tonight: its tickets go to ${to.name}`,
      payload: { from: s.name, to: to.name, moved },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'STATION_CLOSED_TONIGHT',
      entityType: 'Station',
      entityId: s.id,
      metadata: { branchId: ctx.branchId, to: to.id, moved, day },
    });
    return { ...this.shape(await this.one(ctx, s.id), [to]), moved };
  }

  /** Unmade tickets of `from` go to `to`; each keeps the name of where it came from. */
  private async moveTickets(
    tx: Tx,
    ctx: Ctx,
    from: { id: string; name: string },
    to: { id: string; prepStation: PrepStation; name: string },
  ) {
    const open = await tx.kdsTicket.findMany({
      where: { branchId: ctx.branchId, stationId: from.id, status: { in: ['QUEUED', 'RECALLED'] } },
      select: { id: true, metadata: true },
    });
    for (const t of open) {
      await tx.kdsTicket.update({
        where: { id: t.id },
        data: {
          stationId: to.id,
          station: to.prepStation,
          movedFromStationId: from.id,
          metadata: {
            ...((t.metadata as Prisma.JsonObject | null) ?? {}),
            movedFrom: {
              stationId: from.id,
              name: from.name,
              words: `from the ${from.name.toLowerCase()}`,
            },
          } as Prisma.InputJsonValue,
        },
      });
    }
    return open.length;
  }

  /** Open it again tonight by hand; its moved tickets stay where they are being made. */
  async openTonight(ctx: Ctx, me: Me, id: string) {
    const s = await this.one(ctx, id);
    if (!s.closedTonightAt) return this.shape(s);
    const done = await this.prisma.station.update({
      where: { id: s.id },
      data: {
        closedTonightAt: null,
        closedTonightById: null,
        closedTonightDay: null,
        closedWhy: null,
        redirectToId: null,
      },
    });
    await this.event(ctx, s.id, 'OPENED', me.id, null, 0, null);
    return this.shape(done);
  }

  /** T16B part 2: the day's close opens every station closed on that day, and ends tonight's calls. */
  async openAfterClose(db: Db, ctx: Ctx, day: string) {
    const closed = await db.station.findMany({
      where: {
        branchId: ctx.branchId,
        OR: [
          { closedTonightAt: { not: null } },
          { foodClosedAt: { not: null } },
          { lastOrdersAt: { not: null } },
        ],
      },
    });
    for (const s of closed) {
      if (s.closedTonightDay && s.closedTonightDay > day) continue;
      await db.station.update({
        where: { id: s.id },
        data: {
          closedTonightAt: null,
          closedTonightById: null,
          closedTonightDay: null,
          closedWhy: null,
          redirectToId: null,
          foodClosedAt: null,
          lastOrdersAt: null,
          lastOrdersEndAt: null,
        },
      });
      await this.event(ctx, s.id, 'OPENED_BY_CLOSE', null, null, 0, null, day, db);
    }
    return closed.length;
  }

  /** The kitchen closed for food, or open again (A-KIT-014). */
  async foodClosed(ctx: Ctx, me: Me, id: string, closed: boolean) {
    const s = await this.one(ctx, id);
    const done = await this.prisma.station.update({
      where: { id: s.id },
      data: { foodClosedAt: closed ? clock.now() : null },
    });
    await this.event(ctx, s.id, closed ? 'FOOD_CLOSED' : 'FOOD_OPEN', me.id, null, 0, null);
    await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
      kind: 'STATION_CLOSED',
      subjectType: 'Station',
      subjectId: s.id,
      summary: closed ? `${s.name} takes no more food tonight` : `${s.name} takes food again`,
      payload: { station: s.name, closed },
    });
    return this.shape(done);
  }

  /** Last orders in N minutes: every waiter is told (A-KIT-015). */
  async lastOrders(ctx: Ctx, me: Me, id: string, minutes: number) {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120)
      throw new BadRequestException({
        code: 'MINUTES',
        message: 'Last orders in 1 to 120 minutes',
      });
    const s = await this.one(ctx, id);
    const now = clock.now();
    const done = await this.prisma.station.update({
      where: { id: s.id },
      data: { lastOrdersAt: now, lastOrdersEndAt: new Date(now.getTime() + minutes * 60_000) },
    });
    await this.event(ctx, s.id, 'LAST_ORDERS', me.id, null, 0, `${minutes} minutes`);
    await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
      kind: 'LAST_ORDERS',
      subjectType: 'Station',
      subjectId: s.id,
      summary: `Last orders at ${s.name} in ${minutes} minutes`,
      payload: { station: s.name, minutes, endsAt: done.lastOrdersEndAt },
    });
    return this.shape(done);
  }

  /** Put away, never deleted: no dish may still be sent to it, and no ticket still waits on it. */
  async putAway(ctx: Ctx, me: Me, id: string) {
    const s = await this.one(ctx, id);
    if (s.putAwayAt) return this.shape(s);
    const [dishes, waiting] = await Promise.all([
      this.prisma.menuItem.count({
        where: { branchId: ctx.branchId, stationId: s.id, dishState: { not: 'RETIRED' } },
      }),
      this.prisma.kdsTicket.count({
        where: { branchId: ctx.branchId, stationId: s.id, status: { in: ['QUEUED', 'RECALLED'] } },
      }),
    ]);
    if (dishes || waiting)
      throw new ConflictException({
        code: 'STILL_USED',
        message: `${s.name} still has ${dishes} dish(es) and ${waiting} ticket(s): move them first`,
        dishes,
        waiting,
      });
    const done = await this.prisma.station.update({
      where: { id: s.id },
      data: { putAwayAt: clock.now(), putAwayById: me.id },
    });
    await this.event(ctx, s.id, 'PUT_AWAY', me.id, null, 0, null);
    return this.shape(done);
  }

  /**
   * T16B-D9: a station's whole lane, oldest first, with nothing cut (the old queue keeps paging).
   * Each ticket carries its lines' choices, notes and kitchen names, and its late minutes by the
   * one rule (the dish's own minutes plus the venue's).
   */
  async lane(ctx: Ctx, id: string) {
    const s = await this.one(ctx, id);
    const settings = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { lateExtraMinutes: true },
    });
    const extra = s.lateMinutes ?? settings?.lateExtraMinutes ?? 5;
    const tickets = await this.prisma.kdsTicket.findMany({
      where: { branchId: ctx.branchId, stationId: s.id, status: { in: ['QUEUED', 'RECALLED'] } },
      include: {
        items: {
          include: {
            orderItem: {
              include: {
                menuItem: {
                  select: {
                    id: true,
                    name: true,
                    kitchenName: true,
                    usualMinutes: true,
                    metadata: true,
                  },
                },
                order: {
                  select: { id: true, allergies: true, table: { select: { label: true } } },
                },
              },
            },
          },
        },
        order: { select: { id: true, orderNumber: true, table: { select: { label: true } } } },
      },
      orderBy: [{ firstAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
    });
    const now = clock.now();
    return {
      station: this.shape(s),
      count: tickets.length,
      tickets: tickets.map((t) => {
        const lines = t.items.map((i) => ticketLine(i.orderItem, i.voidedAt));
        const usual = Math.max(0, ...lines.map((l) => l.usualMinutes ?? 0));
        const allowed = allowedMinutesFor(usual || null, extra);
        return {
          id: t.id,
          orderId: t.orderId,
          orderNumber: t.order.orderNumber,
          table: t.order.table?.label ?? null,
          status: t.status,
          startedAt: t.startedAt,
          first: t.firstAt ? { at: t.firstAt, why: t.firstWhy } : null,
          etaAt: t.etaAt,
          movedFrom:
            (t.metadata as { movedFrom?: { name: string; words: string } } | null)?.movedFrom ??
            null,
          allowedMinutes: allowed,
          minutesLate: minutesLate(t.startedAt, now, allowed),
          lines,
        };
      }),
    };
  }

  /** The sum of what is still to make at a station (A-KIT-016). */
  async toMake(ctx: Ctx, id: string) {
    const lane = await this.lane(ctx, id);
    const sum = new Map<string, { name: string; quantity: number }>();
    for (const t of lane.tickets)
      for (const l of t.lines) {
        if (l.voided || l.upAt || l.readyAt) continue;
        const k = `${l.menuItemId}:${l.choices.join('|')}`;
        const had = sum.get(k) ?? { name: l.kitchenName ?? l.name, quantity: 0 };
        had.quantity += l.quantity;
        sum.set(k, had);
      }
    return { station: lane.station, toMake: [...sum.values()] };
  }

  /** The station a dish is sent to tonight: its own, or where its own sends while closed. */
  async stationFor(db: Db, ctx: Ctx, stationId: string | null) {
    if (!stationId) return null;
    let s = await db.station.findUnique({ where: { id: stationId } });
    for (let hops = 0; s?.closedTonightAt && s.redirectToId && hops < 4; hops++)
      s = await db.station.findUnique({ where: { id: s.redirectToId } });
    return s;
  }

  private async event(
    ctx: Ctx,
    stationId: string,
    what: string,
    byId: string | null,
    toId: string | null,
    tickets: number,
    words: string | null,
    day: string | null = null,
    db: Db = this.prisma,
  ) {
    await db.stationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        stationId,
        what,
        byId,
        toId,
        tickets,
        words,
        day,
        at: clock.now(),
      },
    });
  }

  /** Only somebody who may change stations acts on one (the guard names the key). */
  static mayNot(msg: string): never {
    throw new ForbiddenException({ code: 'MAY_NOT', message: msg });
  }
}

/**
 * T16B part 4: a line as the kitchen reads it. A hand-written dish shows its own words, never
 * "Open item"; its choices, note and kitchen name come with it.
 */
export function ticketLine(
  li: {
    id: string;
    menuItemId: string;
    quantity: number;
    notes: string | null;
    metadata: Prisma.JsonValue;
    allergy: string | null;
    allergyReadAt?: Date | null;
    upAt?: Date | null;
    readyAt?: Date | null;
    menuItem: {
      name: string;
      kitchenName?: string | null;
      usualMinutes?: number | null;
      metadata?: Prisma.JsonValue;
    };
    order?: { allergies?: string[] } | null;
  },
  voidedAt: Date | null = null,
) {
  const meta = (li.metadata as Record<string, unknown> | null) ?? {};
  const itemMeta = (li.menuItem.metadata as Record<string, unknown> | null) ?? {};
  const open = !!(meta.openItem || itemMeta.openItemCarrier);
  const chosen =
    (meta.selectedModifiers as { name?: string; optionName?: string }[] | undefined) ?? [];
  const words = open
    ? li.notes?.trim() || (meta.openItem as { name?: string } | undefined)?.name || null
    : null;
  return {
    lineId: li.id,
    menuItemId: li.menuItemId,
    name: open ? (words ?? 'Written by hand') : li.menuItem.name,
    kitchenName: open ? null : (li.menuItem.kitchenName ?? null),
    handWritten: open,
    quantity: li.quantity,
    choices: chosen.map((c) => c.optionName ?? c.name ?? '').filter(Boolean),
    note: open ? null : li.notes,
    allergy: li.allergy ?? null,
    tableAllergies: li.order?.allergies ?? [],
    allergyRead: !!li.allergyReadAt,
    usualMinutes: li.menuItem.usualMinutes ?? null,
    upAt: li.upAt ?? null,
    readyAt: li.readyAt ?? null,
    voided: !!voidedAt,
  };
}
