import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';

/**
 * L1 part 6: the first day. Opening balances written as one entry on a day before the first,
 * checked (both sides, and each list against its account), accepted by a second person. Typed, or
 * read from a CSV file with a preview that says what is wrong line by line.
 */
jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let irene: P;
let grace: P;
let naomi: P;
let branchId: string;

beforeAll(async () => {
  w = await bootWorld();
  const org = await w.prisma.organization.create({
    data: { name: `L1 Opening ${w.run}`, slug: `l1-opening-${w.run}` } as any,
  });
  branchId = (
    await w.prisma.branch.create({
      data: { organizationId: org.id, name: `L1 Opening ${w.run}` } as any,
    })
  ).id;
  v = await freshVenue(w, 'L1-OPEN');
  irene = await v.person('Accountant', 'Irene');
  grace = await v.person('Accountant', 'Grace');
  naomi = await v.person('Manager', 'Naomi');
  for (const p of [irene, grace, naomi]) {
    const m = await w.prisma.membership.findFirstOrThrow({ where: { userId: p.userId } });
    await w.prisma.membership.create({
      data: { userId: p.userId, organizationId: org.id, branchId, roleId: m.roleId },
    });
  }
});

afterAll(async () => {
  await w?.app.close();
});

const as = (p: P) => ({ Authorization: `Bearer ${p.token}`, 'X-Branch-Id': branchId });

