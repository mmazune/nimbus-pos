// T15 phase 1 — the four gaps T11 found, and the payslip ruling R29.
//   (a) Switching the whole venue's stock mode raises (and clears) the sold-out alerts it should.
//   (b) Happy-hour prices apply to servings too, each serving at its own happy price.
//   (c) The open-item route takes a seat number, and split by seat carries the open item.
//   (d) Reservations read and store days in the branch's own time zone (Africa/Kampala).
//   R29 A manager does not see payslip amounts; the owner and the payroll right do; as every role.
// A fresh fictional branch for each part; fictional cast only; passwords made here, never kept.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
const http = () => w.http();
let venueModeBefore: string;

beforeAll(async () => {
  w = await bootWorld();
  const s = await w.prisma.orgSettings.findUnique({ where: { orgId: w.orgId } });
  venueModeBefore = s?.stockAvailabilityMode ?? 'WARN';
});
afterAll(async () => {
  // The venue's mode is organisation-wide: put it back for the specs after this one.
  await w.prisma.orgSettings.update({
    where: { orgId: w.orgId },
    data: { stockAvailabilityMode: venueModeBefore as any },
  });
  await w?.app.close();
});

describe('(a) the venue-wide stock mode raises and clears sold-out alerts', () => {
  let v: Venue;
  let manager: P;
  let followsVenue: string; // tracked, nothing in stock, follows the venue's mode
  let ownWarn: string; // tracked, nothing in stock, its own mode WARN
  const openSoldOut = (id: string) =>
    w.prisma.staffAlert.count({ where: { kind: 'ITEM_SOLD_OUT', subjectId: id, state: 'OPEN' } });
  const setVenue = (mode: string) =>
    http().patch('/api/settings').set(v.as(manager.token)).send({ stockAvailabilityMode: mode });

  beforeAll(async () => {
    v = await freshVenue(w, 'T15 stock mode');
    manager = await v.person('Manager', 'Halima');
    const store = await http()
      .post('/api/stores')
      .set(v.as(manager.token))
      .send({ name: `T15 kitchen ${w.run}`, kind: 'POINT' });
    expect(store.status).toBe(201);
    expect(
      (
        await http()
          .put('/api/stores/stations/KITCHEN')
          .set(v.as(manager.token))
          .send({ storeId: store.body.id })
      ).status,
    ).toBeLessThan(300);
    const inv = await http()
      .post('/api/inventory/items')
      .set(v.as(manager.token))
      .send({ name: `T15 tilapia ${w.run}`, unit: 'piece', theoreticalUnitCost: '1' });
    expect(inv.status).toBe(201);
    const dish = async (name: string) => {
      const d = (await v.item(name, 20000)).id;
      expect(
        (
          await http()
            .post(`/api/inventory/recipes/${d}`)
            .set(v.as(manager.token))
            .send({
              ingredients: [{ inventoryItemId: inv.body.id, qtyPerUnit: '1', unit: 'piece' }],
            })
        ).status,
      ).toBeLessThan(300);
      expect(
        (
          await http()
            .patch(`/api/menu/items/${d}/sold-as`)
            .set(v.as(manager.token))
            .send({ soldAs: 'RECIPE' })
        ).status,
      ).toBeLessThan(300);
      return d;
    };
    followsVenue = await dish('T15 fried fish');
    ownWarn = await dish('T15 fish stew');
    expect(
      (
        await http()
          .put(`/api/menu/items/${ownWarn}/stock-mode`)
          .set(v.as(manager.token))
          .send({ mode: 'WARN' })
      ).status,
    ).toBeLessThan(300);
    expect((await setVenue('WARN')).status).toBeLessThan(300);
  });

  it('WARN: nothing in stock, but no sold-out alert', async () => {
    expect(await openSoldOut(followsVenue)).toBe(0);
  });

  it('switch to BLOCK: the item at zero is sold out before the answer returns, with its since; the item with its own mode is not', async () => {
    const before = Date.now();
    expect((await setVenue('BLOCK')).status).toBeLessThan(300);
    const a = await w.prisma.staffAlert.findFirstOrThrow({
      where: { kind: 'ITEM_SOLD_OUT', subjectId: followsVenue, state: 'OPEN' },
    });
    expect(a.raisedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect((a.payload as any)?.source).toBe('STOCK');
    expect(await openSoldOut(ownWarn)).toBe(0);
    const mine = await http().get('/api/alerts/mine').set(v.as(manager.token));
    expect(mine.status).toBe(200);
    expect(
      mine.body.data.some((x: any) => x.kind === 'ITEM_SOLD_OUT' && x.subjectId === followsVenue),
    ).toBe(true);
  });

  it('BLOCK again: still exactly one alert (raised once per crossing)', async () => {
    expect((await setVenue('BLOCK')).status).toBeLessThan(300);
    expect(await openSoldOut(followsVenue)).toBe(1);
  });

  it('switch back to WARN: the alert clears itself', async () => {
    expect((await setVenue('WARN')).status).toBeLessThan(300);
    expect(await openSoldOut(followsVenue)).toBe(0);
  });

  it('race: two managers switch at once, five times over — the alert always matches the mode that won', async () => {
    const second = await v.person('Manager', 'Imani');
    for (let i = 0; i < 5; i++) {
      const [x, y] = i % 2 ? ['BLOCK', 'WARN'] : ['WARN', 'BLOCK'];
      const [r1, r2] = await Promise.all([
        http().patch('/api/settings').set(v.as(manager.token)).send({ stockAvailabilityMode: x }),
        http().patch('/api/settings').set(v.as(second.token)).send({ stockAvailabilityMode: y }),
      ]);
      expect([r1.status, r2.status].every((s) => s < 300)).toBe(true);
      const won = (await w.prisma.orgSettings.findUniqueOrThrow({ where: { orgId: w.orgId } }))
        .stockAvailabilityMode;
      expect(await openSoldOut(followsVenue)).toBe(won === 'BLOCK' ? 1 : 0);
    }
    expect((await setVenue('WARN')).status).toBeLessThan(300);
  });
});

describe('(b) happy hour applies to servings, each at its own happy price', () => {
  let v: Venue;
  let manager: P;
  let waiter: P;
  let beer: string;
  let single: string;
  let double: string;
  let orderId: string;
  const add = (body: Record<string, unknown>) =>
    http().post(`/api/pos/orders/${orderId}/items`).set(v.as(waiter.token)).send(body);
  const allDay = { days: [0, 1, 2, 3, 4, 5, 6], from: '00:00', to: '23:59' };

  beforeAll(async () => {
    v = await freshVenue(w, 'T15 happy hour');
    manager = await v.person('Manager', 'Grace');
    waiter = await v.person('Waiter', 'Ali');
    await openShifts(w, v, [waiter]);
    beer = (await v.item('T15 Nile beer', 6000, { itemType: 'DRINK', station: 'BAR' })).id;
    single = (
      await w.prisma.menuItemServing.create({
        data: { menuItemId: beer, format: 'SINGLE', label: 'Bottle', price: 6000, isDefault: true },
      })
    ).id;
    double = (
      await w.prisma.menuItemServing.create({
        data: { menuItemId: beer, format: 'DOUBLE', label: 'Two bottles', price: 11000 },
      })
    ).id;
    const t = await v.table('HH1');
    const o = await http()
      .post('/api/pos/orders')
      .set(v.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: t.id });
    expect(o.status).toBe(201);
    orderId = o.body.id;
  });

  it('a window for one serving needs a serving of that item', async () => {
    const other = (await v.item('T15 soda', 3000)).id;
    const r = await http()
      .post('/api/happy-hours')
      .set(v.as(manager.token))
      .send({ menuItemId: other, price: '2000', menuItemServingId: single, ...allDay });
    expect(r.status).toBe(404);
  });

  it('the bottle at 4,000 (6,000 beside it), the item without a serving at 5,000; the two bottles keep 11,000', async () => {
    const hs = await http()
      .post('/api/happy-hours')
      .set(v.as(manager.token))
      .send({ menuItemId: beer, price: '4000', menuItemServingId: single, ...allDay });
    expect([hs.status, hs.body.menuItemServingId]).toEqual([201, single]);
    const hi = await http()
      .post('/api/happy-hours')
      .set(v.as(manager.token))
      .send({ menuItemId: beer, price: '5000', ...allDay });
    expect([hi.status, hi.body.menuItemServingId]).toEqual([201, null]);

    const a = await add({ menuItemId: beer, menuItemServingId: single, quantity: 2 });
    expect(a.status).toBe(201);
    const la = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: a.body.id } });
    expect([la.price.toFixed(2), la.normalPrice?.toFixed(2), la.subtotal.toFixed(2)]).toEqual([
      '4000.00',
      '6000.00',
      '8000.00',
    ]);

    const b = await add({ menuItemId: beer, menuItemServingId: double, quantity: 1 });
    const lb = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: b.body.id } });
    expect([lb.price.toFixed(2), lb.normalPrice]).toEqual(['11000.00', null]);

    const c = await add({ menuItemId: beer, quantity: 1 });
    const lc = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: c.body.id } });
    expect([lc.price.toFixed(2), lc.normalPrice?.toFixed(2)]).toEqual(['5000.00', '6000.00']);

    // Written down for the Exceptions report: the serving line, with its serving and its value.
    const logged = await w.prisma.auditLog.findFirst({
      where: { action: 'HAPPY_HOUR_PRICE', entityId: a.body.id },
    });
    expect((logged?.metadata as any)?.value).toBe('4000.00');
    expect((logged?.metadata as any)?.detail?.menuItemServingId).toBe(single);
  });

  it('the happy price stays on the serving line when its quantity changes', async () => {
    const line = await w.prisma.orderItem.findFirstOrThrow({
      where: { orderId, menuItemServingId: single },
    });
    // Close the window: an edit must keep the price agreed when the line was added.
    await w.prisma.happyHour.updateMany({ where: { menuItemId: beer }, data: { isActive: false } });
    const e = await http()
      .patch(`/api/pos/orders/${orderId}/items/${line.id}`)
      .set(v.as(waiter.token))
      .send({ quantity: 3 });
    expect(e.status).toBeLessThan(300);
    const after = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: line.id } });
    expect([after.price.toFixed(2), after.subtotal.toFixed(2)]).toEqual(['4000.00', '12000.00']);
  });
});

