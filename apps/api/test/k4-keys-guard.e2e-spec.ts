// Every right guards something, and every route checks a right or is on a written list.
// Read from the running app (Nest's own route metadata, as t6-rights-matrix does), the seeded
// database and the one rights file, packages/db/prisma/rights.ts:
// 0. every key a route, a code check or a report asks for, and every seeded key, has its line
// in rights.ts (the file is read on its own here, so a deleted line is seen even though the
// seed, reading the same file, would no longer make its row).
//   1. every seeded key is checked by a route's PermissionGuard, by a check in code
//      (CODE_CHECKS, each proven against its file), or by a report of the report book;
// or it is retired in rights.ts. A retired key that is checked is an error too.
// 2. every key a route asks for has a seeded row, or is `no row` in rights.ts
//      (ops:* for Nimbus's own staff; hms:read:* is an API-key scope).
//   3. every route with a key has PermissionGuard in its guard chain (a key without the guard
//      guards nothing).
//   4. every route without a key matches ROUTES_WITHOUT_KEY.
// Each check is also run on a planted fault inside the test, so it is seen red on every run.
import * as fs from 'fs';
import * as path from 'path';
import { DiscoveryService, ModulesContainer, MetadataScanner } from '@nestjs/core';
import { PATH_METADATA, METHOD_METADATA, GUARDS_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { bootWorld, T2World } from './support/t2-helpers';
import { PERMISSIONS_KEY } from '../src/common/decorators';
import { PermissionGuard } from '../src/common/guards';
import { REPORTS } from '../src/modules/stock/report-book.service';
import { CODE_CHECKS, ROUTES_WITHOUT_KEY } from './support/k4-rights-lists';
import { RIGHTS } from '../../../packages/db/prisma/rights';

jest.setTimeout(300000);

const ROOT = path.resolve(__dirname, '../../..');
const inFile = new Set(RIGHTS.map((r) => r.key));

export interface KeyedRoute {
  route: string;
  keys: string[];
  permissionGuard: boolean;
}

function routesOf(w: T2World): KeyedRoute[] {
  const discovery = new DiscoveryService(w.app.get(ModulesContainer));
  const scanner = new MetadataScanner();
  const out: KeyedRoute[] = [];
  for (const wrapper of discovery.getControllers()) {
    const { instance, metatype } = wrapper as any;
    if (!instance || !metatype) continue;
    const base = [].concat(Reflect.getMetadata(PATH_METADATA, metatype) ?? '')[0] as string;
    const classKeys: string[] = Reflect.getMetadata(PERMISSIONS_KEY, metatype) ?? [];
    const classGuards: unknown[] = Reflect.getMetadata(GUARDS_METADATA, metatype) ?? [];
    for (const name of scanner.getAllMethodNames(Object.getPrototypeOf(instance))) {
      const fn = instance[name];
      const m = Reflect.getMetadata(METHOD_METADATA, fn);
      if (m === undefined) continue;
      const sub = [].concat(Reflect.getMetadata(PATH_METADATA, fn) ?? '')[0] as string;
      // PermissionGuard reads the handler's keys first, else the class's (getAllAndOverride).
      const keys: string[] = Reflect.getMetadata(PERMISSIONS_KEY, fn) ?? classKeys;
      const guards: unknown[] = [
        ...classGuards,
        ...(Reflect.getMetadata(GUARDS_METADATA, fn) ?? []),
      ];
      const full = ('/api/' + [base, sub].filter(Boolean).join('/'))
        .replace(/\/+/g, '/')
        .replace(/\/$/, '');
      out.push({
        route: `${RequestMethod[m]} ${full}`,
        keys,
        permissionGuard: guards.includes(PermissionGuard),
      });
    }
  }
  return out.sort((a, b) => a.route.localeCompare(b.route));
}

/** The checks, as pure functions, so the planted faults below run through the same code. */
export function keysGuardingNothing(
  seeded: string[],
  routes: KeyedRoute[],
  codeKeys: Set<string>,
  retired: Set<string>,
) {
  const guarded = new Set<string>(codeKeys);
  for (const r of routes) if (r.permissionGuard) for (const k of r.keys) guarded.add(k);
  return {
    nothing: seeded.filter((k) => !guarded.has(k) && !retired.has(k)).sort(),
    retiredButChecked: [...retired].filter((k) => guarded.has(k)).sort(),
    guarded,
  };
}
export function keysWithoutRow(routes: KeyedRoute[], seeded: Set<string>, noRow: Set<string>) {
  const out = new Set<string>();
  for (const r of routes)
    for (const k of r.keys) if (!seeded.has(k) && !noRow.has(k)) out.add(`${k} (${r.route})`);
  return [...out].sort();
}
/** Keys asked for by a route, a code check or a report, or seeded, that have no line in the file. */
export function keysNotInFile(
  routes: KeyedRoute[],
  codeKeys: Set<string>,
  seeded: string[],
  file: Set<string>,
) {
  const out = new Set<string>();
  for (const r of routes) for (const k of r.keys) if (!file.has(k)) out.add(`${k} (${r.route})`);
  for (const k of codeKeys) if (!file.has(k)) out.add(`${k} (a check in code or a report)`);
  for (const k of seeded) if (!file.has(k)) out.add(`${k} (a seeded row)`);
  return [...out].sort();
}
export function keyedWithoutGuard(routes: KeyedRoute[]) {
  return routes.filter((r) => r.keys.length && !r.permissionGuard).map((r) => r.route);
}
export function keylessNotListed(routes: KeyedRoute[], list: { pattern: RegExp }[]) {
  return routes
    .filter((r) => r.keys.length === 0 && !list.some((l) => l.pattern.test(r.route)))
    .map((r) => r.route);
}

let w: T2World;
let routes: KeyedRoute[];
let seeded: string[];
let codeKeys: Set<string>;
const retired = new Set(RIGHTS.filter((r) => r.retired).map((r) => r.key));
const noRow = new Set(RIGHTS.filter((r) => !r.hasRow).map((r) => r.key));

beforeAll(async () => {
  w = await bootWorld();
  routes = routesOf(w);
  seeded = (await w.prisma.permission.findMany({ select: { action: true } })).map((p) => p.action);
  codeKeys = new Set([...CODE_CHECKS.map((c) => c.key), ...REPORTS.map((r) => r.key2)]);
});
afterAll(async () => w?.app.close());

describe('every right guards something (part 5)', () => {
  it('every key a route, a code check or a report asks for, and every seeded key, has its line in rights.ts', () => {
    expect(RIGHTS.length).toBeGreaterThan(300);
    expect(keysNotInFile(routes, codeKeys, seeded, inFile)).toEqual([]);
  });

  // A retired key has no route and the seed reads the same file, so the test above cannot see
  // its line go. The counts are pinned instead: adding or removing a key changes them here too.
  // L1 adds the books keys (its list is in reports/L1_REPORT.md, part 7): K4's 329 and 321 plus those.
  const L1_ADDED = 8;
  // T17 adds six, each with its route: day-flags:write, jobs:read, jobs:run, measures:read,
  // registers:read, trail:read (reports/T17_PROGRESS.md, T17-D12, D25, D26, D27, D28).
  const T17_ADDED = 6;
  // T19 adds fifteen (reports/T19_CONNECTIONS.md): fourteen on routes, pos:perm:person:grant
  // checked in code (CODE_CHECKS).
  const T19_ADDED = 15;
  // T21A adds thirteen (reports/T21A_CONNECTIONS.md): eleven on routes, pos:day:force-close and
  // pos:period:offline:accept-late checked in code (CODE_CHECKS).
  const T21A_ADDED = 13;
  // T16B adds fourteen (stations, dish life, prices, crates, bottles, moves, the gate).
  const T16B_ADDED = 14;
  const ADDED = L1_ADDED + T17_ADDED + T19_ADDED + T21A_ADDED + T16B_ADDED;
  it(`rights.ts holds ${329 + ADDED} keys: ${321 + ADDED} with a row, 8 without, 31 of them retired`, () => {
    expect({
      keys: RIGHTS.length,
      withRow: RIGHTS.filter((r) => r.hasRow).length,
      noRow: noRow.size,
      retired: retired.size,
    }).toEqual({ keys: 329 + ADDED, withRow: 321 + ADDED, noRow: 8, retired: 31 });
  });

  it('each check in code is really in the file it names', () => {
    const wrong = CODE_CHECKS.filter(
      (c) => !fs.readFileSync(path.join(ROOT, c.file), 'utf8').includes(c.needle),
    ).map((c) => `${c.key}: "${c.needle}" not in ${c.file}`);
    expect(wrong).toEqual([]);
    expect(CODE_CHECKS.length).toBeGreaterThan(3);
  });

  it('0 seeded keys guard nothing, and no retired key is still checked', () => {
    const r = keysGuardingNothing(seeded, routes, codeKeys, retired);
    const out = path.join(ROOT, 'reports/proof/K4/part5_keys_walk.txt');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(
      out,
      [
        `# K4 keys walk ${new Date().toISOString()}`,
        `seeded keys: ${seeded.length}`,
        `routes: ${routes.length}; with a key: ${routes.filter((x) => x.keys.length).length}; without: ${routes.filter((x) => !x.keys.length).length}`,
        `keys checked by a route guard, a code check or a report: ${r.guarded.size}`,
        `retired in rights.ts: ${retired.size}`,
        `seeded keys that guard nothing: ${r.nothing.length}`,
        ...r.nothing.map((k) => `  ${k}`),
        `retired keys still checked: ${r.retiredButChecked.length}`,
        ...r.retiredButChecked.map((k) => `  ${k}`),
        `route keys with no seeded row and not on the no-row list: ${keysWithoutRow(routes, new Set(seeded), noRow).length}`,
        ...keysWithoutRow(routes, new Set(seeded), noRow).map((k) => `  ${k}`),
        `routes with a key but no PermissionGuard: ${keyedWithoutGuard(routes).length}`,
        ...keyedWithoutGuard(routes).map((k) => `  ${k}`),
        `routes with no key, not on the written list: ${keylessNotListed(routes, ROUTES_WITHOUT_KEY).length}`,
        ...keylessNotListed(routes, ROUTES_WITHOUT_KEY).map((k) => `  ${k}`),
      ].join('\n') + '\n',
    );
    expect(seeded.length).toBeGreaterThan(250);
    expect(r.nothing).toEqual([]);
    expect(r.retiredButChecked).toEqual([]);
  });

  it('every key a route asks for has a row, or is on the no-row list', () => {
    expect(keysWithoutRow(routes, new Set(seeded), noRow)).toEqual([]);
  });

  it('every route with a key has PermissionGuard in its chain', () => {
    expect(routes.filter((r) => r.keys.length).length).toBeGreaterThan(400);
    expect(keyedWithoutGuard(routes)).toEqual([]);
  });

  it('every route with no key is on the written list', () => {
    expect(keylessNotListed(routes, ROUTES_WITHOUT_KEY)).toEqual([]);
  });

  // Each check seen red: the same functions, given one planted fault each.
  it('planted faults turn each check red', () => {
    // Each check, run with one planted fault, reports exactly that fault on top of what it
    // reports without it (so this holds whether or not the real tree is clean).
    const added = (withFault: string[], without: string[]) =>
      withFault.filter((x) => !without.includes(x));
    const base = keysGuardingNothing(seeded, routes, codeKeys, retired);
    const planted = keysGuardingNothing(
      [...seeded, 'k4:planted:nothing'],
      routes,
      codeKeys,
      retired,
    );
    expect(added(planted.nothing, base.nothing)).toEqual(['k4:planted:nothing']);
    const anyGuarded = [...base.guarded].sort()[0];
    expect(
      added(
        keysGuardingNothing(seeded, routes, codeKeys, new Set([...retired, anyGuarded]))
          .retiredButChecked,
        base.retiredButChecked,
      ),
    ).toEqual([anyGuarded]);
    const fake: KeyedRoute = {
      route: 'GET /api/k4/planted',
      keys: ['k4:planted:row'],
      permissionGuard: false,
    };
    const rows = new Set(seeded);
    expect(
      added(keysWithoutRow([...routes, fake], rows, noRow), keysWithoutRow(routes, rows, noRow)),
    ).toEqual(['k4:planted:row (GET /api/k4/planted)']);
    expect(added(keyedWithoutGuard([...routes, fake]), keyedWithoutGuard(routes))).toEqual([
      'GET /api/k4/planted',
    ]);
    expect(
      added(
        keylessNotListed([...routes, { ...fake, keys: [] }], ROUTES_WITHOUT_KEY),
        keylessNotListed(routes, ROUTES_WITHOUT_KEY),
      ),
    ).toEqual(['GET /api/k4/planted']);
    // A route key and a code-check key taken out of the file are both reported.
    const routeKey = routes.find((r) => r.keys.length && r.permissionGuard)!.keys[0];
    const codeKey = CODE_CHECKS[0].key;
    const fileWithout = new Set([...inFile].filter((k) => k !== routeKey && k !== codeKey));
    const missing = keysNotInFile(routes, codeKeys, seeded, fileWithout);
    expect(missing.some((m) => m.startsWith(`${routeKey} (`))).toBe(true);
    expect(missing.some((m) => m.startsWith(`${codeKey} (`))).toBe(true);
  });
});