describe('Part 6: the first day', () => {
  let goodId: string;

  it('a CSV file with mistakes: the preview says what is wrong, line by line, and it cannot be accepted', async () => {
    const csv = [
      'kind,account,side,amount,party,reference',
      'BALANCE,1210,DEBIT,"20,000,000",,Bank',
      'BALANCE,9999,DEBIT,1000,,No such account',
      'BALANCE,1020,DEBIT,500.50,,Cents',
      'BALANCE,2010,SIDEWAYS,3000000,,',
      'OPEN_SUPPLIER_INVOICE,,,2000000,,No supplier named',
      'BALANCE,3010,CREDIT,17000000,,',
    ].join('\n');
    const r = await w
      .http()
      .post('/api/accounting/opening-balances/import')
      .set(as(irene))
      .send({ asAt: '2026-06-30', csv, fileName: 'opening.csv' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ source: 'FILE', ready: false, lineProblems: 4 });
    const p = Object.fromEntries(r.body.rows.map((x: any) => [x.lineNo, x.problem]));
    expect(p[1]).toBeNull(); // "20,000,000" is read as 20000000
    expect(p[2]).toMatch(/no account "9999"/);
    expect(p[3]).toMatch(/shillings are whole/);
    expect(p[4]).toMatch(/side "SIDEWAYS"/);
    expect(p[5]).toMatch(/names whose it is/);
    expect(p[6]).toBeNull();
    expect(r.body.wrong.join(' | ')).toMatch(/both sides are equal/);
    const no = await w
      .http()
      .post(`/api/accounting/opening-balances/${r.body.id}/accept`)
      .set(as(grace))
      .send({});
    expect(no.status).toBe(409);
    expect(no.body.message.code ?? no.body.code).toBe('OPENING_NOT_READY');
    // Dropped, with a reason; it stays, dropped, and never changes.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/opening-balances/${r.body.id}/drop`)
          .set(as(irene))
          .send({})
      ).status,
    ).toBe(400);
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/opening-balances/${r.body.id}/drop`)
          .set(as(irene))
          .send({ reason: 'A wrong file' })
      ).status,
    ).toBe(201);
    await expect(
      w.prisma.$executeRaw`UPDATE move_ins SET dropped_why = 'x' WHERE id = ${r.body.id}`,
    ).rejects.toThrow(/never changes/);
  });

  it('a list that does not add up to its account is named', async () => {
    const r = await w
      .http()
      .post('/api/accounting/opening-balances')
      .set(as(irene))
      .send({
        asAt: '2026-06-30',
        rows: [
          { account: '1210', side: 'DEBIT', amount: '20000000' },
          { account: '2010', side: 'CREDIT', amount: '3000000' },
          { kind: 'OPEN_SUPPLIER_INVOICE', amount: '2000000', party: 'Fictional Meats Ltd' },
          { account: '3010', side: 'CREDIT', amount: '17000000' },
        ],
      });
    expect(r.body.ready).toBe(false);
    expect(r.body.lineProblems).toBe(0);
    expect(r.body.wrong).toEqual([
      'the list of suppliers we owe (2000000) does not equal account 2010 (3000000)',
    ]);
  });

  it('typed right: the one who wrote it cannot accept it, a second accountant does; one opening entry, the day before the first day', async () => {
    const r = await w
      .http()
      .post('/api/accounting/opening-balances')
      .set(as(irene))
      .send({
        asAt: '2026-06-30',
        rows: [
          { account: '1210', side: 'DEBIT', amount: '20000000' },
          { account: '1310', side: 'DEBIT', amount: '1500000' },
          {
            kind: 'OPEN_CUSTOMER_INVOICE',
            amount: '1500000',
            party: 'Fictional Events Co',
            reference: 'INV-0091',
          },
          { account: '2010', side: 'CREDIT', amount: '3000000' },
          { kind: 'OPEN_SUPPLIER_INVOICE', amount: '3000000', party: 'Fictional Meats Ltd' },
          { account: '3010', side: 'CREDIT', amount: '18500000' },
        ],
      });
    expect(r.body).toMatchObject({ ready: true, wrong: [] });
    goodId = r.body.id;
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/opening-balances/${goodId}/accept`)
          .set(as(naomi))
          .send({})
      ).status,
    ).toBe(403);
    const self = await w
      .http()
      .post(`/api/accounting/opening-balances/${goodId}/accept`)
      .set(as(irene))
      .send({});
    expect(self.status).toBe(403);
    expect(self.body.message?.code ?? self.body.code).toBe('SAME_PERSON');
    const ok = await w
      .http()
      .post(`/api/accounting/opening-balances/${goodId}/accept`)
      .set(as(grace))
      .send({});
    expect(ok.status).toBe(201);
    expect(ok.body.entry).toMatchObject({
      kind: 'OPENING',
      ruleKey: 'P-82',
      makerId: irene.userId,
      approvedById: grace.userId,
    });
    expect(ok.body.entry.journalDate.slice(0, 10)).toBe('2026-06-30');
    expect(ok.body.entry.lines).toHaveLength(4);
    const tb = await w.http().get('/api/accounting/trial-balance?asAt=2026-06-30').set(as(naomi));
    expect(tb.body).toMatchObject({ level: true, totalDebit: '21500000.00' });
    // Accepted: frozen, and a second accept is refused.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/opening-balances/${goodId}/accept`)
          .set(as(grace))
          .send({})
      ).status,
    ).toBe(409);
    await expect(
      w.prisma.$executeRaw`UPDATE move_in_rows SET amount = 1 WHERE move_in_id = ${goodId}`,
    ).rejects.toThrow(/never changes/);
  });

  it('after it: a second opening is refused, and nothing but the opening is dated before the first day', async () => {
    const again = await w
      .http()
      .post('/api/accounting/opening-balances')
      .set(as(irene))
      .send({
        asAt: '2026-06-30',
        rows: [
          { account: '1210', side: 'DEBIT', amount: '1' },
          { account: '3010', side: 'CREDIT', amount: '1' },
        ],
      });
    expect(again.body.ready).toBe(false);
    expect(again.body.wrong).toContain('this company already has its accepted opening');
    const early = await w
      .http()
      .post('/api/accounting/journals')
      .set(as(irene))
      .send({
        journalDate: '2026-06-15',
        description: 'Before the first day',
        lines: [
          {
            accountId: (
              await w.prisma.account.findFirstOrThrow({
                where: { code: '6830', legalEntity: { branches: { some: { id: branchId } } } },
              })
            ).id,
            direction: 'DEBIT',
            amount: '1000',
          },
          {
            accountId: (
              await w.prisma.account.findFirstOrThrow({
                where: { code: '6820', legalEntity: { branches: { some: { id: branchId } } } },
              })
            ).id,
            direction: 'CREDIT',
            amount: '1000',
          },
        ],
      });
    expect(early.status).toBe(409);
    expect(early.body.message).toMatch(/G-3: the books of this company start on 2026-07-01/);
  });
});
