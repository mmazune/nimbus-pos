import { Prisma, PrismaClient } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { ensureCompany } from '../src/common/money/bill-store';
import { postDraft, postJournal } from '../src/modules/books/journal-door';

/**
 * T17 part 0: three tries to break each of the five places L1's report names
 * (reports/L1_REPORT.md, "The five places a second reader should attack first"). Each test
 * passes when the place held; what did not hold was repaired in T17 and says so beside it.
 */
jest.setTimeout(300000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let w: T2World;
let v: Venue;
let accountant: P;
let manager: P;
let owner: P;
let le: string;
let staffCost: { id: string; code: string };
let bank: { id: string; code: string };
let cost: { id: string; code: string };
// A second client: two connections that really run side by side.
let other: PrismaClient;
// The company's years are shared by every venue of the organisation: each run takes three years
// of its own, so a run never meets a month an earlier run locked.
const Y = 2200 + ((Math.floor(Date.now() / 1000) % 260) * 3);
const [Y0, Y1, Y2] = [Y, Y + 1, Y + 2];

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T17-L1B');
  accountant = await v.person('Accountant', 'Irene');
  manager = await v.person('Manager', 'Peter');
  owner = await v.person('Owner', 'Joseph');
  le = await ensureCompany(w.prisma as any, w.orgId, v.B);
  const pick = (where: Prisma.AccountWhereInput) =>
    w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: le, archivedAt: null, allowManualPosting: true, ...where },
      orderBy: { code: 'asc' },
      select: { id: true, code: true },
    });
  staffCost = await pick({ accountType: 'EXPENSE', subtype: 'Staff' });
  cost = await pick({ accountType: 'EXPENSE', NOT: { subtype: 'Staff' } });
  bank = await pick({ code: '2030' }); // "Bills we expect": the other side, open to hands
  other = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
  for (const day of [`${Y0}-01-01`, `${Y1}-01-01`, `${Y2}-01-01`]) {
    const y = await w.http().post('/api/accounting/years').set(v.as(accountant.token)).send({ day });
    expect([200, 201]).toContain(y.status);
  }
});

afterAll(async () => {
  await other?.$disconnect();
  await w?.app.close();
});

const monthOf = (day: string) =>
  w.prisma.fiscalPeriod.findFirstOrThrow({
    where: { legalEntityId: le, startsAt: { lte: new Date(`${day}T00:00:00Z`) }, endsAt: { gt: new Date(`${day}T00:00:00Z`) } },
  });
const lines = (amount: string, debit = cost.id, credit = bank.id) => [
  { accountId: debit, direction: 'DEBIT' as const, amount },
  { accountId: credit, direction: 'CREDIT' as const, amount },
];
const hand = (date: string, words: string, amount: string, extra: Record<string, unknown> = {}) => ({
  orgId: w.orgId,
  legalEntityId: le,
  branchId: v.B,
  date,
  words,
  byHand: true,
  ruleKey: null,
  makerId: accountant.userId,
  kind: 'ADJUSTING' as const,
  lines: lines(amount),
  ...extra,
});
const lockRaw = (db: Prisma.TransactionClient, monthId: string) =>
  db.$executeRaw`UPDATE fiscal_periods SET status = 'LOCKED', locked_at = now() WHERE id = ${monthId}`;
const seq = (n: string | null) => Number((n ?? '').replace(/^.*?(\d+)$/, '$1'));

