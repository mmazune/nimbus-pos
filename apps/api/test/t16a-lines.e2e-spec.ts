import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';

/**
 * T16A part 8 (from W1, V3-68): one of several on a line can be voided, moved or given back; a
 * bill opened again keeps its payments (S-10); a dish goes back once (S-11, the race is in
 * t16a-capture); a moved dish stays on the kitchen ticket with its new table.
 */
jest.setTimeout(240000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);

let w: T2World;
let v: Venue;
let waiter: P;
let cashier: P;
let manager: P;
let chef: P;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16A-LINES');
  waiter = await v.person('Waiter', 'Brenda');
  cashier = await v.person('Cashier', 'Okello');
  manager = await v.person('Manager', 'Achieng');
  chef = await v.person('Chef', 'Ssali');
  await openShifts(w, v, [waiter, cashier]);
});

afterAll(async () => {
  await w?.app.close();
});

async function billOn(label: string, lines: [string, number][]) {
  const t = await v.table(label);
  const o = await w.http().post('/api/pos/orders').set(v.as(waiter.token)).send({ serviceType: 'DINE_IN', tableId: t.id, guestCount: 2 });
  expect(o.status).toBe(201);
  const ids: string[] = [];
  for (const [menuItemId, quantity] of lines) {
    const a = await w.http().post(`/api/pos/orders/${o.body.id}/items`).set(v.as(waiter.token)).send({ menuItemId, quantity });
    expect(a.status).toBe(201);
    ids.push(a.body.id);
  }
  expect((await w.http().post(`/api/pos/orders/${o.body.id}/send`).set(v.as(waiter.token)).send({})).status).toBe(200);
  return { orderId: o.body.id as string, tableId: t.id, lineIds: ids, label };
}

it('voids one of three on a line: two stay sold, one is void, the frozen fields stay on both', async () => {
  const rolex = await v.item('Rolex', 6000);
  const b = await billOn('L1', [[rolex.id, 3]]);
  const r = await w
    .http()
    .post(`/api/pos/orders/${b.orderId}/items/${b.lineIds[0]}/void`)
    .set(v.as(manager.token))
    .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false, quantity: 1 });
  expect([200, 201]).toContain(r.status);
  const lines = await w.prisma.orderItem.findMany({ where: { orderId: b.orderId }, orderBy: { createdAt: 'asc' } });
  const live = lines.filter((l) => !l.voidedAt);
  const dead = lines.filter((l) => l.voidedAt);
  expect(live.map((l) => l.quantity)).toEqual([2]);
  expect(dead.map((l) => l.quantity)).toEqual([1]);
  expect(dead[0].sentById).toBe(live[0].sentById);
  expect(dead[0].madeSectionId).toBe(live[0].madeSectionId);
  const o = await w.prisma.order.findUniqueOrThrow({ where: { id: b.orderId } });
  expect(D(o.total).toFixed(0)).toBe('12000');
  expect(D(dead[0].payable).toFixed(0)).toBe('0');
});

