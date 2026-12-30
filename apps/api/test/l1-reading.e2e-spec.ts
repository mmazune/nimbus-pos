import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { postJournal } from '../src/modules/books/journal-door';
import { BooksReadService } from '../src/modules/books/books-read.service';

/**
 * L1 part 5: reading. One account with what was brought forward, its lines, a running balance and
 * what is carried forward, for any two dates, branch and section. All entries, with a search by
 * sum, word and number. The trial balance on any day. The nightly comparison, which tells the
 * accountant and the owner when the kept balances and the lines differ. Pay is one sum to the
 * manager (L1 part 7).
 */
jest.setTimeout(300000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);
let w: T2World;
let v: Venue;
let accountant: P;
let owner: P;
let manager: P;
let orgId: string;
let le: string;
let branchId: string;
let kitchen: string;
let bar: string;
const acct: Record<string, string> = {};

/** A company of its own, so its books hold only what this file writes. */
beforeAll(async () => {
  w = await bootWorld();
  const org = await w.prisma.organization.create({
    data: { name: `L1 Reading ${w.run}`, slug: `l1-reading-${w.run}` } as any,
  });
  orgId = org.id;
  const branch = await w.prisma.branch.create({
    data: { organizationId: orgId, name: `L1 Reading ${w.run}` } as any,
  });
  branchId = branch.id;
  v = await freshVenue(w, 'L1-READ');
  // The people work in this organisation's branch.
  accountant = await v.person('Accountant', 'Irene');
  owner = await v.person('Owner', 'Joseph');
  manager = await v.person('Manager', 'Naomi');
  for (const p of [accountant, owner, manager]) {
    const m = await w.prisma.membership.findFirstOrThrow({ where: { userId: p.userId } });
    await w.prisma.membership.create({
      data: { userId: p.userId, organizationId: orgId, branchId, roleId: m.roleId },
    });
  }
  const { ensureCompany } = await import('../src/common/money/bill-store');
  le = await ensureCompany(w.prisma as any, orgId, branchId);
  for (const a of await w.prisma.account.findMany({ where: { legalEntityId: le } }))
    acct[a.code] = a.id;
  kitchen = (
    await w.prisma.costCenter.create({
      data: { orgId, branchId, code: `K-${w.run}`, name: 'Kitchen', kind: 'KITCHEN' } as any,
    })
  ).id;
  bar = (
    await w.prisma.costCenter.create({
      data: { orgId, branchId, code: `B-${w.run}`, name: 'Bar', kind: 'BAR' } as any,
    })
  ).id;
  const post = (date: string, words: string, lines: any[]) =>
    w.prisma.$transaction((tx) =>
      postJournal(tx, {
        orgId,
        legalEntityId: le,
        branchId,
        date,
        words,
        lines,
        byHand: false,
        ruleKey: 'TEST',
        makerId: accountant.userId,
      }),
    );
  // Gas bought for the kitchen and the bar, paid from the bank; wages paid; a little rent.
  await post('2026-10-03', 'Gas for October', [
    { accountId: acct['6310'], direction: 'DEBIT', amount: '300000', costCenterId: kitchen },
    { accountId: acct['6310'], direction: 'DEBIT', amount: '100000', costCenterId: bar },
    { accountId: acct['1210'], direction: 'CREDIT', amount: '400000' },
  ]);
  await post('2026-11-04', 'Gas for November', [
    { accountId: acct['6310'], direction: 'DEBIT', amount: '250000', costCenterId: kitchen },
    { accountId: acct['1210'], direction: 'CREDIT', amount: '250000' },
  ]);
  await post('2026-11-20', 'Gas, a bottle back from the bar', [
    { accountId: acct['1210'], direction: 'DEBIT', amount: '50000' },
    { accountId: acct['6310'], direction: 'CREDIT', amount: '50000', costCenterId: bar },
  ]);
  await post('2026-11-28', 'Wages of November, one run', [
    { accountId: acct['6010'], direction: 'DEBIT', amount: '2400000', costCenterId: kitchen },
    { accountId: acct['1210'], direction: 'CREDIT', amount: '2400000' },
  ]);
  await post('2026-12-01', 'Bank put money in', [
    { accountId: acct['1210'], direction: 'DEBIT', amount: '9000000' },
    { accountId: acct['3020'], direction: 'CREDIT', amount: '9000000' },
  ]);
});

