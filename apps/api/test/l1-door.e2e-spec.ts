import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { ensureCompany } from '../src/common/money/bill-store';
import { postJournal } from '../src/modules/books/journal-door';

/**
 * L1 part 4: the one door. Done-when 3: twenty entries written at the same moment get twenty
 * numbers with no gap and no double; the same key twice makes one entry. Also: a refused post gives
 * its number back; turning back writes a second entry and the first never changes; a hand entry
 * above UGX 5,000,000 waits for the owner's yes; a document whose posting is refused is not posted.
 */
jest.setTimeout(300000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);
let w: T2World;
let v: Venue;
let accountant: P;
let owner: P;
let manager: P;
let le: string;
const acct: Record<string, string> = {};
const seqOf = (n: string) => Number(n.replace(/^.*-/, ''));

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'L1-DOOR');
  accountant = await v.person('Accountant', 'Irene');
  owner = await v.person('Owner', 'Joseph');
  manager = await v.person('Manager', 'Naomi');
  le = await ensureCompany(w.prisma as any, w.orgId, v.B);
  for (const a of await w.prisma.account.findMany({ where: { legalEntityId: le } }))
    acct[a.code] = a.id;
});

afterAll(async () => {
  await w?.app.close();
});

const repairs = (amount: string) => [
  { accountId: acct['6830'], direction: 'DEBIT' as const, amount },
  { accountId: acct['6820'], direction: 'CREDIT' as const, amount },
];

describe('Done-when 3: numbers and keys', () => {
  it('twenty entries at the same moment take twenty numbers: no gap, no double', async () => {
    // A year of its own (2031-32), so nothing else in the suite takes numbers in it.
    const out = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        w.prisma.$transaction(
          (tx) =>
            postJournal(tx, {
              orgId: w.orgId,
              legalEntityId: le,
              branchId: v.B,
              date: `2031-08-${String((i % 28) + 1).padStart(2, '0')}`,
              words: `Twenty at once, ${i}`,
              lines: repairs(String(1000 + i)),
              byHand: true,
              makerId: accountant.userId,
            }),
          { timeout: 120000 },
        ),
      ),
    );
    const nums = out.map((o) => o.entry.journalNumber);
    expect(new Set(nums).size).toBe(20);
    const ints = nums.map(seqOf).sort((a, b) => a - b);
    expect(ints).toEqual(Array.from({ length: 20 }, (_, i) => ints[0] + i));
    expect(nums.every((n) => n.startsWith('JE-2031-32-'))).toBe(true);
  });

  it('the same key twice, at the same moment, makes one entry', async () => {
    const key = `L1-KEY-${w.run}`;
    const out = await Promise.all(
      [0, 1, 2].map(() =>
        w.prisma.$transaction(
          (tx) =>
            postJournal(tx, {
              orgId: w.orgId,
              legalEntityId: le,
              branchId: v.B,
              date: '2031-09-01',
              words: 'Pressed three times',
              lines: repairs('5000'),
              byHand: true,
              makerId: accountant.userId,
              eventKey: key,
            }),
          { timeout: 120000 },
        ),
      ),
    );
    expect(new Set(out.map((o) => o.entry.id)).size).toBe(1);
    expect(out.filter((o) => !o.again)).toHaveLength(1);
    expect(await w.prisma.journalEntry.count({ where: { eventKey: key } })).toBe(1);
    // Through the route: the same key, one entry.
    const body = {
      journalDate: '2031-09-02',
      description: 'Pressed twice',
      key: `R-${w.run}`,
      lines: repairs('6000'),
    };
    const a = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send(body);
    const b = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send(body);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(b.body.id).toBe(a.body.id);
    expect(b.body.again).toBe(true);
  });

  it('a post refused by a locked month gives its number back: the next one has no gap', async () => {
    const first = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({ journalDate: '2031-10-05', description: 'Before', lines: repairs('7000') });
    expect(first.status).toBe(201);
    const nov = await w.prisma.fiscalPeriod.findFirstOrThrow({
      where: { legalEntityId: le, startsOn: new Date('2031-11-01') },
    });
    // 201, or 409 when a run before this one on the same database locked it already.
    expect([201, 409]).toContain(
      (
        await w
          .http()
          .post(`/api/accounting/months/${nov.id}/lock`)
          .set(v.as(accountant.token))
          .send({})
      ).status,
    );
    const refused = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({
        journalDate: '2031-11-05',
        description: 'Into a locked month',
        lines: repairs('7000'),
      });
    expect(refused.status).toBe(409);
    expect(refused.body.message).toMatch(/G-3: November 2031 is locked/);
    const next = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({ journalDate: '2031-10-06', description: 'After', lines: repairs('7000') });
    expect(next.status).toBe(201);
    expect(seqOf(next.body.journalNumber)).toBe(seqOf(first.body.journalNumber) + 1);
  });
});

