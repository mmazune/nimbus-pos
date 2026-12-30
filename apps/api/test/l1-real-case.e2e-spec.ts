import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { postJournal } from '../src/modules/books/journal-door';

/**
 * L1 Done-when 1: the real case, end to end (the prompt's own words, decision L1-D4).
 *
 * A fictional Tapas Downtown Ltd opens its books on 31 October 2026 with its opening balances.
 * On 5 November the accountant writes by hand the internet bill: UGX 350,000 and VAT 63,000, paid
 * from the bank, 413,000. The bank and VAT on purchases are closed to hands (G-4), so the hand
 * entry is refused and the bill is posted as its paper (P-55, paid at once) with her as maker.
 * On 7 November she sees it was October's cost (already in the opening as "Bills we expect") and
 * turns it back; she writes it right (P-58b's shape: the accrual is paid). November is locked on
 * 9 December. On 10 December somebody tries to write into November, to change the old entry,
 * and to delete a line in SQL. All three are refused, the trial balance is level on every one of
 * those days, and the entry numbers have no gap.
 */
jest.setTimeout(300000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);
let w: T2World;
let v: Venue;
let irene: P; // the accountant
let joseph: P; // the owner
let naomi: P; // the manager
let orgId: string;
let branchId: string;
let le: string;
const acct: Record<string, string> = {};
const printed: string[] = [];

beforeAll(async () => {
  w = await bootWorld();
  const org = await w.prisma.organization.create({
    data: {
      name: `Tapas Downtown ${w.run}`,
      slug: `l1-tapas-${w.run}`,
      legalName: 'Tapas Downtown Ltd',
    } as any,
  });
  orgId = org.id;
  branchId = (
    await w.prisma.branch.create({
      data: { organizationId: orgId, name: `Tapas Downtown ${w.run}` } as any,
    })
  ).id;
  v = await freshVenue(w, 'L1-REAL');
  irene = await v.person('Accountant', 'Irene');
  joseph = await v.person('Owner', 'Joseph');
  naomi = await v.person('Manager', 'Naomi');
  for (const p of [irene, joseph, naomi]) {
    const m = await w.prisma.membership.findFirstOrThrow({ where: { userId: p.userId } });
    await w.prisma.membership.create({
      data: { userId: p.userId, organizationId: orgId, branchId, roleId: m.roleId },
    });
  }
});

afterAll(async () => {
  await w?.app.close();
  // eslint-disable-next-line no-console
  console.log(printed.join('\n'));
});

const as = (p: P) => ({ Authorization: `Bearer ${p.token}`, 'X-Branch-Id': branchId });

/** The trial balance on a day, checked level and kept for the report. */
async function tbOn(day: string) {
  const r = await w.http().get(`/api/accounting/trial-balance?asAt=${day}`).set(as(irene));
  expect(r.status).toBe(200);
  expect({ day, level: r.body.level }).toEqual({ day, level: true });
  const rows = r.body.lines.map(
    (l: any) =>
      `  ${l.code.padEnd(5)} ${l.name.padEnd(36)} ${D(l.debit).toFixed(0).padStart(12)} ${D(l.credit).toFixed(0).padStart(12)}`,
  );
  printed.push(
    `Trial balance on ${day}:`,
    ...rows,
    `  ${'Totals'.padEnd(42)} ${D(r.body.totalDebit).toFixed(0).padStart(12)} ${D(r.body.totalCredit).toFixed(0).padStart(12)}`,
    '',
  );
  return Object.fromEntries(
    r.body.lines.map((l: any) => [l.code, D(l.debit).sub(D(l.credit)).toFixed(0)]),
  );
}