it('moves one of three to another table: it stays on the kitchen ticket, with its new table', async () => {
  const pilau = await v.item('Pilau', 14000);
  const a = await billOn('L2A', [[pilau.id, 3]]);
  const b = await billOn('L2B', [[pilau.id, 1]]);
  const mv = await w
    .http()
    .post(`/api/pos/orders/${a.orderId}/move-items`)
    .set(v.as(manager.token))
    .send({ targetOrderId: b.orderId, items: [{ orderItemId: a.lineIds[0], quantity: 1 }], reason: 'They moved' });
  expect(mv.status).toBe(200);
  const moved = await w.prisma.orderItem.findFirstOrThrow({
    where: { orderId: b.orderId, menuItemId: pilau.id, id: { not: b.lineIds[0] } },
  });
  expect(moved.quantity).toBe(1);
  expect(moved.sentAt).not.toBeNull();
  const src = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: a.lineIds[0] } });
  expect(src.quantity).toBe(2);
  expect(moved.sentById).toBe(src.sentById);
  expect(moved.soldSectionId).toBe(src.soldSectionId);
  // The ticket made for table L2A now carries the moved dish too, shown with table L2B.
  const ticket = await w.prisma.kdsTicketItem.findFirstOrThrow({ where: { orderItemId: a.lineIds[0] } });
  const onTicket = await w.prisma.kdsTicketItem.findMany({ where: { ticketId: ticket.ticketId } });
  expect(onTicket.map((t) => t.orderItemId)).toEqual(expect.arrayContaining([a.lineIds[0], moved.id]));
  const q = await w.http().get('/api/kds/queue').set(v.as(chef.token)).query({ pageSize: 100 });
  expect(q.status).toBe(200);
  const t = q.body.data.find((x: any) => x.id === ticket.ticketId);
  expect(t).toBeDefined();
  const movedRow = t.items.find((i: any) => i.orderItemId === moved.id);
  const stayRow = t.items.find((i: any) => i.orderItemId === a.lineIds[0]);
  expect(movedRow.table.id).toBe(b.tableId);
  expect(movedRow.movedFromTicketOrder).toBe(true);
  expect(stayRow.table.id).toBe(a.tableId);
  // Both bills worked out again by the one bill function.
  const [oa, ob] = await Promise.all([
    w.prisma.order.findUniqueOrThrow({ where: { id: a.orderId } }),
    w.prisma.order.findUniqueOrThrow({ where: { id: b.orderId } }),
  ]);
  expect(D(oa.total).toFixed(0)).toBe('28000');
  expect(D(ob.total).toFixed(0)).toBe('28000');
});

it('gives back one of three after payment, and a bill opened again keeps its payments', async () => {
  const fish = await v.item('Fried fish', 22000);
  const b = await billOn('L3', [[fish.id, 3]]);
  const pay = await w
    .http()
    .post(`/api/pos/orders/${b.orderId}/close`)
    .set(v.as(cashier.token))
    .send({ payments: [{ method: 'CASH', amount: '66000.00' }] });
  expect(pay.status).toBe(200);
  const back = await w
    .http()
    .post(`/api/pos/orders/${b.orderId}/lines/${b.lineIds[0]}/give-back`)
    .set(v.as(manager.token))
    .send({ quantity: 1, reason: 'Too salty' });
  expect(back.status).toBe(201);
  expect(D(back.body.amount).toFixed(0)).toBe('22000');
  const line = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: b.lineIds[0] } });
  expect(line.returnedQty).toBe(1);
  expect(line.quantity).toBe(3);
  // A fourth give-back of three is refused.
  const more = await w
    .http()
    .post(`/api/pos/orders/${b.orderId}/lines/${b.lineIds[0]}/give-back`)
    .set(v.as(manager.token))
    .send({ quantity: 3, reason: 'Too many' });
  expect(more.status).toBe(409);

  const paymentsBefore = await w.prisma.payment.findMany({ where: { orderId: b.orderId }, orderBy: { id: 'asc' } });
  const reopen = await w
    .http()
    .post(`/api/pos/orders/${b.orderId}/reopen`)
    .set(v.as(manager.token))
    .send({ reason: 'A dish was missed off the bill' });
  expect([200, 201]).toContain(reopen.status);
  const after = await w.prisma.order.findUniqueOrThrow({ where: { id: b.orderId }, include: { payments: { orderBy: { id: 'asc' } } } });
  expect(after.status).not.toBe('CLOSED');
  expect(after.reopenedById).toBe(manager.userId);
  expect(after.payments.map((p) => [p.id, D(p.amount).toFixed(0), p.status])).toEqual(
    paymentsBefore.map((p) => [p.id, D(p.amount).toFixed(0), p.status]),
  );
  // Opened again once only while it is open.
  const again = await w
    .http()
    .post(`/api/pos/orders/${b.orderId}/reopen`)
    .set(v.as(manager.token))
    .send({ reason: 'Twice' });
  expect(again.status).toBe(409);
});
