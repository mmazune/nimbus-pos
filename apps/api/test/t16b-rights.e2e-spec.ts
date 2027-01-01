// T16B part 1 (V3-104, V3-105), Done-when 3 and 4. The owner ticks a wall for a waiter and for a
// manager, refuses it, takes it back; nobody else can, in any of the ways T19 and T21A know. The
// manager writes in the books with the accountant's limit, waits for the owner above 5,000,000,
// and never reads one person's pay. Fictional cast only; PINs and passwords are made here.
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { RIGHTS } from '../../../packages/db/prisma/rights';

jest.setTimeout(300_000);

const LEDGER = 'pos:accounting:journals:create';
const PAY = 'pos:hr:compensation:read';
const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');
const ROLES = [
  'Owner',
  'Manager',
  'Accountant',
  'Supervisor',
  'Cashier',
  'Waiter',
  'Chef',
  'Bartender',
  'Stock Manager',
  'Procurement',
  'Event Manager',
  'Host',
  'Runner',
  'Head Chef',
  'Head Bartender',
  'Store Manager',
  'Auditor',
];

let w: T2World;
let v: Venue;
let owner: P, manager: P, accountant: P, waiter: P, supervisor: P, auditor: P;
const seen: string[] = [];
const note = (s: string) => seen.push(s);
const http = () => w.http();
const keysOf = async (p: P) => {
  const r = await http().get('/api/rights/me').set(v.as(p.token));
  expect(r.status).toBe(200);
  return new Set<string>((r.body.rights as { key: string }[]).map((x) => x.key));
};
const give = (by: P, to: P, key: string, extra: Record<string, unknown> = {}) =>
  http()
    .post(`/api/rights/people/${to.userId}/grants`)
    .set(v.as(by.token))
    .send({ key, why: 'T16B part 1', noEnd: true, ...extra });

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16B rights');
  owner = await v.person('Owner', 'Esther');
  manager = await v.person('Manager', 'Moses');
  accountant = await v.person('Accountant', 'Irene');
  waiter = await v.person('Waiter', 'Amina');
  supervisor = await v.person('Supervisor', 'Grace');
  auditor = await v.person('Auditor', 'Joan');
  // The books are made for the branch at the first read (L1).
  await http().get('/api/accounting/trial-balance').set(v.as(accountant.token));
});
afterAll(async () => {
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(path.join(PROOF, 'part1_seen.txt'), seen.join('\n') + '\n');
  await w?.app.close();
});