afterAll(async () => {
  await w?.app.close();
});

const as = (p: P) => ({ Authorization: `Bearer ${p.token}`, 'X-Branch-Id': branchId });

describe('Part 5: one account between two days', () => {
  it('brought forward, its lines with a running balance, carried forward', async () => {
    const r = await w
      .http()
      .get(`/api/accounting/accounts/${acct['6310']}/ledger?from=2026-11-01&to=2026-11-30`)
      .set(as(accountant));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      broughtForward: '400000.00',
      debit: '250000.00',
      credit: '50000.00',
      carriedForward: '600000.00',
      lineCount: 2,
    });
    expect(
      r.body.lines.map((l: any) => [
        l.day,
        l.direction,
        D(l.amount).toFixed(0),
        D(l.runningBalance).toFixed(0),
      ]),
    ).toEqual([
      ['2026-11-04', 'DEBIT', '250000', '650000'],
      ['2026-11-20', 'CREDIT', '50000', '600000'],
    ]);
    // The bank grows on the debit side: 400,000 out in October.
    const bank = await w
      .http()
      .get(`/api/accounting/accounts/${acct['1210']}/ledger?from=2026-11-01&to=2026-12-31`)
      .set(as(accountant));
    expect(bank.body).toMatchObject({ broughtForward: '-400000.00', carriedForward: '6000000.00' });
  });

  it('by section and by branch', async () => {
    const k = await w
      .http()
      .get(`/api/accounting/accounts/${acct['6310']}/ledger?to=2026-12-31&costCenterId=${kitchen}`)
      .set(as(accountant));
    expect(k.body).toMatchObject({ carriedForward: '550000.00', lineCount: 2 });
    const b = await w
      .http()
      .get(`/api/accounting/accounts/${acct['6310']}/ledger?to=2026-12-31&costCenterId=${bar}`)
      .set(as(accountant));
    expect(b.body).toMatchObject({ carriedForward: '50000.00', lineCount: 2 });
    const other = await w
      .http()
      .get(`/api/accounting/accounts/${acct['6310']}/ledger?to=2026-12-31&branchId=no-such-branch`)
      .set(as(accountant));
    expect(other.body).toMatchObject({ carriedForward: '0.00', lineCount: 0 });
  });

  it('pay: the manager sees one sum and no line; the owner and the accountant see the lines', async () => {
    const m = await w
      .http()
      .get(`/api/accounting/accounts/${acct['6010']}/ledger?to=2026-12-31`)
      .set(as(manager));
    expect(m.status).toBe(200);
    expect(m.body).toMatchObject({ masked: true, carriedForward: '2400000.00', lines: [] });
    const o = await w
      .http()
      .get(`/api/accounting/accounts/${acct['6010']}/ledger?to=2026-12-31`)
      .set(as(owner));
    expect(o.body.masked).toBe(false);
    expect(o.body.lines).toHaveLength(1);
    // One section's pay may be fewer than three people's: the manager gets no figure at all.
    const ms = await w
      .http()
      .get(`/api/accounting/accounts/${acct['6010']}/ledger?to=2026-12-31&costCenterId=${kitchen}`)
      .set(as(manager));
    expect(ms.body).toMatchObject({
      masked: true,
      carriedForward: null,
      lineCount: null,
      lines: [],
    });
    const tbs = await w
      .http()
      .get(`/api/accounting/trial-balance?asAt=2026-11-30&costCenterId=${kitchen}`)
      .set(as(manager));
    expect(tbs.body).toMatchObject({ payLeftOut: true, totalDebit: '550000.00' });
    expect(tbs.body.lines.map((l: any) => l.code)).toEqual(['6310']);
  });
});

