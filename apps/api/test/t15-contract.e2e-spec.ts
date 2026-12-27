// T15 — no answer lost a field (T15 phase 4), except where a finding required it.
// The key paths of the answers T15 changed were recorded on the code of d21d847f (the merge of
// rebuild/main, before any T15 change), in a separate export of that commit, into
// test/fixtures/t13-answer-shapes.json (T15_RECORD=1 writes it). This test asks the same
// questions today and fails if a recorded key path is missing, unless it is in REQUIRED_GONE
// with the finding that required it. New keys are fine. Every question must be answered 2xx in
// both modes, so an error body is never recorded or compared. Fictional cast only.
import * as fs from 'fs';
import * as path from 'path';
import type { Response } from 'supertest';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith } from './support/t13-helpers';

jest.setTimeout(240000);

const FIXTURE = path.join(__dirname, 'fixtures', 't13-answer-shapes.json');
const RECORD = process.env.T15_RECORD === '1';

/** Removed on purpose: answer → key path → the finding that required it. */
const REQUIRED_GONE: Record<string, Record<string, string>> = {
  'POST /api/onboarding/invitations': {
    'invitations[].invitationToken': 'T15 2b(c): no answer carries an invitation token',
  },
  'POST /api/onboarding/invitations/:id/resend': {
    invitationToken: 'T15 2b(c): no answer carries an invitation token',
  },
  'POST /api/hr/frontline-staff/onboard': {
    'passwordLogin.passwordSetup.setupToken': 'T15 2b(c): no answer carries a reset token',
  },
};

function keyPaths(v: unknown, prefix = ''): string[] {
  const out = new Set<string>();
  const walk = (x: unknown, p: string) => {
    if (Array.isArray(x)) {
      for (const el of x) walk(el, `${p}[]`);
    } else if (x && typeof x === 'object') {
      for (const [k, val] of Object.entries(x as Record<string, unknown>)) {
        const q = p ? `${p}.${k}` : k;
        out.add(q);
        walk(val, q);
      }
    }
  };
  walk(v, prefix);
  return [...out].sort();
}

let w: T2World;
const shapes: Record<string, string[]> = {};

/** Records an answer's shape; any answer that is not 2xx stops the test with its body. */
async function keep(name: string, pending: PromiseLike<Response>): Promise<Response> {
  const res = await pending;
  if (res.status >= 300)
    throw new Error(`${name} answered ${res.status}: ${JSON.stringify(res.body)}`);
  shapes[name] = keyPaths(res.body);
  return res;
}

beforeAll(async () => {
  w = await bootWorld();
});
afterAll(async () => w?.app.close());