describe('the owner ticks a wall', () => {
  it('for a waiter: one sentence first, then sure; it counts at the next press; she takes it back', async () => {
    const ask = await give(owner, waiter, LEDGER);
    note(
      `owner -> waiter ${LEDGER} without sure: ${ask.status} ${ask.body.code} wall=${ask.body.wall} people=${ask.body.people}: ${ask.body.message}`,
    );
    expect(ask.status).toBe(409);
    expect(ask.body.code).toBe('SURE');
    expect(ask.body.wall).toBe('RS7_WALL');
    expect(ask.body.people).toBe(1);
    expect(ask.body.message).toMatch(/1 person/);
    expect((await keysOf(waiter)).has(LEDGER)).toBe(false); // refused: nothing written
    const g = await give(owner, waiter, LEDGER, { sure: true });
    expect(g.status).toBe(201);
    expect((await keysOf(waiter)).has(LEDGER)).toBe(true);
    const alert = await w.prisma.staffAlert.findFirst({
      where: { branchId: v.B, kind: 'RIGHT_OVER_WALL' as any, subjectId: g.body.id },
    });
    note(
      `given with sure: ${g.status}, by ${g.body.givenById === owner.userId ? 'the owner' : g.body.givenById}; told: ${alert ? alert.summary : 'nobody'}`,
    );
    expect(g.body.givenById).toBe(owner.userId);
    expect(alert).not.toBeNull();
    const back = await http()
      .post(`/api/rights/grants/${g.body.id}/take-back`)
      .set(v.as(owner.token))
      .send({ why: 'Only for the stock count' });
    note(`taken back: ${back.status}`);
    expect([200, 201]).toContain(back.status);
    expect((await keysOf(waiter)).has(LEDGER)).toBe(false);
  });

  it('for a manager: pay, over the R14 wall, the same way', async () => {
    const ask = await give(owner, manager, PAY);
    note(
      `owner -> manager ${PAY} without sure: ${ask.status} ${ask.body.code} wall=${ask.body.wall}`,
    );
    expect(ask.status).toBe(409);
    expect(ask.body.wall).toBe('PAY_TO_MANAGER');
    const g = await give(owner, manager, PAY, { sure: true });
    expect(g.status).toBe(201);
    expect((await keysOf(manager)).has(PAY)).toBe(true);
    const back = await http()
      .post(`/api/rights/grants/${g.body.id}/take-back`)
      .set(v.as(owner.token))
      .send({ why: 'The payroll week is over' });
    expect([200, 201]).toContain(back.status);
    expect((await keysOf(manager)).has(PAY)).toBe(false);
  });

  it('for a role: the box is ticked for everybody in it, after one sentence that says how many', async () => {
    const roles = (await http().get('/api/rights/roles').set(v.as(owner.token))).body as any[];
    const waiterRole = roles.find((r) => r.name === 'Waiter');
    const copy = await http()
      .post(`/api/rights/roles/${waiterRole.id}/copy`)
      .set(v.as(owner.token))
      .send({ name: `Waiter T16B ${w.run}` });
    expect([200, 201]).toContain(copy.status);
    const ask = await http()
      .post(`/api/rights/roles/${copy.body.id}/change`)
      .set(v.as(owner.token))
      .send({ add: [LEDGER], why: 'T16B part 1' });
    note(
      `owner ticks ${LEDGER} on a waiters' role without sure: ${ask.status} ${ask.body.code} people=${ask.body.people}`,
    );
    expect(ask.status).toBe(409);
    expect(ask.body.code).toBe('SURE');
    const ok = await http()
      .post(`/api/rights/roles/${copy.body.id}/change`)
      .set(v.as(owner.token))
      .send({ add: [LEDGER], why: 'T16B part 1', sure: true });
    expect(ok.status).toBe(200);
    expect(ok.body.keys).toContain(LEDGER);
    const off = await http()
      .post(`/api/rights/roles/${copy.body.id}/change`)
      .set(v.as(owner.token))
      .send({ remove: [LEDGER], why: 'Taken back' });
    expect(off.status).toBe(200);
    expect(off.body.keys).not.toContain(LEDGER);
  });
});

describe('nobody else can', () => {
  it('a grant: the manager gives a waiter the books, with sure or without', async () => {
    const a = await give(manager, waiter, LEDGER);
    const b = await give(manager, waiter, LEDGER, { sure: true });
    note(
      `manager -> waiter ${LEDGER}: ${a.status} ${a.body.code}; with sure ${b.status} ${b.body.code}`,
    );
    expect([a.status, a.body.code]).toEqual([403, 'RS7_WALL']);
    expect([b.status, b.body.code]).toEqual([403, 'RS7_WALL']);
  });

  it("a role: the manager ticks the books on a waiters' role", async () => {
    const roles = (await http().get('/api/rights/roles').set(v.as(manager.token))).body as any[];
    const mine =
      roles.find((r) => r.name === `Waiter T16B ${w.run}`) ??
      roles.find((r) => r.name === 'Waiter');
    const r = await http()
      .post(`/api/rights/roles/${mine.id}/change`)
      .set(v.as(manager.token))
      .send({ add: [LEDGER], why: 'T16B part 1', sure: true });
    note(`manager ticks ${LEDGER} on a waiters' role: ${r.status} ${r.body.code}`);
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('RS7_WALL');
  });

  it('passing on and a stand-in: what the owner gave over a wall goes no further', async () => {
    const p = await give(owner, supervisor, LEDGER, { sure: true, mayPassOn: true });
    note(`owner -> supervisor over the wall, marked to pass on: ${p.status} ${p.body.code}`);
    expect([p.status, p.body.code]).toEqual([403, 'PASS_ON_WALL']);
    const g = await give(owner, supervisor, LEDGER, { sure: true });
    expect(g.status).toBe(201);
    const on = await give(supervisor, waiter, LEDGER, {
      untilAt: new Date(Date.now() + 3600_000).toISOString(),
      noEnd: false,
    });
    note(`supervisor passes it to a waiter: ${on.status} ${on.body.code}`);
    expect(on.status).toBe(403);
    // A waiter standing in for the accountant carries none of the books (RS7 for stand-ins).
    const si = await http()
      .post('/api/rights/stand-ins')
      .set(v.as(owner.token))
      .send({
        coveredUserId: accountant.userId,
        standInUserId: waiter.userId,
        fromAt: new Date(Date.now() - 60_000).toISOString(),
        untilAt: new Date(Date.now() + 3600_000).toISOString(),
        why: 'Irene is away',
      });
    if ([200, 201].includes(si.status)) {
      await http()
        .post(`/api/rights/stand-ins/${si.body.id}/answer`)
        .set(v.as(waiter.token))
        .send({ yes: true });
    }
    const ks = await keysOf(waiter);
    note(
      `stand-in for the accountant set: ${si.status}; the waiter then holds ${LEDGER}: ${ks.has(LEDGER)}`,
    );
    expect(ks.has(LEDGER)).toBe(false);
    await http()
      .post(`/api/rights/grants/${g.body.id}/take-back`)
      .set(v.as(owner.token))
      .send({ why: 'done' });
  });
});