describe('(c) the open item takes a seat, and split by seat carries it', () => {
  let v: Venue;
  let waiter: P;
  let supervisor: P; // splitting a bill is pos:order:split, the supervisor's
  let orderId: string;

  beforeAll(async () => {
    v = await freshVenue(w, 'T15 open seat');
    await v.person('Manager', 'Rose');
    waiter = await v.person('Waiter', 'Musa');
    supervisor = await v.person('Supervisor', 'Neema');
    await openShifts(w, v, [waiter, supervisor]);
    const t = await v.table('OS1');
    const o = await http()
      .post('/api/pos/orders')
      .set(v.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: t.id });
    orderId = o.body.id;
  });

  it('a seat outside 1 to 50 is refused', async () => {
    const r = await http()
      .post(`/api/pos/orders/${orderId}/open-item`)
      .set(v.as(waiter.token))
      .send({ name: 'Cake cutting', price: '10000', guest: 0 });
    expect(r.status).toBe(400);
  });

  it('the cake for seat 2, a stew for seat 1: split by seat gives seat 2 the cake', async () => {
    const stew = (await v.item('T15 beef stew', 22000)).id;
    const s = await http()
      .post(`/api/pos/orders/${orderId}/items`)
      .set(v.as(waiter.token))
      .send({ menuItemId: stew, quantity: 1, guest: 1 });
    expect(s.status).toBe(201);
    const cake = await http()
      .post(`/api/pos/orders/${orderId}/open-item`)
      .set(v.as(waiter.token))
      .send({ name: "Guest's own cake, cutting", price: '10000', guest: 2 });
    expect([cake.status, cake.body.guest]).toEqual([201, 2]);
    const split = await http()
      .post(`/api/pos/orders/${orderId}/split-by-guest`)
      .set(v.as(supervisor.token))
      .send({});
    expect(split.status).toBeLessThan(300);
    const moved = await w.prisma.orderItem.findUniqueOrThrow({
      where: { id: cake.body.orderItemId },
    });
    expect(moved.orderId).not.toBe(orderId);
    expect(moved.guest).toBe(2);
    const child = await w.prisma.order.findUniqueOrThrow({ where: { id: moved.orderId } });
    expect([child.splitFromOrderId, child.total.toFixed(2)]).toEqual([orderId, '10000.00']);
  });
});