it('the answers T15 changed keep every field they had before T15', async () => {
  const v = await freshVenue(w, 'T15 contract');
  const manager = await v.person('Manager', 'Shape');
  const waiter = await v.person('Waiter', 'Tendo');
  const cashier = await v.person('Cashier', 'Umar');
  await openShifts(w, v, [waiter, cashier]);
  const http = () => w.http();
  const as = v.as;

  const till = await keep(
    'POST /api/tills/open',
    http()
      .post('/api/tills/open')
      .set(as(cashier.token))
      .send({ tillCode: `T15C-${w.run}`, openingFloat: 50000 }),
  );
  const dish = await v.item('T15 Shape Dish', 20000);

  // a bill printed, its job taken and printed, paid in cash, part refunded
  const o = await orderWith(w, v, waiter, (await v.table('C1')).id, [[dish.id, 1]]);
  await keep(
    'POST /api/pos/orders/:id/bill/print',
    http().post(`/api/pos/orders/${o.orderId}/bill/print`).set(as(waiter.token)).send({}),
  );
  const next = await keep(
    'POST /api/print-jobs/next',
    http().post('/api/print-jobs/next?station=BILL').set(as(cashier.token)),
  );
  expect(next.body.job?.id).toBeTruthy();
  await keep(
    'POST /api/print-jobs/:id/printed',
    http().post(`/api/print-jobs/${next.body.job.id}/printed`).set(as(cashier.token)),
  );
  await keep(
    'POST /api/pos/orders/:id/close',
    http()
      .post(`/api/pos/orders/${o.orderId}/close`)
      .set(as(cashier.token))
      .send({ payments: [{ method: 'CASH', amount: '20000' }] }),
  );
  const pay = await w.prisma.payment.findFirstOrThrow({ where: { orderId: o.orderId } });
  await keep(
    'POST /api/pos/orders/:id/refunds',
    http()
      .post(`/api/pos/orders/${o.orderId}/refunds`)
      .set(as(manager.token))
      .send({ paymentId: pay.id, amount: 5000, reason: 'T15 contract' }),
  );
  await keep(
    'GET /api/tills/:id/summary',
    http().get(`/api/tills/${till.body.id}/summary`).set(as(cashier.token)),
  );
  for (const k of ['day', 'payments-by-method', 'sales-by-waiter', 'waste']) {
    await keep(
      `GET /api/report-book/${k}`,
      http().get(`/api/report-book/${k}`).set(as(manager.token)),
    );
  }

  // stock: a count opened, a purchase order and its delivery
  const inv = await keep(
    'POST /api/inventory/items',
    http()
      .post('/api/inventory/items')
      .set(as(manager.token))
      .send({ name: `T15 shape flour ${w.run}`, unit: 'g', theoreticalUnitCost: '1' }),
  );
  const stores = await keep('GET /api/stores', http().get('/api/stores').set(as(manager.token)));
  const main = stores.body.stores.find((s: any) => s.kind === 'MAIN');
  expect(main?.id).toBeTruthy();
  await keep(
    'POST /api/stock-counts',
    http()
      .post('/api/stock-counts')
      .set(as(manager.token))
      .send({ storeId: main.id, kind: 'SPOT', inventoryItemIds: [inv.body.id] }),
  );
  const po = await keep(
    'POST /api/purchase-orders',
    http()
      .post('/api/purchase-orders')
      .set(as(manager.token))
      .send({
        supplierName: 'Fictional Mill',
        lines: [{ inventoryItemId: inv.body.id, amount: '1000', unit: 'g', expectedUnitCost: '4' }],
      }),
  );
  await keep(
    'POST /api/deliveries',
    http()
      .post('/api/deliveries')
      .set(as(manager.token))
      .send({
        purchaseOrderId: po.body.id,
        lines: [{ inventoryItemId: inv.body.id, amount: '1000', unit: 'g', unitCost: '4' }],
      }),
  );

  // people: an invitation and its resend, a frontline person with a password, a reset asked
  const invite = await keep(
    'POST /api/onboarding/invitations',
    http()
      .post('/api/onboarding/invitations')
      .set(as(manager.token))
      .send({
        invitations: [{ email: `t15.shape.${w.run}@example.test`, roleName: 'Accountant' }],
      }),
  );
  await keep(
    'POST /api/onboarding/invitations/:id/resend',
    http()
      .post(`/api/onboarding/invitations/${invite.body.invitations[0].invitationId}/resend`)
      .set(as(manager.token)),
  );
  const n = String(100 + (Date.now() % 800)).padStart(3, '0');
  await keep(
    'POST /api/hr/frontline-staff/onboard',
    http()
      .post('/api/hr/frontline-staff/onboard')
      .set(as(manager.token))
      .send({
        email: `t15.front.${w.run}@example.test`,
        firstName: 'Shape',
        lastName: 'Front',
        phone: `+256 700 000 ${n}`,
        roleName: 'Cashier',
        enablePasswordLogin: true,
        employee: { hireDate: '2026-12-26', employmentType: 'PERMANENT' },
      }),
  );
  await keep(
    'POST /api/auth/forgot-password',
    http()
      .post('/api/auth/forgot-password')
      .send({ email: `t15.front.${w.run}@example.test` }),
  );
  await keep('GET /api/health', http().get('/api/health'));

  if (RECORD) {
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, JSON.stringify(shapes, null, 2) + '\n');
    return;
  }
  const before: Record<string, string[]> = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  const lost: string[] = [];
  for (const [name, keys] of Object.entries(before)) {
    const now = new Set(shapes[name] ?? []);
    for (const k of keys) if (!now.has(k) && !REQUIRED_GONE[name]?.[k]) lost.push(`${name}: ${k}`);
  }
  expect(lost).toEqual([]);
  // control: the fixture holds every question asked, and some key paths for each
  expect(Object.keys(before).sort()).toEqual(Object.keys(shapes).sort());
  for (const k of Object.keys(before)) expect(before[k].length).toBeGreaterThan(0);
});
