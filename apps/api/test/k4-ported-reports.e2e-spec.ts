// K4 part 4: the five reports ported from the old reports module into the report book. Each test
// puts known rows in a fresh branch, reads the report for today, and adds its rows up again to
// the totals it prints; rows of another branch never count. Fictional cast only.
import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let other: Venue;
let manager: P;
let waiter: P;
let otherManager: P;
const http = () => w.http();
const D = (x: string | number) => new Prisma.Decimal(x);
const add = (xs: (string | null)[]) => xs.reduce((s, x) => s.add(D(x ?? 0)), D(0)).toFixed(2);

let n = 0;
const tag = () => `K4R-${w.run}-${++n}`;

async function eventIn(B: string, by: string, capacity: number, sold: number, checkedIn: number) {
  return w.prisma.event.create({
    data: {
      orgId: w.orgId,
      branchId: B,
      eventNumber: tag(),
      title: `K4 Jazz night ${n}`,
      startsAt: new Date(),
      status: 'PUBLISHED',
      capacity,
      soldCount: sold,
      checkedInCount: checkedIn,
      createdById: by,
    },
  });
}

async function ticketClass(B: string, eventId: string) {
  return w.prisma.eventTicketClass.create({
    data: {
      orgId: w.orgId,
      branchId: B,
      eventId,
      name: 'General',
      price: D('25000.00'),
      capacity: 100,
    },
  });
}

async function booking(
  B: string,
  eventId: string,
  ticketClassId: string,
  by: string,
  quantity: number,
  subtotal: string,
  deposit: string | null,
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'CHECKED_IN',
) {
  return w.prisma.eventBooking.create({
    data: {
      orgId: w.orgId,
      branchId: B,
      eventId,
      ticketClassId,
      bookingNumber: tag(),
      customerName: 'Guest K4',
      quantity,
      subtotal: D(subtotal),
      depositAmount: deposit === null ? null : D(deposit),
      status,
      bookedById: by,
    },
  });
}

async function reservation(B: string, by: string, partySize: number, status: string) {
  const at = new Date();
  return w.prisma.reservation.create({
    data: {
      orgId: w.orgId,
      branchId: B,
      reservationNumber: tag(),
      customerName: 'Guest K4',
      partySize,
      reservationAt: at,
      status: status as any,
      noShowAt: status === 'NO_SHOW' ? at : null,
      cancelledAt: status === 'CANCELLED' ? at : null,
      createdById: by,
    },
  });
}

async function deposit(
  B: string,
  reservationId: string,
  by: string,
  amount: string,
  status: string,
) {
  return w.prisma.reservationDeposit.create({
    data: {
      orgId: w.orgId,
      branchId: B,
      reservationId,
      amount: D(amount),
      status: status as any,
      method: 'CASH',
      recordedById: by,
    },
  });
}

const read = async (key: string, who: P, venue: Venue = v) =>
  http().get(`/api/report-book/${key}`).set(venue.as(who.token));

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'K4 ported');
  other = await freshVenue(w, 'K4 other');
  manager = await v.person('Manager', 'Mercy');
  waiter = await v.person('Waiter', 'Ali');
  otherManager = await other.person('Manager', 'Opio');

  // Another branch's rows, made first: none of them may show in v's reports.
  const oe = await eventIn(other.B, otherManager.userId, 500, 400, 300);
  const oc = await ticketClass(other.B, oe.id);
  const ob = await booking(
    other.B,
    oe.id,
    oc.id,
    otherManager.userId,
    9,
    '999999.00',
    '1000.00',
    'CONFIRMED',
  );
  await w.prisma.eventCheckIn.create({
    data: {
      orgId: w.orgId,
      branchId: other.B,
      eventId: oe.id,
      bookingId: ob.id,
      actorUserId: otherManager.userId,
      status: 'SUCCESS',
    },
  });
  const or = await reservation(other.B, otherManager.userId, 12, 'NO_SHOW');
  await deposit(other.B, or.id, otherManager.userId, '777777.00', 'FORFEITED');
});
afterAll(async () => w?.app.close());