describe("Part 4: turning back, the owner's yes, and nobody else writes", () => {
  it('turning back writes a second entry pointing at the first; the first never changes', async () => {
    const a = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({
        journalDate: '2031-12-01',
        description: 'To be turned back',
        lines: repairs('8000'),
      });
    expect(a.status).toBe(201);
    const before = await w.prisma.journalEntry.findUniqueOrThrow({ where: { id: a.body.id } });
    const r = await w
      .http()
      .post(`/api/accounting/journals/${a.body.id}/reverse`)
      .set(v.as(accountant.token))
      .send({ reason: 'Wrong account', date: '2031-12-02' });
    expect(r.status).toBe(201);
    expect(r.body.reversedFromId).toBe(a.body.id);
    expect(
      r.body.lines.map((l: any) => [l.account.code, l.direction, D(l.amount).toFixed(0)]),
    ).toEqual([
      ['6830', 'CREDIT', '8000'],
      ['6820', 'DEBIT', '8000'],
    ]);
    const after = await w.prisma.journalEntry.findUniqueOrThrow({ where: { id: a.body.id } });
    expect(after).toEqual(before);
    // It reads back as reversed, from the entry that points at it.
    const read = await w
      .http()
      .get(`/api/accounting/journals/${a.body.id}`)
      .set(v.as(accountant.token));
    expect(read.body).toMatchObject({
      status: 'REVERSED',
      storedStatus: 'POSTED',
      reversedBy: { id: r.body.id },
    });
    // Twice: refused.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/journals/${a.body.id}/reverse`)
          .set(v.as(accountant.token))
          .send({})
      ).status,
    ).toBe(409);
    // The turning-back can itself be turned back.
    const rr = await w
      .http()
      .post(`/api/accounting/journals/${r.body.id}/reverse`)
      .set(v.as(accountant.token))
      .send({ date: '2031-12-03' });
    expect(rr.status).toBe(201);
  });

  it('a hand entry above UGX 5,000,000 waits for the owner, who is never the one who wrote it', async () => {
    const big = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({ journalDate: '2032-01-10', description: 'A big repair', lines: repairs('5000001') });
    expect(big.status).toBe(201);
    expect(big.body).toMatchObject({ status: 'DRAFT', waitsForYes: true });
    expect(big.body.journalNumber).toMatch(/^DRAFT-/);
    // Exactly 5,000,000 posts at once.
    const at = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({ journalDate: '2032-01-10', description: 'At the limit', lines: repairs('5000000') });
    expect(at.body.status).toBe('POSTED');
    // The accountant cannot say yes; the manager has no key; the owner can.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/journals/${big.body.id}/approve`)
          .set(v.as(accountant.token))
          .send({})
      ).status,
    ).toBe(403);
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/journals/${big.body.id}/approve`)
          .set(v.as(manager.token))
          .send({})
      ).status,
    ).toBe(403);
    const yes = await w
      .http()
      .post(`/api/accounting/journals/${big.body.id}/approve`)
      .set(v.as(owner.token))
      .send({});
    expect(yes.status).toBe(201);
    expect(yes.body).toMatchObject({
      status: 'POSTED',
      approvedById: owner.userId,
      makerId: accountant.userId,
    });
    expect(yes.body.journalNumber).toMatch(/^JE-2031-32-/);
  });

  it('the owner writes by hand only as done alone; the accountant copies and writes an estimate that turns back on the 1st', async () => {
    const body = {
      journalDate: '2032-02-10',
      description: 'Not mine to write',
      lines: repairs('1000'),
    };
    // T16B (V3-105, D8): the manager writes in the books now, so he is no longer tried as one
    // who may not; t16b-part1 proves him posting and turning back.
    // T19 0e (RS5, V3-100): the owner holds every right again; what he writes in the books
    // without the accountant's role is marked as done alone, and lands on his list.
    const byOwner = await w.http().post('/api/accounting/journals').set(v.as(owner.token)).send(body);
    expect([byOwner.status, byOwner.body.ownerActedAlone]).toEqual([201, true]);
    const est = await w
      .http()
      .post('/api/accounting/journals/turning-back')
      .set(v.as(accountant.token))
      .send({
        journalDate: '2032-02-29',
        description: 'Power for February, estimated',
        lines: [
          { accountId: acct['6410'], direction: 'DEBIT', amount: '3000000' },
          { accountId: acct['2030'], direction: 'CREDIT', amount: '3000000' },
        ],
      });
    expect(est.status).toBe(201);
    expect(est.body.back.journalDate.slice(0, 10)).toBe('2032-03-01');
    expect(est.body.back.reversedFromId).toBe(est.body.first.id);
    const copy = await w
      .http()
      .post(`/api/accounting/journals/${est.body.first.id}/copy`)
      .set(v.as(accountant.token))
      .send({});
    expect(copy.status).toBe(201);
    expect(copy.body.status).toBe('DRAFT');
    const posted = await w
      .http()
      .post(`/api/accounting/journals/${copy.body.id}/post`)
      .set(v.as(accountant.token))
      .send({});
    expect(posted.status).toBe(201);
    expect(posted.body.status).toBe('POSTED');
  });
});

describe('B-COA-006: merging two accounts that mean the same', () => {
  it('moves the balance by one entry, leaves the old lines where they are, and rests the old account', async () => {
    const put = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({
        journalDate: '2032-05-03',
        description: 'Napkins booked as cleaning',
        lines: [
          { accountId: acct['6330'], direction: 'DEBIT', amount: '45000' },
          { accountId: acct['6820'], direction: 'CREDIT', amount: '45000' },
        ],
      });
    expect(put.status).toBe(201);
    const oldLines = await w.prisma.journalLine.count({ where: { accountId: acct['6330'] } });
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/accounts/${acct['6330']}/merge`)
          .set(v.as(accountant.token))
          .send({ intoId: acct['6325'] })
      ).status,
    ).toBe(400);
    const m = await w
      .http()
      .post(`/api/accounting/accounts/${acct['6330']}/merge`)
      .set(v.as(accountant.token))
      .send({ intoId: acct['6325'], sure: true });
    expect(m.status).toBe(201);
    expect(m.body.merged).toMatchObject({ mergedIntoId: acct['6325'] });
    expect(m.body.merged.archivedAt).not.toBeNull();
    const net = (
      await w.prisma.$queryRaw<{ n: string }[]>`
      SELECT COALESCE(sum(debit) - sum(credit), 0)::text AS n FROM account_balances WHERE account_id = ${acct['6330']}`
    )[0].n;
    expect(Number(net)).toBe(0);
    expect(await w.prisma.journalLine.count({ where: { accountId: acct['6330'] } })).toBe(
      oldLines + 1,
    );
    // It takes no more lines.
    const after = await w
      .http()
      .post('/api/accounting/journals')
      .set(v.as(accountant.token))
      .send({
        journalDate: '2032-05-04',
        description: 'Into the merged account',
        lines: [
          { accountId: acct['6330'], direction: 'DEBIT', amount: '1000' },
          { accountId: acct['6820'], direction: 'CREDIT', amount: '1000' },
        ],
      });
    expect(after.status).toBe(409);
    expect(after.body.message).toMatch(/G-4: account 6330 is put away/);
  });
});