describe('L1 place 1: G-3 and G-1 in the migration (a lock and a posting at one moment; SET CONSTRAINTS)', () => {
  it('1a. a posting holds its month: a lock asked while it runs waits for it, and lands after it', async () => {
    const m = await monthOf(`${Y0}-03-10`);
    let postedAt = 0;
    let lockedAt = 0;
    const post = w.prisma.$transaction(
      async (tx) => {
        const r = await postJournal(tx as any, hand(`${Y0}-03-10`, 'Posted while a lock is asked', '1000'));
        await tx.$executeRaw`SELECT pg_sleep(0.6)`;
        postedAt = Date.now();
        return r;
      },
      { timeout: 20000 },
    );
    await sleep(150);
    const lock = other.$transaction(async (tx) => {
      await lockRaw(tx as any, m.id);
      lockedAt = Date.now();
    });
    const [r] = await Promise.all([post, lock]);
    expect(r.entry.status).toBe('POSTED');
    expect(lockedAt).toBeGreaterThanOrEqual(postedAt); // the lock waited for the posting to end
    expect((await w.prisma.fiscalPeriod.findUniqueOrThrow({ where: { id: m.id } })).status).toBe('LOCKED');
  });

  it('1b. a lock holds its month: a posting that starts while the lock runs waits, then is refused', async () => {
    const m = await monthOf(`${Y0}-04-10`);
    const lock = other.$transaction(
      async (tx) => {
        await lockRaw(tx as any, m.id);
        await tx.$executeRaw`SELECT pg_sleep(0.6)`;
      },
      { timeout: 20000 },
    );
    await sleep(150);
    const post = w.prisma.$transaction((tx) => postJournal(tx as any, hand(`${Y0}-04-10`, 'After the lock', '1000')));
    await lock;
    await expect(post).rejects.toThrow(/G-3/);
    expect(await w.prisma.journalEntry.count({ where: { legalEntityId: le, description: 'After the lock' } })).toBe(0);
  });

  it('1c. SET CONSTRAINTS does not skip G-1, and the refusal reaches the caller (repaired in T17: a refusal at COMMIT was swallowed by Prisma and the caller told it posted)', async () => {
    for (const mode of ['DEFERRED', 'IMMEDIATE']) {
      const d = await w.prisma.$transaction((tx) =>
        postJournal(tx as any, hand(`${Y0}-05-10`, `Draft to break ${mode}`, '5000', { status: 'DRAFT' })),
      );
      const refused = w.prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET CONSTRAINTS ALL ${mode}`);
        const gone = await tx.$executeRaw`
          DELETE FROM journal_lines WHERE id = (SELECT id FROM journal_lines WHERE journal_entry_id = ${d.entry.id}
                                                 ORDER BY line_no DESC LIMIT 1)`;
        expect(gone).toBe(1);
        await postDraft(tx as any, d.entry.id, { postedById: accountant.userId });
      });
      await expect(refused).rejects.toThrow(/G-1/);
      const kept = await w.prisma.journalEntry.findUniqueOrThrow({ where: { id: d.entry.id }, include: { lines: true } });
      expect(kept).toMatchObject({ status: 'DRAFT', journalNumber: d.entry.journalNumber });
      expect(kept.lines).toHaveLength(2);
    }
  });
});

describe('L1 place 2: the counter in journal-door.ts (gap-free numbers; postDraft after a refused G-3)', () => {
  it('2a. twenty postings at once in one company-year get twenty numbers in a row, no gap and no twice', async () => {
    const before = await w.prisma.journalEntry.findMany({
      where: { legalEntityId: le, status: 'POSTED', journalDate: { gte: new Date(`${Y1}-01-01`), lt: new Date(`${Y2}-01-01`) } },
      select: { journalNumber: true },
    });
    const clients = [w.prisma, other];
    const made = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        clients[i % 2].$transaction((tx) => postJournal(tx as any, hand(`${Y1}-02-03`, `At once ${i}`, '100')), {
          timeout: 30000,
        }),
      ),
    );
    const nums = [...before.map((b) => b.journalNumber), ...made.map((m) => m.entry.journalNumber)].map(seq).sort((a, b) => a - b);
    expect(new Set(nums).size).toBe(nums.length);
    expect(nums[nums.length - 1] - nums[0] + 1).toBe(nums.length);
  });

  it('2b. a posting refused by G-3 takes no number: the next one follows the last without a gap', async () => {
    const a = await w.prisma.$transaction((tx) => postJournal(tx as any, hand(`${Y1}-03-03`, 'Before the refused', '100')));
    const locked = await monthOf(`${Y1}-04-10`);
    await lockRaw(w.prisma as any, locked.id);
    await expect(
      w.prisma.$transaction((tx) => postJournal(tx as any, hand(`${Y1}-04-10`, 'Into a locked month', '100'))),
    ).rejects.toThrow(/G-3/);
    const b = await w.prisma.$transaction((tx) => postJournal(tx as any, hand(`${Y1}-03-04`, 'After the refused', '100')));
    expect(seq(b.entry.journalNumber)).toBe(seq(a.entry.journalNumber) + 1);
  });

  it('2c. postDraft after a refused G-3 leaves the draft a draft: no number, no kept balance, and it posts once the month opens', async () => {
    const m = await monthOf(`${Y1}-06-10`);
    const d = await w.prisma.$transaction((tx) =>
      postJournal(tx as any, hand(`${Y1}-06-10`, 'Draft in a month locked later', '700', { status: 'DRAFT' })),
    );
    await lockRaw(w.prisma as any, m.id);
    await expect(
      w.prisma.$transaction((tx) => postDraft(tx as any, d.entry.id, { postedById: accountant.userId })),
    ).rejects.toThrow(/G-3/);
    const kept = await w.prisma.journalEntry.findUniqueOrThrow({ where: { id: d.entry.id } });
    expect(kept.status).toBe('DRAFT');
    expect(kept.postedAt).toBeNull();
    const balances = await w.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM account_balances WHERE legal_entity_id = ${le} AND day = ${`${Y1}-06-10`}::date`;
    expect(balances[0].n).toBe(0);
    await w.prisma.$executeRaw`UPDATE fiscal_periods SET status = 'OPEN', locked_at = NULL WHERE id = ${m.id}`;
    const p = await w.prisma.$transaction((tx) => postDraft(tx as any, d.entry.id, { postedById: accountant.userId }));
    expect(p.status).toBe('POSTED');
  });
});

describe('L1 place 3: covers-target.ts, L1-D25 (nobody but the owner carries the OWNER job role)', () => {
  const invite = (p: P, roleName: string, email: string) =>
    w.http().post('/api/onboarding/invitations').set(v.as(p.token)).send({ invitations: [{ email, roleName, firstName: 'Agnes' }] });

  it('3a. a manager cannot invite an accountant (who holds the pay right and the books he lacks): red before T17 part 3', async () => {
    const r = await invite(manager, 'Accountant', `t17.b3a.${w.run}@example.test`);
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
    expect(await w.prisma.user.count({ where: { email: `t17.b3a.${w.run}@example.test` } })).toBe(0);
  });

  it('3b. a manager cannot invite an owner, and no route lets a role carry OWNER for a person who is not one', async () => {
    const r = await invite(manager, 'Owner', `t17.b3b.${w.run}@example.test`);
    expect([400, 403]).toContain(r.status);
    const owners = await w.prisma.role.findMany({ where: { jobRole: 'OWNER' }, select: { name: true } });
    expect(owners.map((o) => o.name)).toEqual(['Owner']);
  });

  it('3c. a manager cannot send again an invitation that would open an accountant: red before T17 part 3', async () => {
    const made = await invite(owner, 'Accountant', `t17.b3c.${w.run}@example.test`);
    expect([200, 201]).toContain(made.status);
    const id = made.body.results?.[0]?.invitationId ?? made.body[0]?.invitationId ?? made.body.invitations?.[0]?.invitationId;
    expect(id).toBeTruthy();
    const again = await w.http().post(`/api/onboarding/invitations/${id}/resend`).set(v.as(manager.token)).send({});
    expect(again.status).toBe(403);
    expect(again.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
  });
});

describe("L1 place 4: the pay mask in books-read.service.ts (one person's pay)", () => {
  let payEntry: string;
  beforeAll(async () => {
    const r = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({
        journalDate: `${Y2}-02-14`,
        description: 'Advance to one waiter',
        lines: [
          { accountId: staffCost.id, direction: 'DEBIT', amount: '450000' },
          { accountId: bank.id, direction: 'CREDIT', amount: '450000' },
        ],
      });
    expect(r.status).toBe(201);
    payEntry = r.body.id;
  });

  it('4a. the pay line has no amount and no words for the manager (held in L1)', async () => {
    const r = await w.http().get(`/api/accounting/journals/${payEntry}`).set(v.as(manager.token));
    const line = r.body.lines.find((l: any) => l.accountId === staffCost.id);
    expect(line).toMatchObject({ amount: null, payMasked: true });
  });

  it("4b. the entry's totals and its other line do not give the one person's pay away (repaired in T17)", async () => {
    const r = await w.http().get(`/api/accounting/journals/${payEntry}`).set(v.as(manager.token));
    expect(JSON.stringify(r.body)).not.toMatch(/450000/);
    const list = await w.http().get('/api/accounting/journals?q=Advance to one waiter').set(v.as(manager.token));
    expect(JSON.stringify(list.body.data)).not.toMatch(/450000/);
    // The accountant (who holds the pay right) still sees it all.
    const acc = await w.http().get(`/api/accounting/journals/${payEntry}`).set(v.as(accountant.token));
    expect(D(acc.body.totalDebit).toFixed(0)).toBe('450000');
  });

  it('4c. a search by sum does not find a pay entry by the pay in it (repaired in T17)', async () => {
    const r = await w.http().get('/api/accounting/journals?amount=450000').set(v.as(manager.token));
    expect(r.body.data.map((j: any) => j.id)).not.toContain(payEntry);
    const acc = await w.http().get('/api/accounting/journals?amount=450000').set(v.as(accountant.token));
    expect(acc.body.data.map((j: any) => j.id)).toContain(payEntry);
  });
});

describe('L1 place 5: rights.ts against R14 (the manager reads the books and never writes them)', () => {
  it('5a. (T16B, V3-105, D8) the manager writes an entry, posts a draft and turns one back', async () => {
    const r = await w.http().post('/api/accounting/journals').set(v.as(manager.token)).send({ journalDate: `${Y2}-03-01`, lines: lines('100') });
    expect(r.status).toBe(201);
    const d = await w.prisma.$transaction((tx) => postJournal(tx as any, hand(`${Y2}-03-02`, 'A draft the manager tries', '100', { status: 'DRAFT' })));
    expect((await w.http().post(`/api/accounting/journals/${d.entry.id}/post`).set(v.as(manager.token)).send({})).status).toBeLessThan(300);
    const p = await w.prisma.$transaction((tx) => postJournal(tx as any, hand(`${Y2}-03-03`, 'A posted one', '100')));
    expect((await w.http().post(`/api/accounting/journals/${p.entry.id}/reverse`).set(v.as(manager.token)).send({ reason: 'T16B: the manager turns it back' })).status).toBeLessThan(300);
  });

  it("5b. the manager gives no owner's yes and no owner's no", async () => {
    const big = await w.http().post('/api/accounting/journals').set(v.as(accountant.token)).send({ journalDate: `${Y2}-03-04`, description: 'Big', lines: lines('6000000') });
    expect(big.body.waitsForYes).toBe(true);
    expect((await w.http().post(`/api/accounting/journals/${big.body.id}/approve`).set(v.as(manager.token)).send({})).status).toBe(403);
    expect((await w.http().post(`/api/accounting/journals/${big.body.id}/decline`).set(v.as(manager.token)).send({ reason: 'no' })).status).toBe(403);
  });

  it('5c. the manager still reads every page of the books that he read before (list, one entry, trial balance, chart)', async () => {
    for (const path of [
      '/api/accounting/journals',
      `/api/accounting/trial-balance?asAt=${Y2}-03-31`,
      `/api/accounting/accounts?asAt=${Y2}-03-31`,
      `/api/accounting/accounts/${bank.id}/ledger?from=${Y2}-01-01&to=${Y2}-03-31`,
    ]) {
      const r = await w.http().get(path).set(v.as(manager.token));
      expect({ path, status: r.status }).toEqual({ path, status: 200 });
    }
  });
});