describe('Part 5: the trial balance on any day', () => {
  it('level on every day, by account; the manager reads pay as one sum', async () => {
    for (const day of ['2026-10-31', '2026-11-30', '2026-12-31']) {
      const tb = await w
        .http()
        .get(`/api/accounting/trial-balance?asAt=${day}`)
        .set(as(accountant));
      expect(tb.status).toBe(200);
      expect(tb.body.level).toBe(true);
      expect(tb.body.totalDebit).toBe(tb.body.totalCredit);
    }
    const nov = await w
      .http()
      .get('/api/accounting/trial-balance?asAt=2026-11-30')
      .set(as(accountant));
    const by = Object.fromEntries(nov.body.lines.map((l: any) => [l.code, [l.debit, l.credit]]));
    expect(by).toEqual({
      '1210': ['0.00', '3000000.00'],
      '6010': ['2400000.00', '0.00'],
      '6310': ['600000.00', '0.00'],
    });
    const mgr = await w
      .http()
      .get('/api/accounting/trial-balance?asAt=2026-11-30')
      .set(as(manager));
    expect(mgr.body.payAsOneSum).toBe(true);
    expect(mgr.body.lines.map((l: any) => l.code)).toEqual(['1210', '6310', 'PAY']);
    expect(mgr.body.level).toBe(true);
    // By section: the kitchen alone.
    const k = await w
      .http()
      .get(`/api/accounting/trial-balance?asAt=2026-11-30&costCenterId=${kitchen}`)
      .set(as(accountant));
    expect(Object.fromEntries(k.body.lines.map((l: any) => [l.code, l.debit]))).toEqual({
      '6010': '2400000.00',
      '6310': '550000.00',
    });
  });

  it('the chart with balances on a day (B-COA-001)', async () => {
    const r = await w.http().get('/api/accounting/accounts?asAt=2026-11-30').set(as(manager));
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveLength(223);
    const get = (c: string) => r.body.data.find((a: any) => a.code === c);
    expect(get('6310').balance).toBe('600000.00');
    expect(get('1210').balance).toBe('-3000000.00');
    expect(get('6010')).toMatchObject({ balance: null, balanceMasked: true });
  });
});

describe('Part 5: all entries, found by sum, word and number', () => {
  it('finds by sum, by a word and by part of the number; the manager sees pay lines without their amount', async () => {
    const bySum = await w.http().get('/api/accounting/journals?amount=250000').set(as(accountant));
    expect(bySum.body.data.map((j: any) => j.description)).toEqual(['Gas for November']);
    const byWord = await w.http().get('/api/accounting/journals?q=bottle').set(as(accountant));
    expect(byWord.body.data.map((j: any) => j.description)).toEqual([
      'Gas, a bottle back from the bar',
    ]);
    const num = byWord.body.data[0].journalNumber as string;
    const byNumber = await w
      .http()
      .get(`/api/accounting/journals?number=${num.slice(-6)}`)
      .set(as(accountant));
    expect(byNumber.body.data.map((j: any) => j.journalNumber)).toContain(num);
    const wages = await w.http().get('/api/accounting/journals?q=Wages').set(as(manager));
    const line = wages.body.data[0].lines.find((l: any) => l.account.code === '6010');
    expect(line).toMatchObject({ amount: null, payMasked: true });
  });
});

describe('Part 5: the nightly comparison', () => {
  it('agrees; a difference planted in the kept balances is found and told to the accountant and the owner', async () => {
    const ok = await w.http().get('/api/accounting/balances/check').set(as(accountant));
    expect(ok.body).toMatchObject({ agree: true, differences: [] });
    const read = w.app.get(BooksReadService);
    // A planted fault: one kept balance moved by 1 shilling behind the door's back.
    await w.prisma.$executeRaw`
      UPDATE account_balances SET debit = debit + 1
       WHERE legal_entity_id = ${le} AND account_id = ${acct['6310']} AND day = DATE '2026-11-04'`;
    try {
      const diffs = await read.compare(le);
      expect(diffs).toHaveLength(1);
      expect(diffs[0]).toMatchObject({
        accountId: acct['6310'],
        day: '2026-11-04',
        keptDebit: '250001.00',
        linesDebit: '250000.00',
      });
      const run = await read.nightlyCheck(null);
      expect(run.companies.find((c) => c.legalEntityId === le)?.differences).toBe(1);
      const alert = await w.prisma.staffAlert.findFirst({
        where: { kind: 'BOOKS_DIFFER', subjectId: le, state: 'OPEN' },
      });
      expect(alert).toMatchObject({ branchId, subjectType: 'LegalEntity' });
    } finally {
      await w.prisma.$executeRaw`
        UPDATE account_balances SET debit = debit - 1
         WHERE legal_entity_id = ${le} AND account_id = ${acct['6310']} AND day = DATE '2026-11-04'`;
    }
    expect((await read.compare(le)).length).toBe(0);
  });
});