describe('Done-when 1: the real case', () => {
  let billId: string;

  it('31 October: the opening balances, written by the accountant and accepted by the owner', async () => {
    const draft = await w
      .http()
      .post('/api/accounting/opening-balances')
      .set(as(irene))
      .send({
        asAt: '2026-10-31',
        rows: [
          {
            kind: 'BALANCE',
            account: '1210',
            side: 'DEBIT',
            amount: '50000000',
            reference: 'Bank statement 31 Oct',
          },
          {
            kind: 'BALANCE',
            account: '1020',
            side: 'DEBIT',
            amount: '2000000',
            reference: 'Cash counted',
          },
          {
            kind: 'BALANCE',
            account: '1610',
            side: 'DEBIT',
            amount: '6000000',
            reference: 'Count of 31 Oct',
          },
          { kind: 'BALANCE', account: '2010', side: 'CREDIT', amount: '8000000' },
          {
            kind: 'OPEN_SUPPLIER_INVOICE',
            amount: '5000000',
            party: 'Fictional Meats Ltd',
            reference: 'INV 881',
          },
          {
            kind: 'OPEN_SUPPLIER_INVOICE',
            amount: '3000000',
            party: 'Fictional Drinks Ltd',
            reference: 'INV 4410',
          },
          {
            kind: 'BALANCE',
            account: '2030',
            side: 'CREDIT',
            amount: '350000',
            reference: 'October internet, not billed yet',
          },
          { kind: 'BALANCE', account: '3010', side: 'CREDIT', amount: '10000000' },
          { kind: 'BALANCE', account: '3110', side: 'CREDIT', amount: '39650000' },
        ],
      });
    expect(draft.status).toBe(201);
    expect(draft.body).toMatchObject({
      ready: true,
      debit: '58000000.00',
      credit: '58000000.00',
      lineProblems: 0,
    });
    expect(draft.body.lists.find((l: any) => l.account === '2010')).toMatchObject({
      listSum: '8000000.00',
      accountSum: '8000000.00',
      agree: true,
    });
    // She cannot accept her own; the manager has no key; the owner does.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/opening-balances/${draft.body.id}/accept`)
          .set(as(irene))
          .send({})
      ).status,
    ).toBe(403);
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/opening-balances/${draft.body.id}/accept`)
          .set(as(naomi))
          .send({})
      ).status,
    ).toBe(403);
    const ok = await w
      .http()
      .post(`/api/accounting/opening-balances/${draft.body.id}/accept`)
      .set(as(joseph))
      .send({});
    expect(ok.status).toBe(201);
    expect(ok.body.entry).toMatchObject({
      kind: 'OPENING',
      status: 'POSTED',
      makerId: irene.userId,
      approvedById: joseph.userId,
    });
    expect(ok.body.entry.journalDate.slice(0, 10)).toBe('2026-10-31');
    le = ok.body.entry.legalEntityId;
    for (const a of await w.prisma.account.findMany({ where: { legalEntityId: le } }))
      acct[a.code] = a.id;
    const company = await w.prisma.legalEntity.findUniqueOrThrow({ where: { id: le } });
    expect(company.booksStartOn?.toISOString().slice(0, 10)).toBe('2026-11-01');
    expect(await tbOn('2026-10-31')).toEqual({
      '1020': '2000000',
      '1210': '50000000',
      '1610': '6000000',
      '2010': '-8000000',
      '2030': '-350000',
      '3010': '-10000000',
      '3110': '-39650000',
    });
  });

  it('5 November: the internet bill, 350,000 and VAT 63,000 from the bank; by hand it is refused (G-4), as its paper it posts', async () => {
    const lines = [
      { accountId: acct['6440'], direction: 'DEBIT', amount: '350000', description: 'Internet' },
      { accountId: acct['1510'], direction: 'DEBIT', amount: '63000', description: 'VAT 18 %' },
      {
        accountId: acct['1210'],
        direction: 'CREDIT',
        amount: '413000',
        description: 'Paid from the bank',
      },
    ];
    const byHand = await w
      .http()
      .post('/api/accounting/journals')
      .set(as(irene))
      .send({ journalDate: '2026-11-05', description: 'Internet bill', lines });
    expect(byHand.status).toBe(409);
    expect(byHand.body.message).toMatch(/G-4: account (1510|1210) is closed to hands/);
    const r = await w.prisma.$transaction((tx) =>
      postJournal(tx, {
        orgId,
        legalEntityId: le,
        branchId,
        date: '2026-11-05',
        words: 'Internet bill, paid from the bank',
        reference: 'Fictional Net Ltd, bill 2211',
        paper: { type: 'SUPPLIER_BILL', id: 'fictional-net-2211' },
        ruleKey: 'P-55',
        byHand: false,
        makerId: irene.userId,
        kind: 'EVENT',
        lines: lines.map((l) => ({ ...l, direction: l.direction as 'DEBIT' | 'CREDIT' })),
      }),
    );
    billId = r.entry.id;
    expect(await tbOn('2026-11-05')).toEqual({
      '1020': '2000000',
      '1210': '49587000',
      '1510': '63000',
      '1610': '6000000',
      '2010': '-8000000',
      '2030': '-350000',
      '3010': '-10000000',
      '3110': '-39650000',
      '6440': '350000',
    });
  });

  it("7 November: it was October's cost; she turns it back and writes it right", async () => {
    const before = await w.prisma.journalEntry.findUniqueOrThrow({
      where: { id: billId },
      include: { lines: true },
    });
    const back = await w
      .http()
      .post(`/api/accounting/journals/${billId}/reverse`)
      .set(as(irene))
      .send({ date: '2026-11-07', reason: "October's internet, already expected" });
    expect(back.status).toBe(201);
    expect(back.body).toMatchObject({ reversedFromId: billId, byHand: false });
    // The first does not change.
    expect(
      await w.prisma.journalEntry.findUniqueOrThrow({
        where: { id: billId },
        include: { lines: true },
      }),
    ).toEqual(before);
    await w.prisma.$transaction((tx) =>
      postJournal(tx, {
        orgId,
        legalEntityId: le,
        branchId,
        date: '2026-11-07',
        words: 'October internet bill paid: the cost we expected',
        reference: 'Fictional Net Ltd, bill 2211',
        paper: { type: 'SUPPLIER_BILL', id: 'fictional-net-2211-right' },
        ruleKey: 'P-58b',
        byHand: false,
        makerId: irene.userId,
        kind: 'EVENT',
        lines: [
          { accountId: acct['2030'], direction: 'DEBIT', amount: '350000' },
          { accountId: acct['1510'], direction: 'DEBIT', amount: '63000' },
          { accountId: acct['1210'], direction: 'CREDIT', amount: '413000' },
        ],
      }),
    );
    const right = {
      '1020': '2000000',
      '1210': '49587000',
      '1510': '63000',
      '1610': '6000000',
      '2010': '-8000000',
      '3010': '-10000000',
      '3110': '-39650000',
    };
    expect(await tbOn('2026-11-07')).toEqual(right);
    expect(await tbOn('2026-11-30')).toEqual(right);
  });

  it('9 December: November is locked', async () => {
    const nov = await w.prisma.fiscalPeriod.findFirstOrThrow({
      where: { legalEntityId: le, startsOn: new Date('2026-11-01') },
    });
    const r = await w
      .http()
      .post(`/api/accounting/months/${nov.id}/lock`)
      .set(as(irene))
      .send({ reason: 'November closed on 9 December' });
    expect(r.status).toBe(201);
    await tbOn('2026-12-09');
  });

  it('10 December: writing into November, changing the old entry and deleting a line in SQL are all refused', async () => {
    const into = await w
      .http()
      .post('/api/accounting/journals')
      .set(as(irene))
      .send({
        journalDate: '2026-11-20',
        description: 'A late November cost',
        lines: [
          { accountId: acct['6830'], direction: 'DEBIT', amount: '100000' },
          { accountId: acct['6820'], direction: 'CREDIT', amount: '100000' },
        ],
      });
    expect(into.status).toBe(409);
    expect(into.body.message).toMatch(/G-3: November 2026 is locked/);
    await expect(
      w.prisma.$executeRaw`UPDATE journal_entries SET description = 'Changed' WHERE id = ${billId}`,
    ).rejects.toThrow(/G-2/);
    await expect(
      w.prisma.$executeRaw`UPDATE journal_lines SET amount = 1 WHERE journal_entry_id = ${billId}`,
    ).rejects.toThrow(/G-2/);
    const line = await w.prisma.journalLine.findFirstOrThrow({ where: { journalEntryId: billId } });
    await expect(
      w.prisma.$executeRaw`DELETE FROM journal_lines WHERE id = ${line.id}`,
    ).rejects.toThrow(/G-2/);
    // Turning it back again into November is refused too: it was turned back once.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/journals/${billId}/reverse`)
          .set(as(irene))
          .send({ date: '2026-12-10' })
      ).status,
    ).toBe(409);
    await tbOn('2026-12-10');
    // The numbers run without a gap: the opening, the bill, its turning back, the right one.
    const entries = await w.prisma.journalEntry.findMany({
      where: { legalEntityId: le },
      orderBy: { journalNumber: 'asc' },
    });
    expect(entries.map((e) => e.journalNumber)).toEqual([
      'JE-2026-27-000001',
      'JE-2026-27-000002',
      'JE-2026-27-000003',
      'JE-2026-27-000004',
    ]);
    expect(entries.map((e) => e.journalDate.toISOString().slice(0, 10))).toEqual([
      '2026-10-31',
      '2026-11-05',
      '2026-11-07',
      '2026-11-07',
    ]);
    // And the kept balances equal the lines.
    const check = await w.http().get('/api/accounting/balances/check').set(as(irene));
    expect(check.body).toMatchObject({ agree: true });
    printed.push(
      `Entries: ${entries.map((e) => `${e.journalNumber} ${e.journalDate.toISOString().slice(0, 10)} ${e.description}`).join(' | ')}`,
    );
  });
});
