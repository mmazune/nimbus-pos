import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { noChangeLineTables } from './support/no-change-line';
import { wipeWaitingPhones } from '../src/modules/money-capture/waiting-list';

/**
 * T16A parts 10 and 11.
 * Done-when 7: a write with no line in the change log fails a test. The test below lists every
 * table that a write could reach without leaving a line (no t16a_change_line trigger); it is
 * seen red on a planted table, then must be empty for the real schema.
 * Part 10: the new roles hold what 13 part 3 gives them, the supervisor no longer writes the
 * menu; the waiting list keeps a phone until the day closes.
 */
jest.setTimeout(180000);

let w: T2World;
let v: Venue;
let manager: P;
let host: P;
let runner: P;
let supervisor: P;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16A-REC');
  manager = await v.person('Manager', 'Achieng');
  host = await v.person('Host', 'Nakato');
  runner = await v.person('Runner', 'Mugisha');
  supervisor = await v.person('Supervisor', 'Wasswa');
});

afterAll(async () => {
  await w?.app.close();
});

/** Tables a write can reach that leave no line in the change log. */
async function tablesWithoutALine(): Promise<string[]> {
  // T19 0d: the tables on the one named list (record-owners.mjs NO_CHANGE_LINE), each with its
  // reason, leave no line; any other table without the trigger is named.
  const listed = noChangeLineTables();
  const rows = await w.prisma.$queryRaw<{ relname: string }[]>`
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
       AND c.relname NOT IN ('change_log', '_prisma_migrations')
       AND NOT (c.relname = ANY(${listed}::text[]))
       AND NOT EXISTS (
         SELECT 1 FROM pg_trigger t
          WHERE t.tgrelid = c.oid AND t.tgname = 't16a_change_line' AND t.tgenabled <> 'D')
     ORDER BY 1`;
  return rows.map((r) => r.relname);
}