describe("(d) reservations keep the branch's own days (Africa/Kampala)", () => {
  let v: Venue;
  let supervisor: P;
  const create = (reservationAt: string, name: string) =>
    http()
      .post('/api/reservations')
      .set(v.as(supervisor.token))
      .send({ customerName: name, partySize: 2, reservationAt });
  const day = (date: string) =>
    http().get(`/api/reservations?date=${date}&pageSize=100`).set(v.as(supervisor.token));

  beforeAll(async () => {
    v = await freshVenue(w, 'T15 bookings');
    await w.prisma.branch.update({ where: { id: v.B }, data: { timezone: 'Africa/Kampala' } });
    supervisor = await v.person('Supervisor', 'Sam');
  });

  it('a booking at 01:30 typed without an offset is 01:30 in Kampala (22:30 UTC the evening before)', async () => {
    const r = await create('2027-03-10T01:30', 'Guest A');
    expect(r.status).toBe(201);
    expect(new Date(r.body.reservationAt).toISOString()).toBe('2027-03-09T22:30:00.000Z');
  });

  // J1 (T14 asked) replaced the calendar day with the business day (it ends at 05:00 when
  // unset): a booking between midnight and 05:00 lists under the night before. Rule 23: J1
  // updated these two cases; the instants they create are unchanged.
  it("the 01:30 booking lists on the Kampala business day it belongs to (the night before), not on UTC's", async () => {
    const night = await day('2027-03-09');
    const a = night.body.data.find((x: any) => x.customerName === 'Guest A');
    expect(a).toBeDefined();
    expect(a.localDay).toBe('2027-03-09');
    const morning = await day('2027-03-10');
    expect(morning.body.data.some((x: any) => x.customerName === 'Guest A')).toBe(false);
  });

  it('a booking at 23:30 Kampala (20:30 UTC) stays on its own day; an instant with Z is kept as given', async () => {
    expect((await create('2027-03-09T23:30:00+03:00', 'Guest B')).status).toBe(201);
    const z = await create('2027-03-09T21:00:00Z', 'Guest C'); // 00:00 on 10 March in Kampala
    expect(new Date(z.body.reservationAt).toISOString()).toBe('2027-03-09T21:00:00.000Z');
    // a booking at 06:00 on the 10th opens the 10th's business day
    expect((await create('2027-03-10T06:00', 'Guest D')).status).toBe(201);
    const ninth = (await day('2027-03-09')).body.data.map((x: any) => x.customerName);
    const tenth = (await day('2027-03-10')).body.data.map((x: any) => x.customerName);
    expect(ninth).toEqual(expect.arrayContaining(['Guest A', 'Guest B', 'Guest C']));
    expect(tenth).toContain('Guest D');
    expect(tenth).not.toEqual(expect.arrayContaining(['Guest A']));
    expect(tenth).not.toContain('Guest B');
    expect(tenth).not.toContain('Guest C');
  });

  it('an event at 00:30 typed without an offset starts at 00:30 Kampala and lists on that day', async () => {
    const manager = await v.person('Manager', 'Ruth');
    const e = await http()
      .post('/api/events')
      .set(v.as(manager.token))
      .send({ title: `T15 midnight jazz ${w.run}`, startsAt: '2027-03-11T00:30', capacity: 40 });
    expect(e.status).toBe(201);
    expect(new Date(e.body.startsAt).toISOString()).toBe('2027-03-10T21:30:00.000Z');
    const on11 = await http().get('/api/events?date=2027-03-11').set(v.as(manager.token));
    const on10 = await http().get('/api/events?date=2027-03-10').set(v.as(manager.token));
    const ids = (r: any) => (r.body.data ?? r.body).map((x: any) => x.id);
    expect(ids(on11)).toContain(e.body.id);
    expect(ids(on10)).not.toContain(e.body.id);
  });
});