describe('K4 part 4: five ported reports, each a sum of its own rows', () => {
  it('the five are in the book, outside the drawn list, each behind its own right', async () => {
    const list = await http().get('/api/report-book').set(v.as(manager.token));
    expect(list.status).toBe(200);
    const drawn = list.body.reports.map((r: any) => r.key);
    const undrawn = list.body.undrawn.map((r: any) => [r.key, r.number, r.right]);
    expect(drawn).toHaveLength(24);
    expect(undrawn).toEqual([
      ['event-summary', 25, 'pos:reports:event-summary:generate'],
      ['event-bookings', 26, 'pos:reports:events:generate'],
      ['event-check-ins', 27, 'pos:reports:events:generate'],
      ['reservation-deposits', 28, 'pos:reports:reservations:generate'],
      ['no-shows', 29, 'pos:reports:reservations:generate'],
    ]);
    for (const k of [
      'event-summary',
      'event-bookings',
      'event-check-ins',
      'reservation-deposits',
      'no-shows',
    ]) {
      const r = await read(k, waiter);
      expect([k, r.status, r.body.code]).toEqual([k, 403, 'NO_RIGHT']);
    }
  });

  it('25 event summary: events, capacity, sold and checked in are the sums of the event rows', async () => {
    await eventIn(v.B, manager.userId, 120, 80, 61);
    await eventIn(v.B, manager.userId, 40, 40, 0);
    const r = await read('event-summary', manager);
    expect(r.status).toBe(200);
    const rows = r.body.rows;
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(r.body.totals).toEqual({
      events: rows.length,
      capacity: rows.reduce((s: number, x: any) => s + x.capacity, 0),
      sold: rows.reduce((s: number, x: any) => s + x.sold, 0),
      checkedIn: rows.reduce((s: number, x: any) => s + x.checkedIn, 0),
      utilizationPercent: '75.00',
    });
    expect(r.body.totals).toMatchObject({ events: 2, capacity: 160, sold: 120, checkedIn: 61 });
  });

  it('26 event bookings: count, tickets, value and deposits are the sums of the booking rows, to the shilling', async () => {
    const e = await eventIn(v.B, manager.userId, 100, 0, 0);
    const c = await ticketClass(v.B, e.id);
    await booking(v.B, e.id, c.id, manager.userId, 2, '50000.00', '10000.00', 'CONFIRMED');
    await booking(v.B, e.id, c.id, manager.userId, 3, '75000.50', null, 'PENDING');
    await booking(v.B, e.id, c.id, manager.userId, 1, '25000.25', '5000.25', 'CANCELLED');
    const r = await read('event-bookings', manager);
    expect(r.status).toBe(200);
    const rows = r.body.rows;
    expect(rows).toHaveLength(3);
    expect(r.body.totals).toEqual({
      bookings: rows.length,
      quantity: rows.reduce((s: number, x: any) => s + x.quantity, 0),
      value: add(rows.map((x: any) => x.value)),
      deposit: add(rows.map((x: any) => x.deposit)),
    });
    expect(r.body.totals).toMatchObject({ quantity: 6, value: '150000.75', deposit: '15000.25' });
  });

  it('27 event check-ins: the count of each outcome adds up to the rows', async () => {
    const e = await eventIn(v.B, manager.userId, 50, 3, 1);
    const c = await ticketClass(v.B, e.id);
    const b = await booking(v.B, e.id, c.id, manager.userId, 1, '25000.00', null, 'CHECKED_IN');
    for (const status of ['SUCCESS', 'DUPLICATE', 'DENIED', 'DENIED'] as const) {
      await w.prisma.eventCheckIn.create({
        data: {
          orgId: w.orgId,
          branchId: v.B,
          eventId: e.id,
          bookingId: status === 'DENIED' ? null : b.id,
          actorUserId: manager.userId,
          status,
        },
      });
    }
    const r = await read('event-check-ins', manager);
    expect(r.status).toBe(200);
    const rows = r.body.rows;
    const count = (s: string) => rows.filter((x: any) => x.status === s).length;
    expect(r.body.totals).toEqual({
      checkIns: rows.length,
      SUCCESS: count('SUCCESS'),
      DENIED: count('DENIED'),
      DUPLICATE: count('DUPLICATE'),
    });
    expect(r.body.totals).toEqual({ checkIns: 4, SUCCESS: 1, DENIED: 2, DUPLICATE: 1 });
  });

  it('28 reservation deposits: the amount, and the amount by status, are the sums of the deposit rows', async () => {
    const a = await reservation(v.B, manager.userId, 4, 'CONFIRMED');
    const b = await reservation(v.B, manager.userId, 2, 'NO_SHOW');
    await deposit(v.B, a.id, manager.userId, '20000.00', 'RECEIVED');
    await deposit(v.B, a.id, manager.userId, '5000.50', 'RECEIVED');
    await deposit(v.B, b.id, manager.userId, '15000.25', 'FORFEITED');
    const r = await read('reservation-deposits', manager);
    expect(r.status).toBe(200);
    const rows = r.body.rows;
    expect(rows).toHaveLength(3);
    const byStatus = (s: string) =>
      add(rows.filter((x: any) => x.status === s).map((x: any) => x.amount));
    expect(r.body.totals).toEqual({
      deposits: rows.length,
      amount: add(rows.map((x: any) => x.amount)),
      FORFEITED: byStatus('FORFEITED'),
      RECEIVED: byStatus('RECEIVED'),
    });
    expect(r.body.totals).toMatchObject({
      amount: '40000.75',
      RECEIVED: '25000.50',
      FORFEITED: '15000.25',
    });
  });

  it('29 no-shows: no-shows, guests and deposits are the sums of the no-show rows; the two counts beside them are counts', async () => {
    // From the deposits test: one no-show of 2 with 15,000.25 forfeited, one confirmed of 4.
    const c = await reservation(v.B, manager.userId, 6, 'NO_SHOW');
    await deposit(v.B, c.id, manager.userId, '30000.00', 'FORFEITED');
    await reservation(v.B, manager.userId, 3, 'CANCELLED');
    const r = await read('no-shows', manager);
    expect(r.status).toBe(200);
    const rows = r.body.rows;
    expect(rows).toHaveLength(2);
    expect(r.body.totals).toEqual({
      noShows: rows.length,
      guests: rows.reduce((s: number, x: any) => s + x.partySize, 0),
      deposit: add(rows.map((x: any) => x.deposit)),
      cancelledInRange: 1,
      bookingsMadeInRange: 4,
      noShowRatePercent: '50.00',
    });
    expect(r.body.totals).toMatchObject({ guests: 8, deposit: '45000.25' });
  });

  it('a manager of the other branch sees only that branch: its one event, booking, check-in, deposit and no-show', async () => {
    const t = async (k: string) => (await read(k, otherManager, other)).body.totals;
    expect(await t('event-summary')).toEqual({
      events: 1,
      capacity: 500,
      sold: 400,
      checkedIn: 300,
      utilizationPercent: '80.00',
    });
    expect(await t('event-bookings')).toEqual({
      bookings: 1,
      quantity: 9,
      value: '999999.00',
      deposit: '1000.00',
    });
    expect(await t('event-check-ins')).toEqual({
      checkIns: 1,
      SUCCESS: 1,
      DENIED: 0,
      DUPLICATE: 0,
    });
    expect(await t('reservation-deposits')).toEqual({
      deposits: 1,
      amount: '777777.00',
      FORFEITED: '777777.00',
    });
    expect(await t('no-shows')).toMatchObject({ noShows: 1, guests: 12, deposit: '777777.00' });
  });

  it('each answers as CSV with its own columns', async () => {
    for (const k of [
      'event-summary',
      'event-bookings',
      'event-check-ins',
      'reservation-deposits',
      'no-shows',
    ]) {
      const j = await read(k, manager);
      const c = await http().get(`/api/report-book/${k}?format=csv`).set(v.as(manager.token));
      expect([k, c.status]).toEqual([k, 200]);
      expect(c.text.split('\n')[0]).toBe(j.body.columns.join(','));
    }
  });
});
