// T21A part 2 (D28): the facts of the seven tables a service may write without a day (cash
// movements, money counts, attendance, stock movements, counts, adjustments, deliveries) stand on
// the day the house is in, stamped by the database (migration 20270102110000_t21a_day_stamps).
// A cash movement takes its drawer's day; a fact with no drawer takes the branch's newest day not
// closed; a fact that carries a day keeps it. Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';

jest.setTimeout(120_000);

let w: T2World;
let v: Venue;
let cashier: P;

beforeAll(async () => {
  assertDisposableEventDb();
  w = await bootWorld();
  v = await freshVenue(w, 'T21A stamps');
  cashier = await v.person('Cashier', 'Rita');
  await openShifts(w, v, [cashier]);
});
afterAll(async () => w?.app.close());

it("a cash movement written without a day stands on its drawer's day; one with a day keeps it; stock stands on the open day", async () => {
  const till = await w
    .http()
    .post('/api/tills/open')
    .set(v.as(cashier.token))
    .send({ tillCode: `ST-${w.run}`, openingFloat: 20000 });
  expect(till.status).toBe(201);
  const session = await w.prisma.tillSession.findUniqueOrThrow({ where: { id: till.body.id } });
  expect(session.businessDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const open = await w.prisma.businessDay.findFirstOrThrow({
    where: { branchId: v.B, status: { in: ['OPEN', 'CLOSING'] } },
    orderBy: { day: 'desc' },
  });
  expect(open.day).toBe(session.businessDay);

  const base = {
    orgId: w.orgId,
    branchId: v.B,
    tillSessionId: session.id,
    amount: '500.00',
    createdById: cashier.userId,
  };
  const noDay = await w.prisma.cashMovement.create({
    data: { ...base, type: 'PAID_OUT', reason: 'Charcoal' } as any,
  });
  expect((noDay as any).businessDay).toBe(session.businessDay);
  const withDay = await w.prisma.cashMovement.create({
    data: { ...base, type: 'PAID_OUT', reason: 'Back-dated', businessDay: '2026-12-01' } as any,
  });
  expect((withDay as any).businessDay).toBe('2026-12-01');

  // A fact with no drawer, written in raw SQL as a job might (a goods delivery into a store):
  // the branch's newest day not closed.
  const store = await w.prisma.store.create({
    data: { orgId: w.orgId, branchId: v.B, name: `Stamp store ${w.run}`, kind: 'POINT' } as any,
  });
  const [row] = await w.prisma.$queryRaw<{ business_day: string | null }[]>`
    INSERT INTO "deliveries" ("id", "org_id", "branch_id", "store_id", "received_by_id")
    VALUES ('t21a_st_' || md5(random()::text), ${w.orgId}, ${v.B}, ${store.id}, ${cashier.userId})
    RETURNING "business_day"`;
  expect(row.business_day).toBe(open.day);
});

it('with no day open at the branch, a fact stays without a day (readers keep their time window)', async () => {
  const other = await freshVenue(w, 'T21A stamps, no day');
  const p = await other.person('Cashier', 'Sam');
  const store = await w.prisma.store.create({
    data: {
      orgId: w.orgId,
      branchId: other.B,
      name: `Stamp store 2 ${w.run}`,
      kind: 'POINT',
    } as any,
  });
  expect(
    await w.prisma.businessDay.count({
      where: { branchId: other.B, status: { in: ['OPEN', 'CLOSING'] } },
    }),
  ).toBe(0);
  const [row] = await w.prisma.$queryRaw<{ business_day: string | null }[]>`
    INSERT INTO "deliveries" ("id", "org_id", "branch_id", "store_id", "received_by_id")
    VALUES ('t21a_st_' || md5(random()::text), ${w.orgId}, ${other.B}, ${store.id}, ${p.userId})
    RETURNING "business_day"`;
  expect(row.business_day).toBeNull();
});
