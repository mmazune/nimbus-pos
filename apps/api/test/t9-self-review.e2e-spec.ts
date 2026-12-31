// T9 self-review probes: what the phase-0 probes never asked of its own phases 2–5, found
// before handing over (each states the correct behaviour). Fictional cast only.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import {
  bootWorld,
  T2World,
  makeItem,
  makeTable,
  ensureShift,
  openOrder,
} from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

jest.setTimeout(240000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let waiter: Staff;
let waiter2: Staff;
let cashier: Staff;
let chef: Staff;
const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Abel');
  waiter = await makeEmployee(w, 'Waiter', 'Bella');
  waiter2 = await makeEmployee(w, 'Waiter', 'Cyrus');
  cashier = await makeEmployee(w, 'Cashier', 'Dora');
  chef = await makeEmployee(w, 'Chef', 'Enoch');
  for (const s of [waiter, waiter2, cashier]) await ensureShift(w, s.token);
});
afterAll(async () => {
  await http()
    .patch('/api/settings')
    .set(w.as(manager.token))
    .send({ stockAvailabilityMode: 'WARN' });
  await w?.app.close();
});

describe('Money and rights (phase 5)', () => {
  it('a waiter cannot settle or change a payment; pending confirmed twice at once settles once', async () => {
    const item = await makeItem(w, 'SR Pilau', 10000, 'KITCHEN');
    const o = await openOrder(w, waiter.token, (await makeTable(w, 'SR1')).id);
    await http()
      .post(`/api/pos/orders/${o}/items`)
      .set(w.as(waiter.token))
      .send({ menuItemId: item.id, quantity: 1 });
    await http().post(`/api/pos/orders/${o}/send`).set(w.as(waiter.token)).send({});
    const p = await http()
      .post(`/api/pos/orders/${o}/payments/pending`)
      .set(w.as(cashier.token))
      .send({ amount: '10000' });
    expect(p.status).toBe(201);
    const byWaiter = await http()
      .post(`/api/payments/${p.body.id}/change-method`)
      .set(w.as(waiter.token))
      .send({ method: 'CASH', reason: 'paid cash' });
    expect(byWaiter.status).toBe(403);
    const confirm = () =>
      http()
        .post(`/api/payments/${p.body.id}/confirm-pending`)
        .set(w.as(cashier.token))
        .send({ reference: `MP-SR-${w.run}` }); // One reference confirms one payment
    const res = await Promise.all([confirm(), confirm()]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await w.prisma.payment.count({ where: { orderId: o, status: 'COMPLETED' } })).toBe(1);
  });

  it("a waiter adds no open item to another waiter's order", async () => {
    const o = await openOrder(w, waiter2.token, (await makeTable(w, 'SR2')).id);
    const r = await http()
      .post(`/api/pos/orders/${o}/open-item`)
      .set(w.as(waiter.token))
      .send({ name: 'Cake cutting', price: '5000' });
    expect(r.status).toBe(403);
  });
});

describe('Cost stays with those who read cost (phase 4)', () => {
  it('the chef reads stock on hand without values; the manager with them', async () => {
    const chefView = await http().get('/api/report-book/stock-on-hand').set(w.as(chef.token));
    expect(chefView.status).toBe(200);
    expect(chefView.body.columns).not.toContain('value');
    expect(JSON.stringify(chefView.body.rows)).not.toContain('"value"');
    const mgr = await http().get('/api/report-book/stock-on-hand').set(w.as(manager.token));
    expect(mgr.body.columns).toContain('value');
  });
});

describe('Sold out from stock reaches the menu workspace (phase 2)', () => {
  it('in BLOCK mode an item with no stock reads SOLD_OUT, source STOCK, in /api/menu/workspace', async () => {
    const c = await http()
      .post('/api/inventory/items')
      .set(w.as(manager.token))
      .send({ name: `SR gin ${w.run}`, unit: 'ml', theoreticalUnitCost: '1' });
    await http()
      .patch(`/api/stock/items/${c.body.id}`)
      .set(w.as(manager.token))
      .send({ stockKind: 'VOLUME' });
    const drink = await makeItem(w, 'SR Gin tonic', 12000, 'BAR');
    await http()
      .post(`/api/inventory/recipes/${drink.id}`)
      .set(w.as(manager.token))
      .send({ ingredients: [{ inventoryItemId: c.body.id, qtyPerUnit: '50', unit: 'ml' }] });
    await http()
      .patch(`/api/menu/items/${drink.id}/sold-as`)
      .set(w.as(manager.token))
      .send({ soldAs: 'RECIPE' });
    await http()
      .patch('/api/settings')
      .set(w.as(manager.token))
      .send({ stockAvailabilityMode: 'BLOCK' });
    const ws = await http().get('/api/menu/workspace').set(w.as(waiter.token));
    expect(ws.status).toBe(200);
    const it = JSON.stringify(ws.body).includes(drink.id)
      ? (ws.body.items ?? []).find((x: any) => x.id === drink.id)
      : null;
    expect(it?.availability).toMatchObject({ state: 'SOLD_OUT', source: 'STOCK' });
    await http()
      .patch('/api/settings')
      .set(w.as(manager.token))
      .send({ stockAvailabilityMode: 'WARN' });
  });
});

