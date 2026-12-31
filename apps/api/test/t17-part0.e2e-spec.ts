import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { ensureCompany } from '../src/common/money/bill-store';
import { postJournal } from '../src/modules/books/journal-door';

/**
 * T17 part 0: four repairs on top of L1, each seen red first (Done-when 9).
 *  a. Turning back an entry above UGX 5,000,000 needs the owner's yes, as writing it did.
 *  b. A hand entry names no paper of ours: `sourceKey` from the caller is refused.
 *  c. A person who is both Owner and Accountant writes 6,000,000: it goes through, marked "owner
 *     acted alone" on the trail, with no approver written (G-10 stays as it is).
 *  d. An entry, a month or a first day that waits for a second person raises an alert to those who
 *     may answer, and the alert closes itself when it is answered.
 */
jest.setTimeout(300000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);
let w: T2World;
let v: Venue;
let accountant: P;
let owner: P;
let both: P; // Owner and Accountant in one person
let le: string;
const acct: Record<string, string> = {};

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T17-P0');
  accountant = await v.person('Accountant', 'Irene');
  owner = await v.person('Owner', 'Joseph');
  both = await v.person('Owner', 'Grace');
  const acc = await w.prisma.role.findFirstOrThrow({ where: { name: 'Accountant', orgId: null } });
  await w.prisma.userRole.create({ data: { userId: both.userId, roleId: acc.id } });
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
const write = (p: P, body: Record<string, unknown>) =>
  w.http().post('/api/accounting/journals').set(v.as(p.token)).send(body);
const openAlerts = (kind: string, subjectId: string) =>
  w.prisma.staffAlert.findMany({
    where: { branchId: v.B, kind: kind as any, subjectId, state: 'OPEN' },
  });