describe('part 11: every write leaves one line in the change log', () => {
  it('is seen red on a table with no line, then finds none in the schema', async () => {
    await w.prisma.$executeRawUnsafe(
      'CREATE TABLE IF NOT EXISTS "t16a_planted_no_line" ("id" TEXT PRIMARY KEY)',
    );
    try {
      expect(await tablesWithoutALine()).toContain('t16a_planted_no_line');
    } finally {
      await w.prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "t16a_planted_no_line"');
    }
    expect(await tablesWithoutALine()).toEqual([]);
  });

  it('writes the line in the same transaction, naming columns and never values', async () => {
    const r = await w
      .http()
      .post('/api/pos/waiting')
      .set(v.as(host.token))
      .send({ name: 'Table for Amani', guests: 3, phone: '+256 700 000 431', toldMinutes: 20 });
    expect(r.status).toBe(201);
    const lines = await w.prisma.changeLine.findMany({
      where: { recordType: 'waiting_entries', recordId: r.body.id },
    });
    expect(lines).toHaveLength(1);
    expect(lines[0].op).toBe('I');
    expect(lines[0].branchId).toBe(v.B);
    expect(lines[0].orgId).toBe(w.orgId);
    expect(lines[0].columns).toEqual(expect.arrayContaining(['name', 'phone', 'guests']));
    // No value is kept: the line has no column for one, and the phone is nowhere in it.
    // The transaction id is a bigint; written as text for the search.
    const asText = JSON.stringify(lines[0], (_k, val) =>
      typeof val === 'bigint' ? val.toString() : val,
    );
    expect(asText).not.toContain('700 000 431');
    expect(asText).not.toContain('Amani');
    // The same transaction as the write.
    const [same] = await w.prisma.$queryRaw<{ same: boolean }[]>`
      SELECT (SELECT xmin::text FROM waiting_entries WHERE id = ${r.body.id})::bigint
             = (${lines[0].txId}::bigint % 4294967296) AS same`;
    expect(same.same).toBe(true);
    // An update names only what changed.
    await w.http().post(`/api/pos/waiting/${r.body.id}/left`).set(v.as(host.token)).send({});
    const upd = await w.prisma.changeLine.findMany({
      where: { recordType: 'waiting_entries', recordId: r.body.id, op: 'U' },
    });
    expect(upd).toHaveLength(1);
    expect(upd[0].columns).toEqual(['done_by_id', 'left_at', 'status']);
  });

  it('a failed write leaves no line (the line rolls back with it)', async () => {
    const before = await w.prisma.changeLine.count({ where: { recordType: 'waiting_entries' } });
    await expect(
      w.prisma.$transaction(async (tx) => {
        await tx.waitingEntry.create({
          data: {
            orgId: w.orgId,
            branchId: v.B,
            name: 'Rolled back',
            guests: 2,
            toldMinutes: 5,
            addedById: host.userId,
          },
        });
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
    expect(await w.prisma.changeLine.count({ where: { recordType: 'waiting_entries' } })).toBe(
      before,
    );
  });

  it('the audit log carries its organisation and branch', async () => {
    const r = await w
      .http()
      .post('/api/pos/waiting')
      .set(v.as(host.token))
      .send({ name: 'Two by the door', guests: 2, toldMinutes: 10 });
    expect(r.status).toBe(201);
    const line = await w.prisma.auditLog.findFirstOrThrow({
      where: { entityId: r.body.id, action: 'WAITING_ADDED' },
    });
    expect(line.branchId).toBe(v.B);
    expect(line.orgId).toBe(w.orgId);
    expect(JSON.stringify(line.metadata)).not.toContain('Two by the door');
  });
});

describe('part 10: new roles and the waiting list', () => {
  it('the host keeps the waiting list; the runner cannot; the supervisor no longer writes the menu', async () => {
    const r = await w
      .http()
      .post('/api/pos/waiting')
      .set(v.as(runner.token))
      .send({ name: 'Not allowed', guests: 2, toldMinutes: 10 });
    expect(r.status).toBe(403);
    const list = await w.http().get('/api/pos/waiting').set(v.as(host.token));
    expect(list.status).toBe(200);
    const cat = await w
      .http()
      .post('/api/menu/categories')
      .set(v.as(supervisor.token))
      .send({ name: `No longer ${w.run}` });
    expect(cat.status).toBe(403);
    const byManager = await w
      .http()
      .post('/api/menu/categories')
      .set(v.as(manager.token))
      .send({ name: `Manager writes ${w.run}` });
    expect([200, 201]).toContain(byManager.status);
  });

  it('a phone stays until the day closes, then it is wiped and the name, guests and outcome stay', async () => {
    const a = await w
      .http()
      .post('/api/pos/waiting')
      .set(v.as(host.token))
      .send({ name: 'Wiped at close', guests: 4, phone: '+256 700 000 432', toldMinutes: 25 });
    expect(a.status).toBe(201);
    const seated = await w
      .http()
      .post(`/api/pos/waiting/${a.body.id}/seated`)
      .set(v.as(host.token))
      .send({});
    expect(seated.status).toBe(200);
    expect(seated.body.phone).toBe('+256700000432');
    const twice = await w
      .http()
      .post(`/api/pos/waiting/${a.body.id}/seated`)
      .set(v.as(host.token))
      .send({});
    expect(twice.status).toBe(409);
    // The day close (day-close.service closeInTx) calls this inside its transaction.
    const n = await w.prisma.$transaction((tx) =>
      wipeWaitingPhones(tx as any, v.B, a.body.tradingDay, new Date()),
    );
    expect(n).toBeGreaterThanOrEqual(1);
    const after = await w.prisma.waitingEntry.findUniqueOrThrow({ where: { id: a.body.id } });
    expect(after.phone).toBeNull();
    expect(after.phoneWipedAt).not.toBeNull();
    expect(after.name).toBe('Wiped at close');
    expect(after.guests).toBe(4);
    expect(after.status).toBe('SEATED');
    // Nobody is left "waiting" after the close.
    expect(await w.prisma.waitingEntry.count({ where: { branchId: v.B, status: 'WAITING' } })).toBe(
      0,
    );
  });
});