describe('Alerts are read by their audience only (phase 2)', () => {
  it('a waiter cannot mark (or read) a till-difference alert', async () => {
    const till = await http()
      .post('/api/tills/open')
      .set(w.as(cashier.token))
      .send({ tillCode: `SR-${w.run}`, openingFloat: 50000 });
    await http()
      .post(`/api/tills/${till.body.id}/reconcile`)
      .set(w.as(cashier.token))
      .send({ countedCash: 10000, varianceReason: 'short' });
    const a = await w.prisma.staffAlert.findFirstOrThrow({
      where: { kind: 'TILL_DIFFERENCE', state: 'OPEN', branchId: w.branchId },
      orderBy: { raisedAt: 'desc' },
    });
    expect((await http().post(`/api/alerts/${a.id}/seen`).set(w.as(waiter.token))).status).toBe(
      404,
    );
  });
});

describe('Invitations (R23 follow-up)', () => {
  it('a person invited twice before ever signing in sets their password with the second token', async () => {
    const email = `t9.reinvite.${w.run}@example.test`;
    const inv = () =>
      http()
        .post('/api/onboarding/invitations')
        .set(w.as(w.tokens.owner)) // T17 part 3: only someone who covers an Accountant invites one
        .send({ invitations: [{ email, roleName: 'Accountant' }] });
    expect((await inv()).status).toBeLessThan(300);
    const second = await inv();
    // T15 2b(c): no token in the answer: the second invitation is accepted on the venue till,
    // opened by the Owner (an Accountant holds a right the Manager does not)
    const chosen = `Own-${randomBytes(6).toString('hex')}-9a`;
    const acc = await http()
      .post(`/api/onboarding/invitations/${second.body.invitations[0].invitationId}/accept-on-till`)
      .set(w.as(w.tokens.owner))
      .send({ newPassword: chosen });
    expect(acc.status).toBeLessThan(300);
    expect((await http().post('/api/auth/login').send({ email, password: chosen })).status).toBe(
      201,
    );
  });
});

describe('Day close (phase 4)', () => {
  it('two closes of the same quiet day at once: one 200, one 409, one row', async () => {
    const B = (
      await w.prisma.branch.create({
        data: { organizationId: w.orgId, name: `SR Quiet ${w.run}` } as any,
      })
    ).id;
    const role = await w.prisma.role.findFirstOrThrow({ where: { name: 'Manager', orgId: null } });
    const pw = `SR-${randomBytes(10).toString('hex')}#1a`;
    const u = await w.prisma.user.create({
      data: {
        email: `t9.sr.mgr.${w.run}@example.test`,
        passwordHash: await bcrypt.hash(pw, 4),
        firstName: 'Faith',
        lastName: 'SR',
      },
    });
    await w.prisma.userRole.create({ data: { userId: u.id, roleId: role.id } });
    await w.prisma.membership.create({
      data: {
        userId: u.id,
        organizationId: w.orgId,
        branchId: B,
        roleId: role.id,
        isDefaultBranch: true,
      },
    });
    const token = (await http().post('/api/auth/login').send({ email: u.email, password: pw })).body
      .accessToken;
    const h = { Authorization: `Bearer ${token}`, 'X-Branch-Id': B };
    const res = await Promise.all([
      http().post('/api/day-close').set(h).send({}),
      http().post('/api/day-close').set(h).send({}),
    ]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await w.prisma.businessDay.count({ where: { branchId: B } })).toBe(1);
  });
});

describe('A send with shared tracked ingredients stays well inside the transaction limit', () => {
  it('8 lines over 4 dishes sharing 3 stock items: sent, stock written, under 2.5 s (Prisma limit 5 s)', async () => {
    const stock: string[] = [];
    for (const n of ['flour', 'oil', 'salt']) {
      const c = await http()
        .post('/api/inventory/items')
        .set(w.as(manager.token))
        .send({ name: `SR ${n} ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
      await http()
        .patch(`/api/stock/items/${c.body.id}`)
        .set(w.as(manager.token))
        .send({ stockKind: 'WEIGHT' });
      await http()
        .post('/api/stock/opening')
        .set(w.as(manager.token))
        .send({ inventoryItemId: c.body.id, amount: '50', unit: 'kg' });
      stock.push(c.body.id);
    }
    const dishes: string[] = [];
    for (let i = 0; i < 4; i++) {
      const d = await makeItem(w, `SR Bread ${i}`, 5000, 'KITCHEN');
      await http()
        .post(`/api/inventory/recipes/${d.id}`)
        .set(w.as(manager.token))
        .send({
          ingredients: stock.map((id) => ({ inventoryItemId: id, qtyPerUnit: '20', unit: 'g' })),
        });
      await http()
        .patch(`/api/menu/items/${d.id}/sold-as`)
        .set(w.as(manager.token))
        .send({ soldAs: 'RECIPE' });
      dishes.push(d.id);
    }
    const o = await openOrder(w, waiter.token, (await makeTable(w, 'SR-T')).id);
    for (const d of [...dishes, ...dishes]) {
      await http()
        .post(`/api/pos/orders/${o}/items`)
        .set(w.as(waiter.token))
        .send({ menuItemId: d, quantity: 1 });
    }
    const t0 = Date.now();
    const r = await http().post(`/api/pos/orders/${o}/send`).set(w.as(waiter.token)).send({});
    const ms = Date.now() - t0;
    console.log(`T9 timing: send of 8 tracked lines took ${ms} ms`);
    expect(r.status).toBeLessThan(300);
    const lineIds = (
      await w.prisma.orderItem.findMany({ where: { orderId: o }, select: { id: true } })
    ).map((l) => l.id);
    expect(
      await w.prisma.stockMovement.count({ where: { type: 'SALE', orderItemId: { in: lineIds } } }),
    ).toBe(24);
    expect(ms).toBeLessThan(2500);
  });
});