describe('one read gives the whole page', () => {
  it('every right in words, its kind, and who has it by role, by person and by stand-in', async () => {
    const g = await give(owner, supervisor, 'pos:station:tonight', { noEnd: true });
    const r = await http().get('/api/rights/page').set(v.as(owner.token));
    expect(r.status).toBe(200);
    const rows = await w.prisma.permission.count();
    note(`the page: ${r.body.count} rights (${rows} rows), ${r.body.roles} roles`);
    expect(r.body.count).toBe(rows);
    for (const x of r.body.rights) {
      expect(typeof x.words).toBe('string');
      expect(Array.isArray(x.kind)).toBe(true);
    }
    const book = r.body.rights.find((x: any) => x.key === LEDGER);
    expect(book.byRole).toEqual(expect.arrayContaining(['Owner', 'Manager', 'Accountant']));
    expect(book.kind).toContain('ledger');
    if (g.status === 201) {
      const t = r.body.rights.find((x: any) => x.key === 'pos:station:tonight');
      expect(t.byPerson.map((p: any) => p.userId)).toContain(supervisor.userId);
    }
  });
});

describe('V3-105: the manager writes in the books', () => {
  let a1: string, a2: string;
  const entry = (amount: string) => ({
    journalDate: '2026-12-15',
    description: `T16B manager entry ${amount}`,
    lines: [
      { accountId: a1, direction: 'DEBIT', amount },
      { accountId: a2, direction: 'CREDIT', amount },
    ],
  });
  beforeAll(async () => {
    a1 = (
      await w.prisma.account.findFirstOrThrow({
        where: { code: '6830', legalEntity: { branches: { some: { id: v.B } } } },
      })
    ).id;
    a2 = (
      await w.prisma.account.findFirstOrThrow({
        where: { code: '6820', legalEntity: { branches: { some: { id: v.B } } } },
      })
    ).id;
  });

  it('posts, turns back and locks a month', async () => {
    const e = await http()
      .post('/api/accounting/journals')
      .set(v.as(manager.token))
      .send(entry('150000'));
    note(`manager posts 150,000: ${e.status} ${e.body.status ?? e.body.entry?.status}`);
    expect(e.status).toBe(201);
    const id = e.body.id ?? e.body.entry?.id;
    const back = await http()
      .post(`/api/accounting/journals/${id}/reverse`)
      .set(v.as(manager.token))
      .send({ reason: 'Wrong account' });
    note(`manager turns it back: ${back.status}`);
    expect([200, 201]).toContain(back.status);
    await http().post('/api/accounting/years').set(v.as(manager.token)).send({ day: '2026-12-15' });
    const le = (await w.prisma.branch.findUniqueOrThrow({
      where: { id: v.B },
      select: { legalEntityId: true },
    } as any)) as any;
    // A month no other suite locks (April 2027, in the same year), opened again at the end with
    // the owner's yes, so the month is left as it was found and the suite runs in any order.
    const apr = await w.prisma.fiscalPeriod.findFirstOrThrow({
      where: { legalEntityId: le.legalEntityId, startsOn: new Date('2027-04-01') },
    });
    const lock = await http()
      .post(`/api/accounting/months/${apr.id}/lock`)
      .set(v.as(manager.token))
      .send({ reason: 'April is done' });
    note(`manager locks April 2027: ${lock.status} ${lock.body.month?.status}`);
    expect(lock.status).toBe(201);
    expect(lock.body.month.status).toBe('LOCKED');
    const ask = await http()
      .post(`/api/accounting/months/${apr.id}/reopen-requests`)
      .set(v.as(manager.token))
      .send({ reason: 'T16B: opened again after the proof' });
    expect(ask.status).toBe(201);
    const yes = await http()
      .post(`/api/accounting/months/${apr.id}/reopen`)
      .set(v.as(owner.token))
      .send({});
    note(`the owner opens it again on the manager's ask: ${yes.status} ${yes.body.month?.status}`);
    expect([yes.status, yes.body.month?.status]).toEqual([201, 'OPEN']);
  });

  it('above 5,000,000 he waits for the owner, and never gives his own yes', async () => {
    const e = await http()
      .post('/api/accounting/journals')
      .set(v.as(manager.token))
      .send(entry('6000000'));
    expect(e.status).toBe(201);
    const id = e.body.id ?? e.body.entry?.id;
    note(`manager writes 6,000,000: ${e.status}, waits for the owner: ${e.body.waitsForYes}`);
    expect(e.body.waitsForYes).toBe(true);
    const yes = await http()
      .post(`/api/accounting/journals/${id}/approve`)
      .set(v.as(manager.token))
      .send({});
    note(`manager says yes to it himself: ${yes.status}`);
    expect(yes.status).toBe(403);
    const oyes = await http()
      .post(`/api/accounting/journals/${id}/approve`)
      .set(v.as(owner.token))
      .send({});
    note(`the owner says yes: ${oyes.status}`);
    expect([200, 201]).toContain(oyes.status);
  });

  it("he never reads one person's pay", async () => {
    const r = await http().get('/api/hr/compensation-profiles').set(v.as(manager.token));
    note(`manager reads pay: ${r.status}`);
    expect(r.status).toBe(403);
    expect((await keysOf(manager)).has(PAY)).toBe(false);
    expect((await keysOf(auditor)).has(LEDGER)).toBe(false);
  });
});