describe('Part 4: a document whose posting is refused is not marked as posted', () => {
  it('a customer receipt dated in a locked month stays PENDING with no journal; in an open month it posts', async () => {
    const acc = await w
      .http()
      .post('/api/accounting/ar/accounts')
      .set(v.as(accountant.token))
      .send({ name: `L1 Fictional Client ${w.run}`, code: `L1-C-${w.run}`, type: 'CORPORATE' });
    expect(acc.status).toBe(201);
    const inv = await w
      .http()
      .post('/api/accounting/ar/invoices')
      .set(v.as(accountant.token))
      .send({
        customerAccountId: acc.body.id,
        invoiceDate: '2032-03-01',
        dueDate: '2032-04-01',
        currencyCode: 'UGX',
        sourceType: 'DIRECT_BILL',
        lines: [{ description: 'Private hire', quantity: 1, unitPrice: '500000', taxRate: 0 }],
      });
    expect(inv.status).toBe(201);
    const apr = await w
      .http()
      .post('/api/accounting/years')
      .set(v.as(accountant.token))
      .send({ day: '2032-04-05' });
    const april = apr.body.year.periods.find((p: any) => p.startsOn.slice(0, 10) === '2032-04-01');
    // 201, or 409 when a run before this one on the same database locked it already.
    expect([201, 409]).toContain(
      (
        await w
          .http()
          .post(`/api/accounting/months/${april.id}/lock`)
          .set(v.as(accountant.token))
          .send({})
      ).status,
    );
    expect(
      (await w.prisma.fiscalPeriod.findUniqueOrThrow({ where: { id: april.id } })).status,
    ).toBe('LOCKED');
    const rc = await w
      .http()
      .post('/api/accounting/ar/receipts')
      .set(v.as(accountant.token))
      .send({
        customerAccountId: acc.body.id,
        receiptDate: '2032-04-05',
        amount: '200000',
        paymentMethod: 'BANK_TRANSFER',
        currencyCode: 'UGX',
        allocations: [{ invoiceId: inv.body.id, amount: '200000' }],
      });
    expect(rc.status).toBe(201);
    const stored = await w.prisma.arReceipt.findUniqueOrThrow({ where: { id: rc.body.id } });
    expect(stored).toMatchObject({ status: 'PENDING', journalEntryId: null });
    const failed = await w.prisma.auditLog.findFirst({
      where: { action: 'AR_RECEIPT_GL_POSTING_FAILED', entityId: rc.body.id },
    });
    expect(String((failed?.metadata as any)?.error)).toMatch(/G-3: April 2032 is locked/);
    // In an open month: posted, with its journal (Dr bank, Cr customers who pay later).
    const ok = await w
      .http()
      .post('/api/accounting/ar/receipts')
      .set(v.as(accountant.token))
      .send({
        customerAccountId: acc.body.id,
        receiptDate: '2032-03-20',
        amount: '100000',
        paymentMethod: 'BANK_TRANSFER',
        currencyCode: 'UGX',
        allocations: [{ invoiceId: inv.body.id, amount: '100000' }],
      });
    const posted = await w.prisma.arReceipt.findUniqueOrThrow({ where: { id: ok.body.id } });
    expect(posted.status).toBe('POSTED');
    const je = await w.prisma.journalEntry.findUniqueOrThrow({
      where: { id: posted.journalEntryId! },
      include: { lines: { include: { account: true }, orderBy: { lineNo: 'asc' } } },
    });
    expect(je.lines.map((l) => [l.account.code, l.direction, l.partyType])).toEqual([
      ['1210', 'DEBIT', null],
      ['1310', 'CREDIT', 'CUSTOMER'],
    ]);
    expect(je).toMatchObject({
      ruleKey: 'P-22b',
      byHand: false,
      legalEntityId: le,
      eventKey: `AR_RECEIPT:${ok.body.id}`,
    });
    // Its journal is turned back only by undoing the receipt, never by the hand route.
    const rev = await w
      .http()
      .post(`/api/accounting/journals/${je.id}/reverse`)
      .set(v.as(accountant.token))
      .send({ date: '2032-03-21' });
    expect(rev.status).toBe(409);
    expect(rev.body.message?.code ?? rev.body.code).toBe('TURNED_BACK_BY_ITS_PAPER');
    // And a control account is not merged by hand.
    const m = await w
      .http()
      .post(`/api/accounting/accounts/${acct['1310']}/merge`)
      .set(v.as(accountant.token))
      .send({ intoId: acct['1330'], sure: true });
    expect(m.status).toBe(409);
    expect(m.body.message).toMatch(/written by its own ledger/);
  });
});
