import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { noChangeLineTables } from './support/no-change-line';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';
import { ensureCompany } from '../src/common/money/bill-store';

/**
 * L1 part 0: the second reading of T16A. Three tests try to break the day's tax and three try to
 * break the change log. Where one broke, the repair is in migration 20261230100000 and in
 * `money-capture.service.ts` `dayTax`; each of those tests was seen red before it
 * (reports/proof/L1/part0_red.txt).
 */
jest.setTimeout(300000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);

let w: T2World;

beforeAll(async () => {
  w = await bootWorld();
});

afterAll(async () => {
  await w?.app.close();
});

/** A branch of its own, one standard-rated dish, a waiter, a cashier and a manager. */
async function venue(label: string) {
  const v: Venue = await freshVenue(w, label);
  const waiter = await v.person('Waiter', 'Brenda');
  const cashier = await v.person('Cashier', 'Okello');
  const manager = await v.person('Manager', 'Achieng');
  await openShifts(w, v, [waiter, cashier]);
  const company = await ensureCompany(w.prisma as any, w.orgId, v.B);
  const std = await w.prisma.taxCode.findFirstOrThrow({
    where: { legalEntityId: company, code: 'OUT-STD' },
  });
  const cat = await w.prisma.taxCategory.create({
    data: {
      orgId: w.orgId,
      branchId: v.B,
      name: `L1 std ${label} ${w.run}`,
      rate: 18,
      taxCodeId: std.id,
    } as any,
  });
  const dish = await v.item(`L1 grill ${label}`, 118000, { taxCategoryId: cat.id });
  return { v, waiter, cashier, manager, dish };
}

/** A bill of one dish, sent, paid in cash, and the dish given back: a COMPLETED refund now. */
async function soldAndGivenBack(x: Awaited<ReturnType<typeof venue>>) {
  const { v, waiter, cashier, manager, dish } = x;
  const t = await v.table(`P0${Math.random().toString(36).slice(2, 7)}`);
  const o = await w
    .http()
    .post('/api/pos/orders')
    .set(v.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId: t.id });
  expect(o.status).toBe(201);
  const line = await w
    .http()
    .post(`/api/pos/orders/${o.body.id}/items`)
    .set(v.as(waiter.token))
    .send({ menuItemId: dish.id, quantity: 1 });
  expect(line.status).toBe(201);
  expect(
    (await w.http().post(`/api/pos/orders/${o.body.id}/send`).set(v.as(waiter.token)).send({}))
      .status,
  ).toBe(200);
  const bill = await w.prisma.order.findUniqueOrThrow({ where: { id: o.body.id } });
  const paid = await w
    .http()
    .post(`/api/pos/orders/${o.body.id}/close`)
    .set(v.as(cashier.token))
    .send({ payments: [{ method: 'CASH', amount: D(bill.total).toFixed(2) }] });
  expect(paid.status).toBe(200);
  const back = await w
    .http()
    .post(`/api/pos/orders/${o.body.id}/lines/${line.body.id}/give-back`)
    .set(v.as(manager.token))
    .send({ quantity: 1, reason: 'Cold' });
  expect(back.status).toBe(201);
  const item = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: line.body.id } });
  const closed = await w.prisma.order.findUniqueOrThrow({ where: { id: o.body.id } });
  return {
    orderId: o.body.id as string,
    refundId: back.body.id as string,
    tax: D(item.taxAmount),
    day: closed.tradingDay!,
  };
}

const nextDay = (d: string) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + 86400_000).toISOString().slice(0, 10);

async function dayTax(v: Venue, p: P, day: string) {
  const r = await w.http().get(`/api/money/day-tax?day=${day}`).set(v.as(p.token));
  expect(r.status).toBe(200);
  const std = r.body.byRate.find((x: any) => x.treatment === 'STANDARD');
  return { body: r.body, std };
}