describe('before and after, all 17 roles', () => {
  it('writes the table: each role, its count, what T16B added', async () => {
    const before = new Map<string, Set<string>>();
    for (const line of fs.readFileSync(path.join(PROOF, 'roles_before.tsv'), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const [name, , keys] = line.split('\t');
      before.set(name, new Set((keys ?? '').split(' ').filter(Boolean)));
    }
    const rows: string[] = [];
    const diff: string[] = [];
    for (const role of ROLES) {
      const p = await v.person(role, `T16B${role.replace(/\s/g, '')}`);
      const after = await keysOf(p);
      const was = before.get(role) ?? new Set<string>();
      const added = [...after].filter((k) => !was.has(k)).sort();
      const gone = [...was].filter((k) => !after.has(k)).sort();
      rows.push(`${role}\t${after.size}\t${[...after].sort().join(' ')}`);
      diff.push(
        `${role}: before ${was.size}, after ${after.size}; +${added.length}${added.length ? ` (${added.join(' ')})` : ''}; -${gone.length}${gone.length ? ` (${gone.join(' ')})` : ''}`,
      );
      expect(gone).toEqual([]);
      // What each role gained is exactly the T16B lines of rights.ts that name it.
      const listed = RIGHTS.filter(
        (r) => r.hasRow && r.holders.includes(role as any) && !was.has(r.key),
      )
        .map((r) => r.key)
        .sort();
      expect([role, added]).toEqual([role, listed]);
    }
    fs.writeFileSync(path.join(PROOF, 'roles_after.tsv'), rows.join('\n') + '\n');
    fs.writeFileSync(path.join(PROOF, 'roles_diff.txt'), diff.join('\n') + '\n');
    const mgr = rows
      .find((r) => r.startsWith('Manager\t'))!
      .split('\t')[2]
      .split(' ');
    expect(mgr).not.toContain(PAY);
  });
});
