import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { ensureCompany } from '../src/common/money/bill-store';

/**
 * L1 part 1: the chart. Every company gets the 222 accounts of books/chart_of_accounts.csv and
 * 6325, with type, normal side, sub-ledger, who may write by hand, tax code and statement lines,
 * when it is made, whichever way it is made. An account in use is renamed or rested, never
 * deleted; its type is frozen once it has a line. Old accounts are mapped and rested.
 */
jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let accountant: P;
let manager: P;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'L1-CHART');
  accountant = await v.person('Accountant', 'Irene');
  manager = await v.person('Manager', 'Naomi');
});

afterAll(async () => {
  await w?.app.close();
});

/** A new organisation with one branch, made the way the app makes one. */
async function newOrg(label: string) {
  const org = await w.prisma.organization.create({
    data: { name: `L1 ${label} ${w.run}`, slug: `l1-${label.toLowerCase()}-${w.run}` } as any,
  });
  const branch = await w.prisma.branch.create({
    data: { organizationId: org.id, name: `L1 ${label} ${w.run}` } as any,
  });
  return { orgId: org.id, branchId: branch.id };
}

describe('Part 1: every company has the chart from birth', () => {
  it('a company made by ensureCompany gets 223 accounts, typed and sided as the CSV says', async () => {
    const o = await newOrg('BIRTH');
    const le = await ensureCompany(w.prisma as any, o.orgId, o.branchId);
    const accts = await w.prisma.account.findMany({ where: { legalEntityId: le } });
    expect(accts).toHaveLength(223);
    const by = (k: (a: (typeof accts)[number]) => string) =>
      accts.reduce<Record<string, number>>((m, a) => ((m[k(a)] = (m[k(a)] ?? 0) + 1), m), {});
    expect(by((a) => a.accountType)).toEqual({
      ASSET: 70,
      LIABILITY: 35,
      EQUITY: 7,
      REVENUE: 25,
      EXPENSE: 86,
    });
    expect(by((a) => String(a.normalSide))).toEqual({ DEBIT: 150, CREDIT: 73 });
    // 156 of the CSV's 222 are "system only"; 6325 is open to the accountant.
    expect(accts.filter((a) => !a.allowManualPosting)).toHaveLength(156);
    const supplies = accts.find((a) => a.code === '6325')!;
    expect(supplies).toMatchObject({
      name: 'Kitchen and bar supplies used',
      accountType: 'EXPENSE',
      normalSide: 'DEBIT',
      allowManualPosting: true,
    });
    // 1919 is an asset that grows on the credit side: stored, not guessed.
    expect(accts.find((a) => a.code === '1919')).toMatchObject({
      accountType: 'ASSET',
      normalSide: 'CREDIT',
    });
    // The sub-ledger, the statement lines and the tax key travel with it.
    expect(accts.find((a) => a.code === '2010')).toMatchObject({
      subLedger: 'Supplier',
      balanceLine: 'Trade and other payables',
      role: 'AP_CONTROL',
      allowManualPosting: false,
    });
    const food = accts.find((a) => a.code === '4010')!;
    expect(food.taxKey).toBe('OUT18');
    const std = await w.prisma.taxCode.findFirstOrThrow({
      where: { legalEntityId: le, code: 'OUT-STD' },
    });
    expect(food.defaultTaxCodeId).toBe(std.id);
    expect(food.statutoryLine).toBe('Revenue');
  });

  it('a company inserted by hand in SQL gets it too, and the ready list adds nothing twice', async () => {
    const o = await newOrg('RAW');
    const id = `lel1raw${w.run}`;
    await w.prisma.$executeRaw`
      INSERT INTO legal_entities (id, org_id, legal_name, updated_at) VALUES (${id}, ${o.orgId}, 'Raw Company Ltd', CURRENT_TIMESTAMP)`;
    expect(await w.prisma.account.count({ where: { legalEntityId: id } })).toBe(223);
    const again = await w.prisma.$queryRaw<
      { n: number }[]
    >`SELECT l1_chart_for_company(${id}) AS n`;
    expect(Number(again[0].n)).toBe(0);
    // Through the route, for the company behind the request's branch.
    const r = await w
      .http()
      .post('/api/accounting/accounts/ready-list')
      .set(v.as(accountant.token))
      .send({});
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ added: 0, accounts: expect.any(Number) });
    expect(r.body.accounts).toBeGreaterThanOrEqual(223);
  });

  it('old accounts of an organisation are mapped onto the chart and rested when its company is made', async () => {
    const o = await newOrg('OLD');
    const old = await w.prisma.account.create({
      data: { orgId: o.orgId, code: '1010', name: 'Bank Account', accountType: 'ASSET' },
    });
    const custom = await w.prisma.account.create({
      data: { orgId: o.orgId, code: '1200', name: 'Our own meaning', accountType: 'ASSET' },
    });
    const le = await ensureCompany(w.prisma as any, o.orgId, o.branchId);
    const bank = await w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: le, code: '1210' },
    });
    const mapped = await w.prisma.account.findUniqueOrThrow({ where: { id: old.id } });
    expect(mapped.mergedIntoId).toBe(bank.id);
    expect(mapped.archivedAt).not.toBeNull();
    // Same number, another meaning: left alone.
    const left = await w.prisma.account.findUniqueOrThrow({ where: { id: custom.id } });
    expect(left.mergedIntoId).toBeNull();
    expect(left.archivedAt).toBeNull();
  });
});