describe('T17 part 0: four repairs', () => {
  it("a. turning back an entry above UGX 5,000,000 waits for the owner's yes", async () => {
    const big = await write(accountant, {
      journalDate: '2033-03-10',
      description: 'A big repair',
      lines: repairs('6000000'),
    });
    expect(big.body.waitsForYes).toBe(true);
    const yes = await w
      .http()
      .post(`/api/accounting/journals/${big.body.id}/approve`)
      .set(v.as(owner.token))
      .send({});
    expect(yes.body.status).toBe('POSTED');
    // The accountant turns it back: it must not post on her word alone.
    const back = await w
      .http()
      .post(`/api/accounting/journals/${big.body.id}/reverse`)
      .set(v.as(accountant.token))
      .send({ reason: 'Wrong month', date: '2033-03-11' });
    expect(back.status).toBe(201);
    expect(back.body).toMatchObject({ status: 'DRAFT', waitsForYes: true });
    // The first entry still reads as posted, not reversed, while the turning-back waits.
    const read = await w
      .http()
      .get(`/api/accounting/journals/${big.body.id}`)
      .set(v.as(accountant.token));
    expect(read.body.status).toBe('POSTED');
    // She cannot say yes to her own; the owner can.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/journals/${back.body.id}/approve`)
          .set(v.as(accountant.token))
          .send({})
      ).status,
    ).toBe(403);
    const ok = await w
      .http()
      .post(`/api/accounting/journals/${back.body.id}/approve`)
      .set(v.as(owner.token))
      .send({});
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({
      status: 'POSTED',
      approvedById: owner.userId,
      reversedFromId: big.body.id,
    });
    const after = await w
      .http()
      .get(`/api/accounting/journals/${big.body.id}`)
      .set(v.as(accountant.token));
    expect(after.body.status).toBe('REVERSED');
    // At or under the limit it still posts at once.
    const small = await write(accountant, {
      journalDate: '2033-03-12',
      description: 'A small repair',
      lines: repairs('5000000'),
    });
    const sback = await w
      .http()
      .post(`/api/accounting/journals/${small.body.id}/reverse`)
      .set(v.as(accountant.token))
      .send({ date: '2033-03-12' });
    expect(sback.body.status).toBe('POSTED');
  });

  it('b. a hand entry that names a paper of ours is refused', async () => {
    const before = await w.prisma.journalEntry.count({ where: { legalEntityId: le } });
    const r = await write(accountant, {
      journalDate: '2033-04-02',
      description: 'Pretends to be a supplier payment',
      sourceKey: 'AP_PAYMENT',
      lines: repairs('1000'),
    });
    expect(r.status).toBe(400);
    expect(String(r.body.message)).toMatch(/names no paper/);
    const r2 = await write(accountant, {
      journalDate: '2033-04-02',
      description: 'Names a document',
      sourceDocumentId: 'doc-1',
      lines: repairs('1000'),
    });
    expect(r2.status).toBe(400);
    expect(await w.prisma.journalEntry.count({ where: { legalEntityId: le } })).toBe(before);
  });

  it('c. the owner who is also the accountant writes 6,000,000: it posts, marked "owner acted alone"', async () => {
    const r = await write(both, {
      journalDate: '2033-05-06',
      description: "The owner's own repair",
      lines: repairs('6000000'),
    });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ status: 'POSTED', makerId: both.userId, approvedById: null });
    expect(r.body.ownerActedAlone).toBe(true);
    const trail = await w.prisma.auditLog.findFirstOrThrow({
      where: { entityType: 'JournalEntry', entityId: r.body.id, action: 'JOURNAL_CREATED' },
    });
    expect((trail.metadata as any).ownerActedAlone).toBe(true);
    // G-10 is as it was: maker = approver is still refused in SQL.
    await expect(
      w.prisma.$executeRawUnsafe(
        `UPDATE journal_entries SET approved_by_id = maker_id WHERE id = '${r.body.id}'`,
      ),
    ).rejects.toThrow();
    // She turns it back alone too: the same rule.
    const back = await w
      .http()
      .post(`/api/accounting/journals/${r.body.id}/reverse`)
      .set(v.as(both.token))
      .send({ date: '2033-05-07' });
    expect(back.body).toMatchObject({ status: 'POSTED', ownerActedAlone: true });
    // An accountant who is not the owner still waits.
    const plain = await write(accountant, {
      journalDate: '2033-05-06',
      description: 'Not the owner',
      lines: repairs('6000000'),
    });
    expect(plain.body.waitsForYes).toBe(true);
    expect(D(plain.body.totalDebit).toFixed(0)).toBe('6000000');
  });

  it('d. a wait for a second person raises an alert to those who may answer; the answer closes it', async () => {
    // An entry above the limit: the owner is told.
    const big = await write(accountant, {
      journalDate: '2033-06-01',
      description: 'Waits for the owner',
      lines: repairs('7000000'),
    });
    let open = await openAlerts('BOOKS_WAITS_FOR_YES', big.body.id);
    expect(open).toHaveLength(1);
    const ownerSees = await w.http().get('/api/alerts/needs-you').set(v.as(owner.token));
    expect(JSON.stringify(ownerSees.body)).toContain(big.body.id);
    await w
      .http()
      .post(`/api/accounting/journals/${big.body.id}/approve`)
      .set(v.as(owner.token))
      .send({});
    open = await openAlerts('BOOKS_WAITS_FOR_YES', big.body.id);
    expect(open).toHaveLength(0);

    // A month asked to be opened again: those who may open it are told.
    const yr = await w
      .http()
      .post('/api/accounting/years')
      .set(v.as(accountant.token))
      .send({ day: '2034-02-01' });
    expect([200, 201]).toContain(yr.status);
    const month = await w.prisma.fiscalPeriod.findFirstOrThrow({
      where: {
        legalEntityId: le,
        startsAt: { lte: new Date('2034-02-01T00:00:00Z') },
        endsAt: { gt: new Date('2034-02-01T00:00:00Z') },
      },
    });
    const lock = await w
      .http()
      .post(`/api/accounting/months/${month.id}/lock`)
      .set(v.as(accountant.token))
      .send({ reason: 'Month closed' });
    expect([200, 201]).toContain(lock.status);
    const ask = await w
      .http()
      .post(`/api/accounting/months/${month.id}/reopen-requests`)
      .set(v.as(accountant.token))
      .send({ reason: 'A bill was missed' });
    expect([200, 201]).toContain(ask.status);
    open = await openAlerts('BOOKS_SECOND_PERSON', month.id);
    expect(open).toHaveLength(1);
    const re = await w
      .http()
      .post(`/api/accounting/months/${month.id}/reopen`)
      .set(v.as(owner.token))
      .send({});
    expect([200, 201]).toContain(re.status);
    expect(await openAlerts('BOOKS_SECOND_PERSON', month.id)).toHaveLength(0);

    // A first day written: it waits for a second person, who is told; dropping it closes it.
    const pick = (t: 'ASSET' | 'EQUITY') =>
      w.prisma.account.findFirstOrThrow({
        where: { legalEntityId: le, accountType: t, allowManualPosting: true, archivedAt: null },
        orderBy: { code: 'asc' },
      });
    const [asset, equity] = [await pick('ASSET'), await pick('EQUITY')];
    const first = await w
      .http()
      .post('/api/accounting/opening-balances')
      .set(v.as(accountant.token))
      .send({
        asAt: '2034-01-31',
        rows: [
          { kind: 'BALANCE', account: asset.code, side: 'DEBIT', amount: '100000' },
          { kind: 'BALANCE', account: equity.code, side: 'CREDIT', amount: '100000' },
        ],
      });
    expect([200, 201]).toContain(first.status);
    open = await openAlerts('BOOKS_SECOND_PERSON', first.body.id);
    expect(open).toHaveLength(1);
    const accSees = await w.http().get('/api/alerts/needs-you').set(v.as(owner.token));
    expect(JSON.stringify(accSees.body)).toContain(first.body.id);
    const drop = await w
      .http()
      .post(`/api/accounting/opening-balances/${first.body.id}/drop`)
      .set(v.as(accountant.token))
      .send({ reason: 'Written for the test of the alert' });
    expect([200, 201]).toContain(drop.status);
    expect(await openAlerts('BOOKS_SECOND_PERSON', first.body.id)).toHaveLength(0);
  });

  it("e. a rule's entry turned back above the limit is not posted round the yes; the owner's no closes it and lets go", async () => {
    // A rule's entry (not by hand) above the limit, written through the door.
    const rule = await w.prisma.$transaction((tx) =>
      postJournal(tx as any, {
        orgId: w.orgId,
        legalEntityId: le,
        branchId: v.B,
        date: '2033-08-05',
        words: 'A rule of the test',
        byHand: false,
        ruleKey: 'T17-TEST',
        makerId: null,
        kind: 'ADJUSTING',
        eventKey: `T17P0E:${Date.now()}`,
        lines: repairs('8000000'),
      }),
    );
    const back = await w
      .http()
      .post(`/api/accounting/journals/${rule.entry.id}/reverse`)
      .set(v.as(accountant.token))
      .send({ reason: 'Wrong month', date: '2033-08-06' });
    expect(back.status).toBe(201);
    expect(back.body).toMatchObject({ status: 'DRAFT', waitsForYes: true });
    // The accountant cannot post it round the owner.
    const round = await w
      .http()
      .post(`/api/accounting/journals/${back.body.id}/post`)
      .set(v.as(accountant.token))
      .send({});
    expect(round.status).toBe(409);
    expect((await w.prisma.journalEntry.findUniqueOrThrow({ where: { id: back.body.id } })).status).toBe('DRAFT');
    // The owner says no, with a reason: the alert closes, the draft stays and never posts.
    expect(await openAlerts('BOOKS_WAITS_FOR_YES', back.body.id)).toHaveLength(1);
    const no = await w
      .http()
      .post(`/api/accounting/journals/${back.body.id}/decline`)
      .set(v.as(owner.token))
      .send({ reason: 'It was the right month' });
    expect(no.status).toBe(201);
    expect(await openAlerts('BOOKS_WAITS_FOR_YES', back.body.id)).toHaveLength(0);
    const kept = await w.prisma.journalEntry.findUniqueOrThrow({ where: { id: back.body.id } });
    expect(kept).toMatchObject({ status: 'DRAFT', declinedById: owner.userId, reversedFromId: null });
    const again = await w
      .http()
      .post(`/api/accounting/journals/${back.body.id}/post`)
      .set(v.as(accountant.token))
      .send({});
    expect(again.status).toBe(409);
    // The first entry is still posted, and may be turned back another day (asked again).
    const read = await w.http().get(`/api/accounting/journals/${rule.entry.id}`).set(v.as(owner.token));
    expect(read.body.status).toBe('POSTED');
    const second = await w
      .http()
      .post(`/api/accounting/journals/${rule.entry.id}/reverse`)
      .set(v.as(accountant.token))
      .send({ reason: 'Asked again', date: '2033-08-07' });
    expect(second.body).toMatchObject({ status: 'DRAFT', waitsForYes: true });
    // The one who wrote it does not say no to it either: the database refuses it as for the yes.
    await expect(
      w.prisma.$executeRawUnsafe(
        `UPDATE journal_entries SET declined_at = now(), declined_by_id = maker_id, declined_why = 'mine' WHERE id = $1`,
        second.body.id,
      ),
    ).rejects.toThrow(/journal_entries_declined_by_another/);
  });
});
