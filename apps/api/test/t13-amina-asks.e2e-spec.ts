// T13 phase 1 — real case "Amina asks, Grace answers".
// Friday, 21:05, table 4. Amina (waiter) sent two plates of wings; the guest says one was the
// wrong order, and it was already made. Amina may not void a sent line, so she asks, with the
// reason and "made". Grace (supervisor) answers with her PIN on Amina's terminal. Later Amina
// asks for 10% off for the same table; nobody answers in the venue's wait, so it climbs to the
// manager, Mercy, who answers from Approvals. Each answer is tapped twice at once and applies
// once. Fictional cast only; PINs are made here and never written down.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let amina: P;
let grace: P;
let mercy: P;
let kato: P;
let gracePin: string;
let wings: string;
let chicken: string;
let order: { orderId: string; lineIds: string[] };
const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'Amina');
  mercy = await v.person('Manager', 'Mercy');
  grace = await v.person('Supervisor', 'Grace');
  amina = await v.person('Waiter', 'Amina');
  kato = await v.person('Cashier', 'Kato');
  gracePin = await v.pinFor(grace, mercy);
  await openShifts(w, v, [amina, kato]);
  // Wings are made from tracked chicken: 3 pieces a plate, 30 pieces in the kitchen.
  const c = await http()
    .post('/api/inventory/items')
    .set(v.as(mercy.token))
    .send({ name: `Chicken wings ${w.run}`, unit: 'piece', theoreticalUnitCost: '1' });
  chicken = c.body.id;
  await http()
    .patch(`/api/stock/items/${chicken}`)
    .set(v.as(mercy.token))
    .send({ stockKind: 'COUNT' });
  await http()
    .put(`/api/stock/items/${chicken}/cost`)
    .set(v.as(mercy.token))
    .send({ unitCost: '1500' });
  await http()
    .post('/api/stock/opening')
    .set(v.as(mercy.token))
    .send({ inventoryItemId: chicken, amount: '30', unit: 'piece' });
  wings = (await v.item('Spicy wings', 18000)).id;
  await http()
    .post(`/api/inventory/recipes/${wings}`)
    .set(v.as(mercy.token))
    .send({ ingredients: [{ inventoryItemId: chicken, qtyPerUnit: '3', unit: 'piece' }] });
  await http()
    .patch(`/api/menu/items/${wings}/sold-as`)
    .set(v.as(mercy.token))
    .send({ soldAs: 'RECIPE' });
  order = await orderWith(w, v, amina, (await v.table('4')).id, [[wings, 2]]);
});
afterAll(async () => w?.app.close());

