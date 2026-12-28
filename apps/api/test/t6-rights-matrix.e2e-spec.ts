// T6 phase 2 — the rights matrix.
//  1. The seeded database matches docs/direction/rights-matrix.json (`proposed`, else `current`),
//     with the rulings recorded in packages/db/prisma/rights-rulings.ts (DEFERRED_KEYS: no row).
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
import { DEFERRED_KEYS, RIGHTS_RULINGS } from '../../../packages/db/prisma/rights-rulings';

jest.setTimeout(600000);

const ROOT = path.resolve(__dirname, '../../..');
const matrix = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'docs/direction/rights-matrix.json'), 'utf8'),
) as {
  roles: string[];
  keys: Record<string, { current?: string[]; proposed?: string[]; hasPermissionRow?: boolean }>;
};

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

/** Who should hold each key, by the matrix and the recorded rulings. */
function expectedHolders(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [k, v] of Object.entries(matrix.keys)) {
    out.set(k, [...(v.proposed ?? v.current ?? [])].sort());
  }
  for (const k of DEFERRED_KEYS) out.set(k, []);
  for (const [k, r] of Object.entries(RIGHTS_RULINGS)) out.set(k, [...r.holders].sort());
  return out;
}

let w: T2World;
const expected = expectedHolders();

beforeAll(async () => {
  w = await bootWorld();
});
afterAll(async () => w?.app.close());

describe('The seed matches rights-matrix.json (T6 phase 2)', () => {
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

  it('every key in the matrix has exactly its holders among the matrix roles', () => {
    const wrong: string[] = [];
    for (const [k, want] of expected) {
      const have = (actual.get(k) ?? []).filter((r) => matrix.roles.includes(r)).sort();
      if (JSON.stringify(have) !== JSON.stringify(want)) {
        wrong.push(`${k}: seeded [${have.join(', ')}], matrix [${want.join(', ')}]`);
      }
    }
    expect(wrong).toEqual([]);
    expect(expected.size).toBeGreaterThan(300);
  });

  // RF S22 (review v3): the check above walks only the keys the file lists, so a key the seed
  // grants and the file forgot was never compared (pos:menu:availability:write). Every key the
  // seed grants to a matrix role must have expected holders: a matrix row, a ruling, or deferred.
  it('every key the seed grants to a matrix role is in the matrix, a ruling or the deferred list', () => {
    const unlisted = [...actual.entries()]
      .filter(([k, roles]) => !expected.has(k) && roles.some((r) => matrix.roles.includes(r)))
      .map(([k, roles]) => `${k}: seeded [${roles.sort().join(', ')}]`)
      .sort();
    expect(unlisted).toEqual([]);
    // Control: the check saw the seed's grants (292 granted keys at T15).
    expect(actual.size).toBeGreaterThan(250);
  });

  // J1 (RF S22, second half): the file itself carries the row, with the five holders the seed
  // gives, and the two till routes (T15 2b(c)) are named under the keys that guard them.
  it('the matrix file has a row for pos:menu:availability:write and names the two till routes', () => {
    const file = matrix.keys as Record<
      string,
      { current?: string[]; proposed?: string[]; endpoints?: string[] }
    >;
    const row = file['pos:menu:availability:write'];
    expect(row).toBeDefined();
    expect([...(row?.proposed ?? row?.current ?? [])].sort()).toEqual([
      'Bartender',
      'Chef',
      'Manager',
      'Owner',
      'Supervisor',
    ]);
    expect(
      (actual.get('pos:menu:availability:write') ?? [])
        .filter((r) => matrix.roles.includes(r))
        .sort(),
    ).toEqual(['Bartender', 'Chef', 'Manager', 'Owner', 'Supervisor']);
    expect(file['onboarding:invitation:write']?.endpoints ?? []).toContain(
      'POST /api/onboarding/invitations/:id/accept-on-till',
    );
    expect(file['auth:credential-reset:write']?.endpoints ?? []).toContain(
      'POST /api/hr/employees/:id/credential-reset/complete-on-till',
    );
  });

  it('the deferred keys have no row and no holder (decision D8)', () => {
    for (const k of DEFERRED_KEYS) expect([k, rows.has(k)]).toEqual([k, false]);
  });

  it('R14 line 1: the manager holds every right except pos:hr:compensation:read', () => {
    const missing = [...rows].filter(
      (k) => !(actual.get(k) ?? []).includes('Manager') && !NOT_ROLE_RIGHTS.includes(k),
    );
    expect(missing).toEqual(['pos:hr:compensation:read']);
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

describe('Every endpoint a screen calls, as every role (T6 phase 2)', () => {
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
    // Requests that would end the test's own sessions are not walked. Nor are streams (K4): a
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

  // K4 D11: the live metrics stream needs pos:dash:stream:read. A stream never ends, so the walk
  // above does not wait on it: here only the answer's head is read, then the request is dropped.
  it('the live metrics stream: refused to a waiter, open to a manager (K4 D11)', async () => {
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
