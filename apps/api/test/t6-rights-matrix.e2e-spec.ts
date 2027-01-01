// The rights matrix.
// 1. The seeded database matches packages/db/prisma/rights.ts: each key held by exactly the roles
// its line names (`no row` keys: no row, no holder).
//  2. R14: the manager holds every right but pos:hr:compensation:read; waiter, cashier and
//     supervisor hold no accounting, finance, procurement or payroll right.
//  3. Every endpoint a screen in apps/web calls is walked as every role: the permission guard
//     refuses exactly the roles the matrix says lack its keys.
import * as fs from 'fs';
import * as http from 'http';
import * as path from 'path';
import { DiscoveryService, ModulesContainer, MetadataScanner } from '@nestjs/core';
import { PATH_METADATA, METHOD_METADATA, SSE_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { bootWorld, T2World } from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';
import { PERMISSIONS_KEY } from '../src/common/decorators';
import { RIGHTS, ROLE_CODES } from '../../../packages/db/prisma/rights';

jest.setTimeout(600000);

const ROOT = path.resolve(__dirname, '../../..');
/** The roles rights.ts names; a role a venue made itself is not compared. */
const FILE_ROLES: string[] = Object.values(ROLE_CODES);
const NO_ROW_KEYS = RIGHTS.filter((r) => !r.hasRow).map((r) => r.key);

const ROLES = [
  'Owner',
  'Manager',
  'Supervisor',
  'Cashier',
  'Waiter',
  'Bartender',
  'Chef',
  'Stock Manager',
  'Accountant',
];
const NOT_ROLE_RIGHTS = ['hms:read:*', 'pos:feedback:public:token:read'];

/** Who should hold each key, by its line in rights.ts. */
function expectedHolders(): Map<string, string[]> {
  return new Map(RIGHTS.map((r) => [r.key, [...r.holders].sort()]));
}

let w: T2World;
const expected = expectedHolders();

beforeAll(async () => {
  w = await bootWorld();
});
afterAll(async () => w?.app.close());

describe('The seed matches rights.ts', () => {
  let actual: Map<string, string[]>;
  let rows: Set<string>;

  beforeAll(async () => {
    const grants = await w.prisma.rolePermission.findMany({
      include: { role: { select: { name: true } }, permission: { select: { action: true } } },
    });
    actual = new Map();
    for (const g of grants) {
      const list = actual.get(g.permission.action) ?? [];
      list.push(g.role.name);
      actual.set(g.permission.action, list);
    }
    rows = new Set(
      (await w.prisma.permission.findMany({ select: { action: true } })).map((p) => p.action),
    );
  });

  it('every key in rights.ts has exactly its holders among the roles the file names', () => {
    const wrong: string[] = [];
    for (const [k, want] of expected) {
      const have = (actual.get(k) ?? []).filter((r) => FILE_ROLES.includes(r)).sort();
      if (JSON.stringify(have) !== JSON.stringify(want)) {
        wrong.push(`${k}: seeded [${have.join(', ')}], rights.ts [${want.join(', ')}]`);
      }
    }
    expect(wrong).toEqual([]);
    expect(expected.size).toBeGreaterThan(300);
  });

  // The check above walks only the keys the file lists, so a key the seed grants and the file
  // forgot would never be compared (pos:menu:availability:write once was). Every key the seed
  // grants to a role the file names must have its line.
  it('every key the seed grants to a role the file names has its line in rights.ts', () => {
    const unlisted = [...actual.entries()]
      .filter(([k, roles]) => !expected.has(k) && roles.some((r) => FILE_ROLES.includes(r)))
      .map(([k, roles]) => `${k}: seeded [${roles.sort().join(', ')}]`)
      .sort();
    expect(unlisted).toEqual([]);
    // Control: the check saw the seed's grants (292 granted keys when it was written).
    expect(actual.size).toBeGreaterThan(250);
  });

  // pos:menu:availability:write has its line, with the five holders the seed gives; the two
  // till routes are guarded by the keys their screens need (read from the routes themselves).
  it('pos:menu:availability:write has its line and holders, and the two till routes ask for their keys', () => {
    // T16A part 10 adds the Head Chef and the Head Bartender (they mark a dish sold out too).
    const five = ['Bartender', 'Chef', 'Head Bartender', 'Head Chef', 'Manager', 'Owner', 'Supervisor'];
    const inFile = [...(expected.get('pos:menu:availability:write') ?? ['(no line)'])];
    const seeded = (actual.get('pos:menu:availability:write') ?? []).filter((r) =>
      FILE_ROLES.includes(r),
    );
    expect(inFile.sort()).toEqual(five);
    expect(seeded.sort()).toEqual(five);
    const keysOf = (method: string, p: string) =>
      nestRoutes().find((r) => r.method === method && r.path === p)?.keys ?? ['(no route)'];
    expect(keysOf('POST', '/api/onboarding/invitations/:id/accept-on-till')).toContain(
      'onboarding:invitation:write',
    );
    expect(keysOf('POST', '/api/hr/employees/:id/credential-reset/complete-on-till')).toContain(
      'auth:credential-reset:write',
    );
  });

  it('the no-row keys have no row and no holder', () => {
    expect(NO_ROW_KEYS).toHaveLength(8);
    for (const k of NO_ROW_KEYS) expect([k, rows.has(k)]).toEqual([k, false]);
  });

  it('R14 line 1: the manager holds every right except pos:hr:compensation:read', () => {
    // L1 part 7 (L1-D11): the books are written by the accountant only. Those keys say so in
    // their ruling in rights.ts, and are the one written exception to R14 besides pay.
    const books = new Set(RIGHTS.filter((r) => r.ruling?.startsWith('L1 part 7')).map((r) => r.key));
    const missing = [...rows].filter(
      (k) => !(actual.get(k) ?? []).includes('Manager') && !NOT_ROLE_RIGHTS.includes(k) && !books.has(k),
    );
    expect(missing).toEqual(['pos:hr:compensation:read']);
    // T16B part 1 (V3-105): the manager holds the books' writing keys too; the owner's yes above
    // the limit stays the owner's alone.
    for (const k of books)
      expect([k, (actual.get(k) ?? []).includes('Manager')]).toEqual([
        k,
        (RIGHTS.find((r) => r.key === k)?.holders as string[]).includes('Manager'),
      ]);
    expect((actual.get('accounting:journals:approve') ?? []).includes('Manager')).toBe(false);
  });

  it('R14 line 2: waiter, cashier and supervisor hold no accounting, finance, procurement or payroll right', () => {
    const banned =
      /^(accounting:|pos:accounting:|finance:|procurement:|pos:payroll:|pos:cost:|franchise:)/;
    // And every key that guards a route in a finance module.
    const financeModules = [
      'accounting',
      'accounts-payable',
      'accounts-receivable',
      'bank-rec',
      'budget',
      'ledger',
      'payroll',
    ];
    const financeKeys = new Set<string>();
    for (const m of financeModules) {
      const dir = path.join(ROOT, 'apps/api/src/modules', m);
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.controller.ts'))) {
        const src = fs.readFileSync(path.join(dir, f), 'utf8');
        for (const hit of src.matchAll(/@Permissions\(([^)]*)\)/g)) {
          for (const k of hit[1].matchAll(/'([^']+)'/g)) financeKeys.add(k[1]);
        }
      }
    }
    expect(financeKeys.size).toBeGreaterThan(40);
    const hits: string[] = [];
    for (const role of ['Waiter', 'Cashier', 'Supervisor']) {
      for (const [k, holders] of actual) {
        if (holders.includes(role) && (banned.test(k) || financeKeys.has(k)))
          hits.push(`${role} ${k}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

interface Route {
  method: string;
  path: string;
  keys: string[];
  /** A server-sent stream: a holder's request never ends, so the walk cannot wait for it. */
  sse: boolean;
}

function nestRoutes(): Route[] {
  const discovery = new DiscoveryService(w.app.get(ModulesContainer));
  const scanner = new MetadataScanner();
  const out: Route[] = [];
  for (const wrapper of discovery.getControllers()) {
    const { instance, metatype } = wrapper as any;
    if (!instance || !metatype) continue;
    const base = [].concat(Reflect.getMetadata(PATH_METADATA, metatype) ?? '')[0] as string;
    const classKeys: string[] = Reflect.getMetadata(PERMISSIONS_KEY, metatype) ?? [];
    for (const name of scanner.getAllMethodNames(Object.getPrototypeOf(instance))) {
      const fn = instance[name];
      const m = Reflect.getMetadata(METHOD_METADATA, fn);
      if (m === undefined) continue;
      const sub = [].concat(Reflect.getMetadata(PATH_METADATA, fn) ?? '')[0] as string;
      const keys: string[] = Reflect.getMetadata(PERMISSIONS_KEY, fn) ?? classKeys;
      const full = ('/api/' + [base, sub].filter(Boolean).join('/'))
        .replace(/\/+/g, '/')
        .replace(/\/$/, '');
      out.push({
        method: RequestMethod[m],
        path: full,
        keys,
        sse: !!Reflect.getMetadata(SSE_METADATA, fn),
      });
    }
  }
  return out;
}

/** Every `/api/...` path written in the web app's source, with `${…}` as a parameter. */
function screenPaths(): string[] {
  const found = new Set<string>();
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(e.name)) {
        const src = fs.readFileSync(p, 'utf8');
        for (const m of src.matchAll(/[`'"](\/api\/[^`'"\s]*)[`'"]/g)) {
          const clean = m[1]
            .replace(/\$\{[^}]*\}/g, ':p')
            .split('?')[0]
            .replace(/\/$/, '');
          found.add(clean);
        }
      }
    }
  };
  walk(path.join(ROOT, 'apps/web/src'));
  return [...found].sort();
}