describe('Part 0, the day tax: three tries to break it', () => {
  it('refunds by rate: a dish given back the next day gives its tax back on that day, not on the sold day', async () => {
    const x = await venue('P0-NEXT');
    const s = await soldAndGivenBack(x);
    // The refund was done on the next trading day (noon Kampala, after the cut-off).
    const noonNext = new Date(Date.parse(`${nextDay(s.day)}T09:00:00Z`));
    await w.prisma
      .$executeRaw`UPDATE refunds SET created_at = ${noonNext}, completed_at = ${noonNext} WHERE id = ${s.refundId}`;
    const sold = await dayTax(x.v, x.manager, s.day);
    expect(D(sold.std.tax).toFixed(0)).toBe(s.tax.toFixed(0));
    expect(D(sold.std.taxGivenBack).toFixed(0)).toBe('0');
    expect(D(sold.std.taxOwedNet).toFixed(0)).toBe(s.tax.toFixed(0));
    const after = await dayTax(x.v, x.manager, nextDay(s.day));
    expect(D(after.std.tax).toFixed(0)).toBe('0');
    expect(D(after.std.taxGivenBack).toFixed(0)).toBe(s.tax.toFixed(0));
  });

  it('bills kept from before: a refund of a bill whose tax was never kept gives no tax back', async () => {
    const x = await venue('P0-BEFORE');
    const s = await soldAndGivenBack(x);
    // As the T16A migration marked bills closed before tax was kept on lines.
    await w.prisma
      .$executeRaw`UPDATE orders SET tax_state = 'BEFORE_TAX_KEPT' WHERE id = ${s.orderId}`;
    const day = await dayTax(x.v, x.manager, s.day);
    // Its sale is not in the day's tax, so its refund is not either: nothing goes below zero.
    expect(D(day.body.tax).toFixed(0)).toBe('0');
    expect(D(day.body.taxOwedNet).toFixed(0)).toBe('0');
    for (const r of day.body.byRate) expect(D(r.taxOwedNet).gte(0)).toBe(true);
  });

  it('the cut-off hour: a refund at 02:30 belongs to the night before, and one still waiting gives nothing back', async () => {
    const x = await venue('P0-CUT');
    const a = await soldAndGivenBack(x);
    const b = await soldAndGivenBack(x);
    // a: done at 02:30 Kampala the next calendar morning (23:30 UTC on the sold day): before the 05:00 cut-off.
    const late = new Date(Date.parse(`${a.day}T23:30:00Z`));
    await w.prisma
      .$executeRaw`UPDATE refunds SET created_at = ${late}, completed_at = ${late} WHERE id = ${a.refundId}`;
    // b: still waiting (a mobile-money refund before its reference is typed).
    await w.prisma.$executeRaw`UPDATE refunds SET status = 'PENDING' WHERE id = ${b.refundId}`;
    const pending = await w.prisma.refund.findUniqueOrThrow({ where: { id: b.refundId } });
    expect(pending.completedAt).toBeNull();
    const day = await dayTax(x.v, x.manager, a.day);
    expect(D(day.std.tax).toFixed(0)).toBe(a.tax.add(b.tax).toFixed(0));
    expect(D(day.std.taxGivenBack).toFixed(0)).toBe(a.tax.toFixed(0));
    expect(D(day.std.taxOwedNet).toFixed(0)).toBe(b.tax.toFixed(0));
    // Once it is completed, it gives back on the day it was completed.
    await w.prisma.$executeRaw`UPDATE refunds SET status = 'COMPLETED' WHERE id = ${b.refundId}`;
    const done = await w.prisma.refund.findUniqueOrThrow({ where: { id: b.refundId } });
    expect(done.completedAt).not.toBeNull();
  });
});