describe('Part 1: renamed or rested, never deleted; the type frozen once it has a line', () => {
  it('the accountant renames and moves an account; the manager may too (T16B, V3-105)', async () => {
    const le = await ensureCompany(w.prisma as any, w.orgId, v.B);
    const a = await w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: le, code: '6998' },
    });
    const parent = await w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: le, code: '6990' },
    });
    // T16B (V3-105, D8): the manager holds the accounts' key now.
    const byManager = await w
      .http()
      .patch(`/api/accounting/accounts/${a.id}`)
      .set(v.as(manager.token))
      .send({ name: `Other costs (manager) ${w.run}` });
    expect(byManager.status).toBe(200);
    const r = await w
      .http()
      .patch(`/api/accounting/accounts/${a.id}`)
      .set(v.as(accountant.token))
      .send({ name: `Other costs ${w.run}`, parentAccountId: parent.id });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ name: `Other costs ${w.run}`, parentAccountId: parent.id });
    const back = await w
      .http()
      .patch(`/api/accounting/accounts/${a.id}`)
      .set(v.as(accountant.token))
      .send({ name: a.name });
    expect(back.status).toBe(200);
    const audit = await w.prisma.auditLog.findFirst({
      where: { action: 'ACCOUNT_EDITED', entityId: a.id },
      orderBy: { createdAt: 'desc' },
    });
    expect((audit?.metadata as any)?.before?.name).toBe(`Other costs ${w.run}`);
  });

  it('put away and brought back; a reason is needed', async () => {
    const le = await ensureCompany(w.prisma as any, w.orgId, v.B);
    const a = await w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: le, code: '6995' },
    });
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/accounts/${a.id}/put-away`)
          .set(v.as(accountant.token))
          .send({})
      ).status,
    ).toBe(400);
    const away = await w
      .http()
      .post(`/api/accounting/accounts/${a.id}/put-away`)
      .set(v.as(accountant.token))
      .send({ reason: 'We give nothing to charity' });
    expect(away.status).toBe(201);
    expect(away.body.archivedAt).not.toBeNull();
    const again = await w
      .http()
      .post(`/api/accounting/accounts/${a.id}/bring-back`)
      .set(v.as(accountant.token))
      .send({});
    expect(again.status).toBe(201);
    expect(again.body.archivedAt).toBeNull();
  });

  it('with a line: its type and number cannot change and it cannot be deleted (raw SQL, rolled back)', async () => {
    const le = await ensureCompany(w.prisma as any, w.orgId, v.B);
    const a = await w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: le, code: '6830' },
    });
    const b = await w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: le, code: '6820' },
    });
    const tryIt = async (sql: string) => {
      try {
        await w.prisma.$transaction(async (tx) => {
          const je = `jel1chart${Math.random().toString(36).slice(2, 10)}`;
          await tx.$executeRawUnsafe(
            `INSERT INTO journal_entries (id, org_id, journal_number, journal_date, status, total_debit, total_credit, updated_at)
             VALUES ('${je}', '${w.orgId}', 'L1-CHART-${je}', DATE '2026-11-05', 'DRAFT', 0, 0, CURRENT_TIMESTAMP)`,
          );
          for (const [acc, dir] of [
            [a.id, 'DEBIT'],
            [b.id, 'CREDIT'],
          ]) {
            await tx.$executeRawUnsafe(
              `INSERT INTO journal_lines (id, org_id, journal_entry_id, account_id, direction, amount, updated_at)
               VALUES ('jl${Math.random().toString(36).slice(2, 12)}', '${w.orgId}', '${je}', '${acc}', '${dir}', 1000, CURRENT_TIMESTAMP)`,
            );
          }
          await tx.$executeRawUnsafe(sql);
          throw new Error('nothing refused it');
        });
        return 'nothing refused it';
      } catch (e: any) {
        return String(e.message);
      }
    };
    expect(await tryIt(`UPDATE accounts SET account_type = 'ASSET' WHERE id = '${a.id}'`)).toMatch(
      /type cannot change/,
    );
    expect(await tryIt(`UPDATE accounts SET code = '6831' WHERE id = '${a.id}'`)).toMatch(
      /number cannot change/,
    );
    expect(await tryIt(`DELETE FROM accounts WHERE id = '${a.id}'`)).toMatch(/never deleted/);
    // Without a line, a renamed type is fine (and rolled back here).
    const free = await w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: le, code: '6991' },
    });
    await expect(
      w.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`UPDATE accounts SET account_type = 'EXPENSE' WHERE id = ${free.id}`;
        throw new Error('fine, roll back');
      }),
    ).rejects.toThrow('fine, roll back');
    // The route says the database's own words.
    void Prisma;
  });
});