function matches(route: string, screen: string) {
  const a = route.split('/');
  const b = screen.split('/');
  if (a.length !== b.length) return false;
  return a.every(
    (seg, i) => seg === b[i] || seg.startsWith(':') || b[i].startsWith(':') || b[i].includes(':p'),
  );
}

describe('Every endpoint a screen calls, as every role', () => {
  it('the permission guard refuses exactly the roles the matrix says lack the keys', async () => {
    const routes = nestRoutes();
    const screens = screenPaths();
    expect(routes.length).toBeGreaterThan(500);
    expect(screens.length).toBeGreaterThan(50);

    const walked: Route[] = [];
    const unmatched: string[] = [];
    for (const s of screens) {
      const hits = routes.filter((r) => matches(r.path, s));
      if (hits.length === 0) unmatched.push(s);
      for (const h of hits)
        if (!walked.some((x) => x.method === h.method && x.path === h.path)) walked.push(h);
    }
    // Requests that would end the test's own sessions are not walked. Nor are streams: a
    // holder's request never ends. GET /api/stream/metrics got its key in K4 (D11); its guard is
    // proven by the test after this one.
    const skip = /^\/api\/auth\/(logout|logout-all|refresh)$/;
    const toWalk = walked.filter((r) => !skip.test(r.path) && !r.sse && r.keys.length > 0);
    expect(toWalk.length).toBeGreaterThan(60);

    const tokens: Record<string, string> = {};
    for (const role of ROLES)
      tokens[role] = (await makeEmployee(w, role, `Matrix${role.replace(' ', '')}`)).token;

    const holds = (role: string, keys: string[]) =>
      keys.every((k) => (expected.get(k) ?? []).includes(role));
    const wrong: string[] = [];
    let calls = 0;
    for (const r of toWalk) {
      const url = r.path.replace(/:[^/]+/g, 'x-t6-no-such-id');
      for (const role of ROLES) {
        const req = (w.http() as any)[r.method.toLowerCase()](url).set(w.as(tokens[role]));
        const res = await (['POST', 'PUT', 'PATCH'].includes(r.method)
          ? req.send({ __t6_probe: true })
          : req);
        calls++;
        const refusedByGuard =
          res.status === 403 && /Insufficient permissions/.test(JSON.stringify(res.body));
        if (holds(role, r.keys) === refusedByGuard) {
          wrong.push(`${r.method} ${r.path} as ${role}: ${res.status} (keys ${r.keys.join('+')})`);
        }
        if (res.status === 401) wrong.push(`${r.method} ${r.path} as ${role}: 401 (session lost)`);
      }
    }
    // Written out for the report: what was walked and what could not be matched.
    const out = path.join(ROOT, 'reports/proof/T6/phase2_rights_walk.txt');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(
      out,
      [
        `# T6 rights walk — ${new Date().toISOString()}`,
        `screen paths found in apps/web/src: ${screens.length}`,
        `API routes registered: ${routes.length}`,
        `routes walked (have a permission key, matched to a screen path): ${toWalk.length}`,
        `requests made (routes × ${ROLES.length} roles): ${calls}`,
        `mismatches: ${wrong.length}`,
        ...wrong.map((x) => `  ${x}`),
        `screen paths with no matching route (${unmatched.length}):`,
        ...unmatched.map((x) => `  ${x}`),
        'walked:',
        ...toWalk.map((r) => `  ${r.method} ${r.path}  [${r.keys.join(' + ')}]`),
      ].join('\n') + '\n',
    );
    expect(wrong).toEqual([]);
  });

  // The live metrics stream needs pos:dash:stream:read. A stream never ends, so the walk
  // above does not wait on it: here only the answer's head is read, then the request is dropped.
  it('the live metrics stream: refused to a waiter, open to a manager', async () => {
    const head = (token: string) =>
      new Promise<{ status: number; type: string }>((resolve, reject) => {
        const port = (w.app.getHttpServer().address() as { port: number }).port;
        const req = http.get(
          { host: '127.0.0.1', port, path: '/api/stream/metrics', headers: w.as(token) },
          (res) => {
            resolve({ status: res.statusCode ?? 0, type: String(res.headers['content-type']) });
            req.destroy();
          },
        );
        req.on('error', (e) => (e.message.includes('socket hang up') ? undefined : reject(e)));
        req.setTimeout(20000, () => req.destroy(new Error('no answer in 20 s')));
      });
    const waiter = await makeEmployee(w, 'Waiter', 'StreamWaiter');
    const manager = await makeEmployee(w, 'Manager', 'StreamManager');
    expect(await head(waiter.token)).toMatchObject({ status: 403 });
    const open = await head(manager.token);
    expect(open.status).toBe(200);
    expect(open.type).toContain('text/event-stream');
  });
});
