// T19 Done-when 6 and 7.
// 6: a table for each of the 17 roles, rights before (reports/proof/T19/roles_before.tsv, read at
//    the base 708e0bdd) and after (read here through the one resolver, a person of each role on a
//    fresh branch), equal except for 0e (the owner holds every right) and the keys T19 adds.
//    V3-101 changes no role: the books' writing keys reach a manager only as a grant.
// 7: the owner holds every key that has a row (k4-keys-guard proves every route has a key and
//    every key is in rights.ts).
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { RIGHTS } from '../../../packages/db/prisma/rights';

jest.setTimeout(240_000);

const ROOT = path.resolve(__dirname, '../../..');
const BEFORE = path.join(ROOT, 'reports/proof/T19/roles_before.tsv');
const AFTER = path.join(ROOT, 'reports/proof/T19/roles_after.tsv');
const DIFF = path.join(ROOT, 'reports/proof/T19/roles_diff.txt');

/** The keys T19 adds (migration 20270101120000_t19_keys; reports/T19_CONNECTIONS.md). */
export const T19_KEYS = [
  'pos:perm:person:grant',
  'pos:perm:temporary:grant',
  'pos:perm:stand-in:set',
  'pos:perm:roles:manage',
  'pos:perm:roles:assign',
  'pos:perm:rights:read',
  'pos:perm:may:ask',
  'pos:people:stop',
  'pos:open-tonight:read',
  'pos:approvals:act-alone',
  'pos:approvals:check',
  'pos:till:take-over',
  'pos:till:check-count',
  'pos:till:pay-out',
  'pos:till:cash-move',
];

/** The keys T21A adds, each to the holders rights.ts names. */
const T21A_KEYS = [
  'pos:day:open',
  'pos:day:close',
  'pos:day:force-close',
  'pos:day:report:sign',
  'pos:day:reopen',
  'pos:day:reads:write',
  'pos:reports:day:read',
  'pos:period:closed-day:post',
  'pos:period:offline:accept-late',
  'pos:period:backdate:stock',
  'pos:handin:read',
  'pos:handin:write',
  'pos:handin:check',
];

/** T16B: its fifteen new keys (rights.ts, "T16B" lines), and V3-105's nine for the manager. */
export const T16B_KEYS = [
  ...RIGHTS.filter((r) => r.ruling?.startsWith('T16B')).map((r) => r.key),
  ...RIGHTS.filter((r) => r.ruling?.includes('T16B part 1 (V3-105)')).map((r) => r.key),
];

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
beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T19 roles');
});
afterAll(async () => w?.app.close());

function readBefore() {
  const out = new Map<string, Set<string>>();
  for (const line of fs.readFileSync(BEFORE, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const [name, , , keys] = line.split('\t');
    out.set(name, new Set((keys ?? '').split(' ').filter(Boolean)));
  }
  return out;
}

it('17 roles: after equals before, except 0e and the keys T19 adds', async () => {
  const before = readBefore();
  expect([...before.keys()].sort()).toEqual([...ROLES].sort());
  // T21A adds thirteen keys (migration 20270102090000_t21a_days; reports/T21A_CONNECTIONS.md).
  // T16B adds fifteen keys and gives the manager the books' nine writing keys (V3-105; migration
  // 20270103110000_t16b_rights).
  const t19 = new Set([...T19_KEYS, ...T21A_KEYS, ...T16B_KEYS]);
  const withRow = RIGHTS.filter((r) => r.hasRow).map((r) => r.key);
  const rows: string[] = [];
  const diff: string[] = [];
  for (const role of ROLES) {
    const p: P = await v.person(role, role.replace(/\s/g, ''));
    const me = await w.http().get('/api/rights/me').set(v.as(p.token));
    expect(me.status).toBe(200);
    const after = new Set<string>(me.body.rights.map((r: any) => r.key));
    // Every right here comes from the role itself (no extras, no stand-ins on a fresh person).
    for (const r of me.body.rights)
      expect(r.from.every((f: string) => f.startsWith('Role:'))).toBe(true);
    rows.push(`${role}\t${after.size}\t${[...after].sort().join(' ')}`);
    const was = before.get(role)!;
    const added = [...after].filter((k) => !was.has(k)).sort();
    const gone = [...was].filter((k) => !after.has(k)).sort();
    const addedOther = added.filter((k) => !t19.has(k));
    diff.push(
      `${role}: before ${was.size}, after ${after.size}; T19 keys +${added.filter((k) => t19.has(k)).length}; ` +
        `other +${addedOther.length}${addedOther.length ? ` (${addedOther.join(' ')})` : ''}; gone ${gone.length}${gone.length ? ` (${gone.join(' ')})` : ''}`,
    );
    // Nothing is taken from any role.
    expect(gone).toEqual([]);
    if (role === 'Owner') {
      // 0e: the owner holds every key that has a row (Done-when 7).
      expect(withRow.filter((k) => !after.has(k))).toEqual([]);
    } else {
      // Every other role: only the keys T19 adds, each as rights.ts lists its holders.
      expect(addedOther).toEqual([]);
      const listed = RIGHTS.filter(
        (r) => t19.has(r.key) && r.holders.includes(role as any) && !was.has(r.key),
      )
        .map((r) => r.key)
        .sort();
      expect(added).toEqual(listed);
    }
  }
  fs.writeFileSync(AFTER, rows.join('\n') + '\n');
  fs.writeFileSync(DIFF, diff.join('\n') + '\n');
  // 5 (R14): the manager holds every right but pay; the floor never holds buying or the books.
  const mgr = rows
    .find((r) => r.startsWith('Manager\t'))!
    .split('\t')[2]
    .split(' ');
  expect(mgr).not.toContain('pos:hr:compensation:read');
  for (const floor of ['Waiter', 'Cashier', 'Supervisor']) {
    const ks = rows
      .find((r) => r.startsWith(`${floor}\t`))!
      .split('\t')[2]
      .split(' ');
    expect(
      ks.filter((k) => /^(pos:purchasing:|procurement:|accounting:|pos:accounting:)/.test(k)),
    ).toEqual([]);
  }
});

it('every key has a row except the eight that never had one, and each key with a row is the owner’s', () => {
  const noRow = RIGHTS.filter((r) => !r.hasRow);
  expect(noRow.length).toBe(8);
  expect(RIGHTS.filter((r) => r.hasRow && !r.holders.includes('Owner')).map((r) => r.key)).toEqual(
    [],
  );
});
