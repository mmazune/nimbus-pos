// Real case: no number clashes anywhere.
// On one fresh branch, 50 of each numbered thing are made at the same instant: ledger entries,
// invoices, vendor bills, shifts, requests for approval, store requests, purchase orders,
// deliveries, stock counts and reservations. Every answer is 201, no number repeats, and the
// numbers run without a gap. Fictional cast and suppliers only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, orderWith, P, Venue } from './support/t13-helpers';
import { companyIdOf } from '../src/common/money/bill-store';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let keeper: P;
let accountant: P;
let mainStoreId: string;
let pointStoreId: string;
let flour: string;
const http = () => w.http();
const N = 50;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'Numbers');
  manager = await v.person('Manager', 'Mercy');
  keeper = await v.person('Stock Manager', 'Owen');
  // L1 part 7: the books are written by the accountant.
  accountant = await v.person('Accountant', 'Irene');
  const f = await http()
    .post('/api/inventory/items')
    .set(v.as(manager.token))
    .send({ name: `Flour ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
  flour = f.body.id;
  await http()
    .patch(`/api/stock/items/${flour}`)
    .set(v.as(manager.token))
    .send({ stockKind: 'WEIGHT' });
  const stores = await http().get('/api/stores').set(v.as(manager.token));
  mainStoreId =
    stores.body.stores.find((s: any) => s.kind === 'MAIN')?.id ??
    (
      await http()
        .post('/api/stores')
        .set(v.as(manager.token))
        .send({ name: `Main ${w.run}`, kind: 'MAIN' })
    ).body.id;
  pointStoreId = (
    await http()
      .post('/api/stores')
      .set(v.as(manager.token))
      .send({ name: `Kitchen ${w.run}`, kind: 'POINT', feedsFromStoreId: mainStoreId })
  ).body.id;
});
afterAll(async () => w?.app.close());

/** 50 at once; every answer 201; the numbers distinct and consecutive. */
async function fifty(
  what: string,
  make: (i: number) => Promise<{ status: number; body: any }>,
  numberOf: (r: { body: any }) => Promise<string> | string,
) {
  const res = await Promise.all(Array.from({ length: N }, (_, i) => make(i)));
  const bad = res.filter((r) => r.status !== 201).map((r) => [r.status, r.body?.message ?? r.body]);
  expect({ what, bad }).toEqual({ what, bad: [] });
  const nums = await Promise.all(res.map((r) => numberOf(r)));
  expect({ what, distinct: new Set(nums).size }).toEqual({ what, distinct: N });
  const ints = nums.map((n) => Number(String(n).replace(/^.*-/, ''))).sort((a, b) => a - b);
  expect({ what, span: ints[N - 1] - ints[0] }).toEqual({ what, span: N - 1 });
  return nums;
}

describe('No number clashes anywhere', () => {
  it('50 ledger entries at once', async () => {
    // L1: a hand entry touches only accounts open to hands (G-4); P-90's own example pair.
    const cash = await w.prisma.account.findFirstOrThrow({
      where: { orgId: w.orgId, legalEntityId: companyIdOf(w.orgId), code: '6830' },
    });
    const revenue = await w.prisma.account.findFirstOrThrow({
      where: { orgId: w.orgId, legalEntityId: companyIdOf(w.orgId), code: '6820' },
    });
    await fifty(
      'journals',
      () =>
        http()
          .post('/api/accounting/journals')
          .set(v.as(accountant.token))
          .send({
            journalDate: '2026-12-01',
            reference: `T13 ${w.run}`,
            lines: [
              { accountId: cash.id, direction: 'DEBIT', amount: '1000' },
              { accountId: revenue.id, direction: 'CREDIT', amount: '1000' },
            ],
          }),
      (r) => r.body.journalNumber,
    );
  });

  it('50 invoices, then 50 vendor bills, each 50 at once', async () => {
    const cust = await http()
      .post('/api/accounting/ar/accounts')
      .set(v.as(manager.token))
      .send({
        name: `T13 Fictional Customer ${w.run}`,
        code: `T13C-${w.run}`,
        type: 'CORPORATE',
        currencyCode: 'UGX',
      });
    const sup = await http()
      .post('/api/accounting/ap/suppliers')
      .set(v.as(manager.token))
      .send({
        name: `T13 Fictional Supplier ${w.run}`,
        code: `T13S-${w.run}`,
        currencyCode: 'UGX',
      });
    for (const run of [
      () =>
        fifty(
          'invoices',
          () =>
            http()
              .post('/api/accounting/ar/invoices')
              .set(v.as(manager.token))
              .send({
                customerAccountId: cust.body.id,
                invoiceDate: '2026-12-01',
                dueDate: '2026-12-31',
                lines: [{ description: 'Function room', quantity: 1, unitPrice: '300000' }],
              }),
          (r) => r.body.invoiceNumber,
        ),
      () =>
        fifty(
          'vendor bills',
          () =>
            http()
              .post('/api/accounting/ap/bills')
              .set(v.as(manager.token))
              .send({
                supplierId: sup.body.id,
                sourceType: 'MANUAL_SERVICE',
                billDate: '2026-12-01',
                issueDate: '2026-12-01',
                dueDate: '2026-12-31',
                lines: [{ description: 'Gas refill', quantity: 1, unitPrice: '250000' }],
              }),
          (r) => r.body.billNumber,
        ),
    ])
      await run();
  });

  it('50 shifts opened at once by 50 people', async () => {
    const people: P[] = [];
    for (let i = 0; i < N; i++) people.push(await v.person('Waiter', `W${i}`));
    await fifty(
      'shifts',
      (i) => http().post('/api/shifts/open').set(v.as(people[i].token)).send({}),
      (r) => r.body.shiftNumber,
    );
  });

  it('50 requests for approval at once (50 waiters ask to void a line each)', async () => {
    const waiters: P[] = [];
    for (let i = 0; i < N; i++) {
      const p = await v.person('Waiter', `A${i}`);
      await http().post('/api/shifts/open').set(v.as(p.token)).send({});
      waiters.push(p);
    }
    const dish = (await v.item('T13 chips', 5000)).id;
    const orders: { orderId: string; lineIds: string[] }[] = [];
    for (let i = 0; i < N; i++) {
      orders.push(await orderWith(w, v, waiters[i], (await v.table(`R${i}`)).id, [[dish, 1]]));
    }
    await fifty(
      'requests',
      (i) =>
        http()
          .post(`/api/pos/orders/${orders[i].orderId}/items/${orders[i].lineIds[0]}/void-request`)
          .set(v.as(waiters[i].token))
          .send({ reason: 'WRONG_ITEM', wasMade: false }),
      async (r) =>
        (await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id: r.body.id } })).number!,
    );
  });

  // Each kind's 50 at once; the kinds one after another (macOS accepts 128 waiting connections,
  // so 200 sockets opened at the same instant are reset by the machine, not the API).
  it('50 store requests, 50 purchase orders, 50 deliveries and 50 counts, each 50 at once', async () => {
    // One item is on at most one open count per store, so each of the 50 counts
    // counts its own item; what is under test here is still the 50 numbers at once.
    const countItems: string[] = [];
    for (let i = 0; i < N; i++) {
      const c = await http()
        .post('/api/inventory/items')
        .set(v.as(manager.token))
        .send({ name: `Count item ${i} ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
      countItems.push(c.body.id);
    }
    for (const run of [
      () =>
        fifty(
          'store requests',
          () =>
            http()
              .post('/api/store-requests')
              .set(v.as(manager.token))
              .send({
                toStoreId: pointStoreId,
                lines: [{ inventoryItemId: flour, amount: '1', unit: 'kg' }],
              }),
          (r) => r.body.number,
        ),
      () =>
        fifty(
          'purchase orders',
          () =>
            http()
              .post('/api/purchase-orders')
              .set(v.as(manager.token))
              .send({
                supplierName: 'Fictional Millers',
                lines: [
                  { inventoryItemId: flour, amount: '25', unit: 'kg', expectedUnitCost: '3' },
                ],
              }),
          (r) => r.body.number,
        ),
      () =>
        fifty(
          'deliveries',
          () =>
            http()
              .post('/api/deliveries')
              .set(v.as(manager.token))
              .send({
                supplierName: 'Fictional Millers',
                storeId: mainStoreId,
                lines: [{ inventoryItemId: flour, amount: '1', unit: 'kg', unitCost: '3' }],
              }),
          (r) => r.body.number,
        ),
      () =>
        fifty(
          'counts',
          (i) =>
            http()
              .post('/api/stock-counts')
              .set(v.as(keeper.token))
              .send({
                storeId: i % 2 ? mainStoreId : pointStoreId,
                kind: 'SPOT',
                inventoryItemIds: [countItems[i]],
              }),
          (r) => r.body.number,
        ),
    ])
      await run();
  });

  it('50 reservations at once', async () => {
    const at = new Date(Date.now() + 2 * 24 * 3600_000).toISOString();
    await fifty(
      'reservations',
      (i) =>
        http()
          .post('/api/reservations')
          .set(v.as(manager.token))
          .send({
            customerName: `Fictional Guest ${i}`,
            partySize: 2,
            reservationAt: at,
            source: 'PHONE',
          }),
      (r) => r.body.reservationNumber,
    );
  });
});
