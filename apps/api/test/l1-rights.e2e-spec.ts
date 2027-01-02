import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { RIGHTS } from '../../../packages/db/prisma/rights';

/**
 * L1 part 7: who may. The accountant reads all of it and writes by hand; the owner reads (and says
 * yes above the limit); the manager reads accounts and statements with pay as one sum and never
 * writes; the auditor reads. Nobody else has a key.
 */
jest.setTimeout(300000);

let w: T2World;
let v: Venue;
const people: Record<string, P> = {};
const ROLES = [
  'Accountant',
  'Owner',
  'Manager',
  'Auditor',
  'Supervisor',
  'Cashier',
  'Waiter',
  'Chef',
  'Bartender',
  'Stock Manager',
  'Procurement',
  'Host',
];

/** The books keys: every key L1 added or changed. */
const BOOKS = RIGHTS.filter((r) => r.ruling?.startsWith('L1')).map((r) => r.key);

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'L1-RIGHTS');
  for (const r of ROLES) people[r] = await v.person(r, `L1${r.replace(/\s/g, '')}`);
});

afterAll(async () => {
  await w?.app.close();
});

const reads = [
  '/api/accounting/trial-balance',
  '/api/accounting/journals',
  '/api/accounting/accounts?asAt=2026-12-31',
  '/api/accounting/years',
];

async function writes(p: P) {
  const acct = await w.prisma.account.findFirstOrThrow({
    where: { code: '6830', legalEntity: { branches: { some: { id: v.B } } } },
  });
  const acct2 = await w.prisma.account.findFirstOrThrow({
    where: { code: '6820', legalEntity: { branches: { some: { id: v.B } } } },
  });
  const body = {
    journalDate: '2026-12-15',
    description: 'Rights probe',
    lines: [
      { accountId: acct.id, direction: 'DEBIT', amount: '1000' },
      { accountId: acct2.id, direction: 'CREDIT', amount: '1000' },
    ],
  };
  return [
    (await w.http().post('/api/accounting/journals').set(v.as(p.token)).send(body)).status,
    (
      await w
        .http()
        .patch(`/api/accounting/accounts/${acct.id}`)
        .set(v.as(p.token))
        .send({ name: acct.name })
    ).status,
    (await w.http().post('/api/accounting/years').set(v.as(p.token)).send({ day: '2026-12-15' }))
      .status,
    (
      await w
        .http()
        .post('/api/accounting/opening-balances')
        .set(v.as(p.token))
        .send({ asAt: '2026-06-30', rows: [{ account: '1210', side: 'DEBIT', amount: '1' }] })
    ).status,
  ];
}

describe('Part 7: who may read and write the books', () => {
  it('the accountant reads all of it and writes', async () => {
    for (const u of reads)
      expect([u, (await w.http().get(u).set(v.as(people.Accountant.token))).status]).toEqual([
        u,
        200,
      ]);
    expect(await writes(people.Accountant)).toEqual([201, 200, 201, 201]);
  });

  it('T19 0e: the owner holds the writing keys again (RS5, V3-100); what he writes is marked "owner acted alone"', async () => {
    for (const u of reads)
      expect([u, (await w.http().get(u).set(v.as(people.Owner.token))).status]).toEqual([u, 200]);
    const before = await w.prisma.auditLog.count({
      where: { actorUserId: people.Owner.userId, action: 'OWNER_ACTED_ALONE' },
    });
    const got = await writes(people.Owner);
    // The journal posts or waits for its own yes (201), the account is renamed (200), the year
    // is there (201, or 409 when the accountant made it first), the first day is written (201).
    expect(got[0]).toBe(201);
    expect(got[1]).toBe(200);
    expect([201, 409]).toContain(got[2]);
    expect([201, 409]).toContain(got[3]);
    const after = await w.prisma.auditLog.count({
      where: { actorUserId: people.Owner.userId, action: 'OWNER_ACTED_ALONE' },
    });
    expect(after - before).toBeGreaterThanOrEqual(2);
  });

  it('T16B part 1 (V3-105): the manager reads it and writes in it; the auditor writes nothing', async () => {
    for (const r of ['Manager', 'Auditor']) {
      for (const u of reads)
        expect([r, u, (await w.http().get(u).set(v.as(people[r].token))).status]).toEqual([
          r,
          u,
          200,
        ]);
    }
    expect(await writes(people.Auditor)).toEqual([403, 403, 403, 403]);
    const m = await writes(people.Manager);
    expect(m[0]).toBe(201);
    expect(m[1]).toBe(200);
    expect([201, 409]).toContain(m[2]);
    expect([201, 409]).toContain(m[3]);
    // The manager reads pay as one sum; the owner and the auditor? The auditor too (no pay right).
    const mgr = await w.http().get('/api/accounting/trial-balance').set(v.as(people.Manager.token));
    expect(mgr.body.payAsOneSum).toBe(true);
    const aud = await w.http().get('/api/accounting/trial-balance').set(v.as(people.Auditor.token));
    expect(aud.body.payAsOneSum).toBe(true);
    const own = await w.http().get('/api/accounting/trial-balance').set(v.as(people.Owner.token));
    expect(own.body.payAsOneSum).toBe(false);
  });

  it('nobody else has a key: every other role is refused every read and every write', async () => {
    for (const r of ROLES.filter(
      (x) => !['Accountant', 'Owner', 'Manager', 'Auditor'].includes(x),
    )) {
      for (const u of reads)
        expect([r, u, (await w.http().get(u).set(v.as(people[r].token))).status]).toEqual([
          r,
          u,
          403,
        ]);
      expect([r, await writes(people[r])]).toEqual([r, [403, 403, 403, 403]]);
    }
  });

  it('in rights.ts, every books key is held only by the owner, the manager, the accountant or the auditor', () => {
    expect(BOOKS.length).toBe(15);
    for (const k of BOOKS) {
      const r = RIGHTS.find((x) => x.key === k)!;
      expect([
        k,
        r.holders.filter((h) => !['Owner', 'Manager', 'Accountant', 'Auditor'].includes(h)),
      ]).toEqual([k, []]);
    }
    // The writes: the accountant, (T19 0e) the owner and (T16B, V3-105) the manager; never the
    // auditor. The owner's yes above the limit stays the owner's alone.
    const writesOnly = BOOKS.filter((k) => !/read/.test(k));
    for (const k of writesOnly) {
      const h = RIGHTS.find((x) => x.key === k)!.holders;
      const owners = k === 'accounting:journals:approve';
      expect([k, h.includes('Manager'), h.includes('Auditor')]).toEqual([k, !owners, false]);
    }
  });
});