describe('Part 0, the change log: three tries to break it', () => {
  it('a new table: every table has the trigger, and one made without it is named', async () => {
    // T19 0d: only the tables on the one named list (record-owners.mjs NO_CHANGE_LINE) are left
    // out, each with its reason; any other table without the trigger is named.
    const listed = noChangeLineTables();
    const missing = async (tx: Prisma.TransactionClient) =>
      (
        await tx.$queryRaw<{ t: string }[]>`
          SELECT c.relname AS t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
             AND NOT (c.relname = ANY(${listed}::text[]))
             AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 't16a_change_line')
           ORDER BY 1`
      ).map((r) => r.t);
    expect(await missing(w.prisma as any)).toEqual([]);
    await expect(
      w.prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`CREATE TABLE l1_plant_no_line (id TEXT PRIMARY KEY)`);
        expect(await missing(tx)).toEqual(['l1_plant_no_line']);
        throw new Error('roll back the plant');
      }),
    ).rejects.toThrow('roll back the plant');
  });

  it('a bulk change: one statement over many rows writes a line for each, naming its record, and TRUNCATE writes one', async () => {
    const run = `l1p0${w.run}`;
    await expect(
      w.prisma.$transaction(async (tx) => {
        // number_counters has no id column: its record is its key.
        for (let i = 0; i < 5; i++) {
          await tx.$executeRaw`INSERT INTO number_counters (scope_key, kind, last, updated_at) VALUES (${run + i}, 'l1-bulk', 0, CURRENT_TIMESTAMP)`;
        }
        const n =
          await tx.$executeRaw`UPDATE number_counters SET last = last + 1 WHERE kind = 'l1-bulk' AND scope_key LIKE ${run + '%'}`;
        expect(n).toBe(5);
        const lines = await tx.$queryRaw<{ record_id: string | null; op: string }[]>`
          SELECT record_id, op FROM change_log WHERE record_type = 'number_counters' AND tx_id = txid_current() ORDER BY id`;
        expect(lines.filter((l) => l.op === 'U')).toHaveLength(5);
        for (const l of lines) expect(l.record_id).toMatch(new RegExp(`^${run}\\d:l1-bulk$`));
        // A table emptied at once leaves a line too.
        await tx.$executeRawUnsafe(`CREATE TABLE l1_plant_truncate (id TEXT PRIMARY KEY)`);
        await tx.$executeRawUnsafe(
          `CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON l1_plant_truncate FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line()`,
        );
        await tx.$executeRawUnsafe(`INSERT INTO l1_plant_truncate VALUES ('a'), ('b')`);
        await tx.$executeRawUnsafe(`TRUNCATE l1_plant_truncate`);
        const t = await tx.$queryRaw<{ op: string }[]>`
          SELECT op FROM change_log WHERE record_type = 'l1_plant_truncate' AND tx_id = txid_current()`;
        expect(t.map((r) => r.op)).toEqual(['T']);
        // And every table with the row trigger has the statement one.
        const noTruncate = await tx.$queryRaw<{ t: string }[]>`
          SELECT c.relname AS t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public'
             AND EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 't16a_change_line')
             AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 't16a_change_truncate')`;
        expect(noTruncate).toEqual([]);
        throw new Error('roll back');
      }),
    ).rejects.toThrow('roll back');
  });

  it('a rollback: a change rolled back leaves no line, and the write after it leaves only its own', async () => {
    const run = `l1rb${w.run}`;
    await expect(
      w.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`INSERT INTO number_counters (scope_key, kind, last, updated_at) VALUES (${run}, 'l1-rollback', 0, CURRENT_TIMESTAMP)`;
        throw new Error('roll back');
      }),
    ).rejects.toThrow('roll back');
    const gone = await w.prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM change_log WHERE record_type = 'number_counters' AND record_id = ${run + ':l1-rollback'}`;
    expect(Number(gone[0].n)).toBe(0);
    await w.prisma
      .$executeRaw`INSERT INTO number_counters (scope_key, kind, last, updated_at) VALUES (${run}, 'l1-rollback', 7, CURRENT_TIMESTAMP)`;
    const kept = await w.prisma.$queryRaw<{ op: string }[]>`
      SELECT op FROM change_log WHERE record_type = 'number_counters' AND record_id = ${run + ':l1-rollback'}`;
    expect(kept.map((r) => r.op)).toEqual(['I']);
  });
});