describe('Amina asks, Grace answers (T13 phase 1)', () => {
  let voidReq: string;
  let discountReq: string;

  it('Amina may ask for a void, not do it: allowedActions says REQUEST_VOID_LINE, not VOID_LINE', async () => {
    const o = await http().get(`/api/pos/orders/${order.orderId}`).set(v.as(amina.token));
    expect(o.body.allowedActions).toContain('REQUEST_VOID_LINE');
    expect(o.body.allowedActions).toContain('REQUEST_DISCOUNT');
    expect(o.body.allowedActions).not.toContain('VOID_LINE');
    const direct = await http()
      .post(`/api/pos/orders/${order.orderId}/items/${order.lineIds[0]}/void`)
      .set(v.as(amina.token))
      .send({ reason: 'WRONG_ITEM', wasMade: true, quantity: 1 });
    expect(direct.status).toBe(403);
    // Grace may act herself, so she is never offered the request.
    const g = await http().get(`/api/pos/orders/${order.orderId}`).set(v.as(grace.token));
    expect(g.body.allowedActions).toContain('VOID_LINE');
    expect(g.body.allowedActions).not.toContain('REQUEST_VOID_LINE');
  });

  it('Amina asks to void one plate as made — tapped three times (twice with one key): one request', async () => {
    const ask = (key?: string) => {
      const r = http()
        .post(`/api/pos/orders/${order.orderId}/items/${order.lineIds[0]}/void-request`)
        .set(v.as(amina.token));
      if (key) r.set('Idempotency-Key', key);
      return r.send({
        reason: 'WRONG_ITEM',
        note: 'guest ordered plain',
        wasMade: true,
        quantity: 1,
      });
    };
    const key = `amina-void-${w.run}`;
    const res = await Promise.all([ask(key), ask(key), ask()]);
    expect(res.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(new Set(res.map((r) => r.body.id)).size).toBe(1);
    voidReq = res[0].body.id;
    const r = res[0].body;
    expect(r).toMatchObject({
      kind: 'VOID_LINE',
      level: 'SUPERVISOR',
      status: 'PENDING',
      subjectType: 'OrderItem',
      subjectId: order.lineIds[0],
      payload: { quantity: 1, reason: 'WRONG_ITEM', wasMade: true, value: '18000.00' },
    });
    expect(
      await w.prisma.approvalRequest.count({ where: { branchId: v.B, kind: 'VOID_LINE' } }),
    ).toBe(1);
    // Grace sees it waiting, and the request is an alert told to the supervisors.
    const list = await http().get('/api/approval-requests').set(v.as(grace.token));
    expect(list.body.data.map((x: any) => x.id)).toContain(voidReq);
  });

  it("Grace answers with her PIN on Amina's terminal — tapped twice at once: one void, made, so no stock back", async () => {
    const before = await w.prisma.stockMovement.count({ where: { inventoryItemId: chicken } });
    const answer = () =>
      http()
        .post(`/api/approval-requests/${voidReq}/pin`)
        .set(v.as(amina.token))
        .send({ pin: gracePin, decision: 'APPROVE', note: 'seen at the table' });
    const res = await Promise.all([answer(), answer()]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    const lines = await w.prisma.orderItem.findMany({
      where: { orderId: order.orderId },
      orderBy: { createdAt: 'asc' },
    });
    const voided = lines.filter((l) => l.voidedAt);
    expect(voided).toHaveLength(1);
    expect(voided[0]).toMatchObject({ quantity: 1, wasMade: true, voidedById: grace.userId });
    expect(lines.find((l) => !l.voidedAt)!.quantity).toBe(1);
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: order.orderId } });
    expect(String(o.subtotal)).toBe('18000');
    // Made: nothing goes back to stock (it is waste), so no movement was added.
    await new Promise((r) => setTimeout(r, 300));
    expect(await w.prisma.stockMovement.count({ where: { inventoryItemId: chicken } })).toBe(
      before,
    );
    const req = await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id: voidReq } });
    expect(req).toMatchObject({
      status: 'APPROVED',
      decidedById: grace.userId,
      decidedVia: 'PIN_ON_DEVICE',
    });
    const audit = await w.prisma.auditLog.findFirstOrThrow({
      where: { action: 'ORDER_ITEM_VOIDED', entityId: voided[0].id },
    });
    expect(audit.actorUserId).toBe(grace.userId);
    expect(audit.metadata).toMatchObject({
      requestedById: amina.userId,
      approvalRequestId: voidReq,
    });
  });

  it('Amina asks for 10% off: a pending discount and a request; nothing comes off yet', async () => {
    const r = await http()
      .post(`/api/pos/orders/${order.orderId}/discount-request`)
      .set(v.as(amina.token))
      .send({ type: 'PERCENTAGE', value: 10, reason: 'regulars, long wait' });
    expect(r.status).toBe(201);
    discountReq = r.body.id;
    expect(r.body).toMatchObject({
      kind: 'DISCOUNT',
      status: 'PENDING',
      payload: { amount: '1800.00' },
    });
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: order.orderId } });
    expect(String(o.discount)).toBe('0');
  });

  it('nobody answers in the wait: it climbs to Mercy [emulation: the climb time moved into the past by SQL]', async () => {
    const before = await http().get('/api/approval-requests').set(v.as(mercy.token));
    expect(before.body.data.map((x: any) => x.id)).not.toContain(discountReq);
    await w.prisma.approvalRequest.update({
      where: { id: discountReq },
      data: { climbsAt: new Date(Date.now() - 1000) },
    });
    const after = await http().get('/api/approval-requests').set(v.as(mercy.token));
    const mine = after.body.data.find((x: any) => x.id === discountReq);
    expect(mine.askedOf).toEqual(['Supervisor', 'Manager']);
  });

  it('Mercy answers from Approvals — tapped twice at once: 10% comes off once', async () => {
    const decide = () =>
      http()
        .post(`/api/approval-requests/${discountReq}/decide`)
        .set(v.as(mercy.token))
        .send({ decision: 'APPROVE' });
    const res = await Promise.all([decide(), decide()]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: order.orderId } });
    expect([String(o.subtotal), String(o.discount), String(o.total)]).toEqual([
      '18000',
      '1800',
      '16200',
    ]);
    expect(
      await w.prisma.discount.count({ where: { orderId: order.orderId, status: 'APPROVED' } }),
    ).toBe(1);
    const req = await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id: discountReq } });
    expect(req).toMatchObject({
      status: 'APPROVED',
      decidedById: mercy.userId,
      decidedVia: 'APPROVALS',
    });
  });

  it('a request whose line was voided meanwhile is cancelled, never left waiting', async () => {
    const o = await orderWith(w, v, amina, (await v.table('5')).id, [[wings, 1]]);
    const ask = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void-request`)
      .set(v.as(amina.token))
      .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false });
    expect(ask.status).toBe(201);
    const direct = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void`)
      .set(v.as(grace.token))
      .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false });
    expect(direct.status).toBeLessThan(300);
    const late = await http()
      .post(`/api/approval-requests/${ask.body.id}/decide`)
      .set(v.as(grace.token))
      .send({ decision: 'APPROVE' });
    expect(late.status).toBe(409);
    expect(late.body.code).toBe('REQUEST_STALE');
    const req = await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id: ask.body.id } });
    expect(req.status).toBe('CANCELLED');
    expect(
      await w.prisma.staffAlert.count({
        where: { subjectType: 'ApprovalRequest', subjectId: ask.body.id, state: 'OPEN' },
      }),
    ).toBe(0);
  });

  it("Grace's Team: who is on shift now", async () => {
    const r = await http().get('/api/shifts/on-now').set(v.as(grace.token));
    expect(r.status).toBe(200);
    const names = r.body.data.map((s: any) => s.name);
    expect(names).toEqual(expect.arrayContaining(['Amina T.', 'Kato T.']));
    const a = r.body.data.find((s: any) => s.userId === amina.userId);
    expect(a.jobRoles).toContain('WAITER');
    expect(JSON.stringify(r.body)).not.toMatch(/phone|email|pin/i);
  });
});