describe('R29: payslip amounts only for the owner and the payroll right, as every role', () => {
  let v: Venue;
  const ppl: Record<string, P> = {};
  let runId: string;
  let slipId: string;
  const roles = [
    'Owner',
    'Manager',
    'Accountant',
    'Supervisor',
    'Cashier',
    'Waiter',
    'Chef',
    'Bartender',
    'Procurement',
    'Stock Manager',
    'Event Manager',
  ];
  const sees = new Set(['Owner', 'Accountant']);
  const readsSlips = new Set(['Owner', 'Manager', 'Accountant']);
  const PRIVATE_EMPLOYEE_KEYS = [
    'dateOfBirth',
    'address',
    'emergencyContactName',
    'emergencyContactPhone',
    'notes',
  ];

  beforeAll(async () => {
    v = await freshVenue(w, 'T15 payslips');
    for (const r of roles) ppl[r] = await v.person(r, `T15${r.replace(/\s/g, '')}`);
    const profile = await w.prisma.compensationProfile.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        code: `T15-PAY-${w.run}`,
        salaryBasis: 'MONTHLY',
        baseAmount: 900000,
        currency: 'UGX',
      } as any,
    });
    const emps = await w.prisma.employee.findMany({
      where: { userId: { in: [ppl.Waiter.userId, ppl.Manager.userId] } },
    });
    for (const e of emps) {
      await w.prisma.employee.update({
        where: { id: e.id },
        data: {
          compensationProfileId: profile.id,
          dateOfBirth: new Date('1990-01-01'),
          emergencyContactName: 'Fictional Kin',
          emergencyContactPhone: '+256 700 000 911',
        },
      });
    }
    const built = await http()
      .post('/api/payroll/runs/build')
      .set(v.as(ppl.Owner.token))
      .send({
        name: `T15 December ${w.run}`,
        periodStart: '2026-12-01',
        periodEnd: '2026-12-31',
        employeeIds: emps.map((e) => e.id),
      });
    expect(built.status).toBe(201);
    expect(built.body.grossTotal).toBe('1800000');
    runId = built.body.id;
    slipId = built.body.paySlips[0].id;
  });

  it.each(roles)('%s: the slip list and one slip', async (role) => {
    const list = await http().get('/api/payroll/slips').set(v.as(ppl[role].token));
    const one = await http().get(`/api/payroll/payslips/${slipId}`).set(v.as(ppl[role].token));
    if (!readsSlips.has(role)) {
      expect([list.status, one.status]).toEqual([403, 403]);
      return;
    }
    expect([list.status, one.status]).toEqual([200, 200]);
    const rows = list.body.data.filter((s: any) => s.payRunId === runId);
    expect(rows).toHaveLength(2);
    for (const s of [...rows, one.body]) {
      if (sees.has(role)) {
        expect(s.netPay).not.toBeNull();
        expect(s.payWithheld).toBeUndefined();
      } else {
        // keys kept, values withheld, and said so: never a zero
        expect([s.grossPay, s.totalDeductions, s.netPay, s.componentSnapshot]).toEqual([
          null,
          null,
          null,
          null,
        ]);
        expect(s.payWithheld).toBe(true);
      }
      // The slip's own run: a run of one person would be that person's pay.
      if (s.payRun) {
        if (sees.has(role)) expect(s.payRun.grossTotal).toBe('1800000');
        else
          expect([s.payRun.grossTotal, s.payRun.netTotal, s.payRun.postingPayload]).toEqual([
            null,
            null,
            null,
          ]);
      }
      for (const k of PRIVATE_EMPLOYEE_KEYS) expect(s.employee?.[k]).toBeUndefined();
    }
    if (role === 'Manager') expect(one.body.payRun).toBeDefined(); // control: the nested run is there
  });

  it.each(['Owner', 'Manager', 'Accountant'])(
    '%s: an adjustment shows who and what kind; the amount only with the payroll right',
    async (role) => {
      const emp = await w.prisma.employee.findFirstOrThrow({
        where: { userId: ppl.Waiter.userId },
      });
      if (role === 'Owner') {
        const c = await http().post('/api/payroll/adjustments').set(v.as(ppl.Owner.token)).send({
          employeeId: emp.id,
          adjustmentType: 'ADVANCE',
          amount: 50000,
          effectiveDate: '2027-01-10',
        });
        expect(c.status).toBe(201);
      }
      const list = await http()
        .get(`/api/payroll/adjustments?employeeId=${emp.id}`)
        .set(v.as(ppl[role].token));
      expect(list.status).toBe(200);
      const row = list.body.data[0];
      expect(row.adjustmentType).toBe('ADVANCE');
      if (sees.has(role)) expect(Number(row.amount)).toBe(50000);
      else expect([row.amount, row.payWithheld]).toEqual([null, true]);
    },
  );

  it.each(roles)('%s: the pay run and the run list', async (role) => {
    const run = await http().get(`/api/payroll/runs/${runId}`).set(v.as(ppl[role].token));
    const list = await http().get('/api/payroll/runs').set(v.as(ppl[role].token));
    if (!readsSlips.has(role)) {
      expect([run.status, list.status]).toEqual([403, 403]);
      return;
    }
    expect([run.status, list.status]).toEqual([200, 200]);
    const listed = list.body.data.find((r: any) => r.id === runId);
    if (sees.has(role)) {
      expect([run.body.grossTotal, listed.grossTotal]).toEqual(['1800000', '1800000']);
      expect(run.body.paySlips.every((s: any) => s.netPay !== null)).toBe(true);
    } else {
      expect([run.body.grossTotal, run.body.netTotal, listed.grossTotal]).toEqual([
        null,
        null,
        null,
      ]);
      expect(run.body.paySlips.every((s: any) => s.netPay === null && s.payWithheld)).toBe(true);
    }
    for (const s of run.body.paySlips)
      for (const k of PRIVATE_EMPLOYEE_KEYS) expect(s.employee?.[k]).toBeUndefined();
    for (const u of ['builtBy', 'approvedBy', 'paidBy'])
      expect(run.body[u]?.passwordHash).toBeUndefined();
  });

  it('the manager still sees their own slip in full', async () => {
    const mine = await http().get('/api/payroll/my-slips').set(v.as(ppl.Manager.token));
    expect(mine.status).toBe(200);
    const own = mine.body.data.find((s: any) => s.payRunId === runId);
    expect(own.netPay).not.toBeNull();
  });

  it('the manager approves the run without seeing the money; the audit trail holds no pay amounts', async () => {
    const a = await http()
      .patch(`/api/payroll/runs/${runId}/approve`)
      .set(v.as(ppl.Manager.token))
      .send({});
    expect(a.status).toBeLessThan(300);
    expect([a.body.status, a.body.grossTotal, a.body.payWithheld]).toEqual([
      'APPROVED',
      null,
      true,
    ]);
    const p = await http()
      .patch(`/api/payroll/runs/${runId}/pay`)
      .set(v.as(ppl.Owner.token))
      .send({});
    expect(p.status).toBeLessThan(300);
    expect([p.body.status, p.body.grossTotal]).toEqual(['PAID', '1800000']);
    const audits = await w.prisma.auditLog.findMany({
      where: { entityType: 'PayRun', entityId: runId },
    });
    expect(audits.length).toBeGreaterThanOrEqual(3);
    for (const x of audits) {
      expect((x.metadata as any)?.grossTotal).toBeUndefined();
      expect((x.metadata as any)?.netTotal).toBeUndefined();
    }
  });
});
