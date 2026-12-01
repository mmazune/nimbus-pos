// T13 — follow-up probes from the final review: event seats and tickets under a race (RT9 F22);
// a "We have it" vouch and a stock-mode change reach the changed-since poll (phase 1); a void
// asked as "not made" gives its stock back once approved; a cashier asks too. Fictional cast.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let supervisor: P;
let waiter: P;
let cashier: P;
let chef: P;
const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'Followups');
  manager = await v.person('Manager', 'Mercy');
  supervisor = await v.person('Supervisor', 'Grace');
  waiter = await v.person('Waiter', 'Ali');
  cashier = await v.person('Cashier', 'Kato');
  chef = await v.person('Chef', 'Nora');
  await openShifts(w, v, [waiter, cashier]);
});
afterAll(async () => w?.app.close());

async function trackedDish(name: string, onHand: string, per: string) {
  const c = await http()
    .post('/api/inventory/items')
    .set(v.as(manager.token))
    .send({ name: `${name} stock ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
  await http()
    .patch(`/api/stock/items/${c.body.id}`)
    .set(v.as(manager.token))
    .send({ stockKind: 'WEIGHT' });
  if (Number(onHand) > 0)
    await http()
      .post('/api/stock/opening')
      .set(v.as(manager.token))
      .send({ inventoryItemId: c.body.id, amount: onHand, unit: 'g' });
  const d = (await v.item(name, 10000)).id;
  await http()
    .post(`/api/inventory/recipes/${d}`)
    .set(v.as(manager.token))
    .send({ ingredients: [{ inventoryItemId: c.body.id, qtyPerUnit: per, unit: 'g' }] });
  await http()
    .patch(`/api/menu/items/${d}/sold-as`)
    .set(v.as(manager.token))
    .send({ soldAs: 'RECIPE' });
  return { inv: c.body.id as string, dish: d };
}
const levelOf = async (inv: string) =>
  (await w.prisma.storeLevel.findMany({ where: { inventoryItemId: inv } })).reduce(
    (t, l) => t + l.onHand,
    0,
  );

describe('RT9 F22: event seats and tickets', () => {
  let eventId: string;
  let classId: string;
  beforeAll(async () => {
    const e = await http()
      .post('/api/events')
      .set(v.as(manager.token))
      .send({
        title: `Fictional Jazz ${w.run}`,
        startsAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
        capacity: 3,
      });
    eventId = e.body.id;
    const tc = await http()
      .post(`/api/events/${eventId}/ticket-classes`)
      .set(v.as(manager.token))
      .send({ name: 'General', type: 'GENERAL', price: 25000, capacity: 3 });
    classId = tc.body.id;
    await http().patch(`/api/events/${eventId}/publish`).set(v.as(manager.token)).send({});
  });

  it('two bookings of 2 at once for 3 seats: one goes, never 4 sold', async () => {
    const book = (n: string) =>
      http()
        .post(`/api/events/${eventId}/bookings`)
        .set(v.as(manager.token))
        .send({
          ticketClassId: classId,
          customerName: `Fictional ${n}`,
          customerPhone: '+256700000123',
          quantity: 2,
        });
    const res = await Promise.all([book('A'), book('B')]);
    expect(res.map((r) => r.status).sort()).toEqual([201, 409]);
    const ev = await w.prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(ev.soldCount).toBe(2);
    expect(await w.prisma.eventBooking.count({ where: { eventId } })).toBe(1);
  });

  it('tickets issued twice at once for a booking of 2: two tickets', async () => {
    const b = await w.prisma.eventBooking.findFirstOrThrow({ where: { eventId } });
    const issue = () =>
      http().post(`/api/events/bookings/${b.id}/tickets/issue`).set(v.as(manager.token)).send({});
    const res = await Promise.all([issue(), issue()]);
    expect(res.filter((r) => r.status >= 500)).toEqual([]);
    expect(await w.prisma.eventTicket.count({ where: { bookingId: b.id } })).toBe(2);
  });
});

describe('Phase 1: the changed-since poll sees what moves no stock', () => {
  it('a "We have it" vouch and a stock-mode change each reach the poll', async () => {
    const { dish } = await trackedDish('T13 kebab', '50', '100'); // under one serving
    const c1 = (await http().get('/api/menu/availability').set(v.as(waiter.token))).body.cursor;
    expect(
      (await http().post(`/api/menu/items/${dish}/we-have-it`).set(v.as(chef.token))).status,
    ).toBe(200);
    const p1 = await http()
      .get(`/api/menu/availability?since=${encodeURIComponent(c1)}`)
      .set(v.as(waiter.token));
    const it1 = p1.body.items.find((x: any) => x.menuItemId === dish);
    expect(it1?.availability?.stock?.overriddenToday).toBe(true);
    const c2 = p1.body.cursor;
    await new Promise((r) => setTimeout(r, 20));
    expect(
      (
        await http()
          .put(`/api/menu/items/${dish}/stock-mode`)
          .set(v.as(manager.token))
          .send({ lowServings: 4 })
      ).status,
    ).toBe(200);
    const p2 = await http()
      .get(`/api/menu/availability?since=${encodeURIComponent(c2)}`)
      .set(v.as(waiter.token));
    expect(
      p2.body.items.find((x: any) => x.menuItemId === dish)?.availability?.stock?.lowServings,
    ).toBe(4);
  });
});

describe('Phase 1: requests, more ways', () => {
  it('a void asked "not made" and approved gives its stock back once', async () => {
    const { inv, dish } = await trackedDish('T13 skewer', '1000', '200');
    const o = await orderWith(w, v, waiter, (await v.table('NM')).id, [[dish, 2]]);
    expect(await levelOf(inv)).toBe(600);
    const ask = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void-request`)
      .set(v.as(waiter.token))
      .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false, quantity: 1 });
    expect(ask.status).toBe(201);
    const ok = await http()
      .post(`/api/approval-requests/${ask.body.id}/decide`)
      .set(v.as(supervisor.token))
      .send({ decision: 'APPROVE' });
    expect(ok.status).toBe(200);
    await new Promise((r) => setTimeout(r, 400));
    expect(await levelOf(inv)).toBe(800);
  });

  it('a cashier asks for a discount on a bill she settles; the supervisor answers', async () => {
    const dish = (await v.item('T13 platter', 20000)).id;
    const o = await orderWith(w, v, waiter, (await v.table('CA')).id, [[dish, 1]]);
    const view = await http().get(`/api/pos/orders/${o.orderId}`).set(v.as(cashier.token));
    expect(view.body.allowedActions).toContain('REQUEST_DISCOUNT');
    const ask = await http()
      .post(`/api/pos/orders/${o.orderId}/discount-request`)
      .set(v.as(cashier.token))
      .send({ type: 'FIXED', value: 2000, reason: 'cold food' });
    expect(ask.status).toBe(201);
    const ok = await http()
      .post(`/api/approval-requests/${ask.body.id}/decide`)
      .set(v.as(supervisor.token))
      .send({ decision: 'APPROVE' });
    expect(ok.status).toBe(200);
    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: o.orderId } });
    expect(String(order.total)).toBe('18000');
  });
});
