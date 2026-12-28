// K4 Done-when 3: every kept route's answer, before and after the clean-up: no field lost.
//
// Two modes, chosen by K4_SHAPES in the shell:
//   K4_SHAPES=record   walk every GET route as the venue's owner and write the field paths of each
//                      answer to reports/proof/K4/route_shapes_before.json (run once, on the tree
//                      before any removal, on a database with the demo venue loaded).
//   K4_SHAPES=compare  walk again and fail if a route that is still registered lost a field path
//                      it had before, or if a route that was there is gone without being on
//                      REMOVED_BY_K4 below. Run on a fresh demo-venue database after the removals.
//   (unset)            the default e2e run: only the route-list half (no data needed).
//
// Field paths: `a.b`, arrays as `a[].b` (the union over every element). A route that answered with
// no fields before (an empty list) cannot lose any; the record prints how many answers had fields.
import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { DiscoveryService, ModulesContainer, MetadataScanner } from '@nestjs/core';
import { PATH_METADATA, METHOD_METADATA, SSE_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { bootWorld, T2World } from './support/t2-helpers';

jest.setTimeout(900000);

const ROOT = path.resolve(__dirname, '../../..');
const FIXTURE = path.join(ROOT, 'reports/proof/K4/route_shapes_before.json');
const MODE = process.env.K4_SHAPES ?? '';

/**
 * Routes K4 took out on purpose (parts 2, 3, 4), each with the part that did it. A route missing
 * after the clean-up that is not listed here fails the test.
 */
export const REMOVED_BY_K4: Record<string, string> = {
  // Part 2: the unified approvals inbox (no screen; approval-requests and each source's route decide)
  'GET /api/approvals': 'part 2',
  'GET /api/approvals/:id': 'part 2',
  'POST /api/approvals/:id/decide': 'part 2',
  // Part 3: staff insights parked (code at archive/pre-cleanup-2026-12; its tables stay)
  'GET /api/staff/weights': 'part 3',
  'PATCH /api/staff/weights': 'part 3',
  'GET /api/staff/insights': 'part 3',
  'GET /api/staff/insights/:employeeId': 'part 3',
  'POST /api/staff/insights/generate': 'part 3',
  'POST /api/staff/awards': 'part 3',
  'GET /api/staff/awards': 'part 3',
  'POST /api/staff/promotion-suggestions/generate': 'part 3',
  'GET /api/staff/promotion-suggestions': 'part 3',
  'PATCH /api/staff/promotion-suggestions/:id/decision': 'part 3',
  // Part 4: the 24 old report generators (no screen called them; the report book answers them)
  ...Object.fromEntries(
    [
      'shift-end',
      'daily-sales',
      'payment-mix',
      'top-items',
      'sales-by-category',
      'sales-by-hour',
      'open-closed-orders',
      'discounts-summary',
      'voids-summary',
      'refunds-summary',
      'cash-variance',
      'cash-movements',
      'stock-variance',
      'wastage-summary',
      'low-stock',
      'reservation-summary',
      'reservation-deposits',
      'reservation-no-shows',
      'event-summary',
      'event-bookings',
      'event-checkins',
      'anomaly-summary',
      'high-risk-actors',
      'staff-operations',
    ].map((p) => [`POST /api/reports/${p}`, 'part 4']),
  ),
};

/**
 * Differences in a kept route's answer that come from a removal, each with its cause. The key is
 * the exact line the compare prints; the test fails if one is not seen (no stale entries).
 */
export const EXPECTED_BY_K4: Record<string, string> = {
  'GET /api/audit/timeline: lost data[].metadataPreview.returned, data[].metadataPreview.status, data[].metadataPreview.total':
    'those three fields were the metadata of UNIFIED_APPROVAL_VIEWED, the audit event only the removed GET /api/approvals wrote (unified-approvals.service.ts:131 at d12ae04f); the walk called it before, so its event was on the timeline',
};

interface Route {
  method: string;
  path: string;
  /** A server-sent-events stream: it never ends, so it is listed but never walked. */
  sse?: boolean;
}

function nestRoutes(w: T2World): Route[] {
  const discovery = new DiscoveryService(w.app.get(ModulesContainer));
  const scanner = new MetadataScanner();
  const out: Route[] = [];
  for (const wrapper of discovery.getControllers()) {
    const { instance, metatype } = wrapper as any;
    if (!instance || !metatype) continue;
    const base = [].concat(Reflect.getMetadata(PATH_METADATA, metatype) ?? '')[0] as string;
    for (const name of scanner.getAllMethodNames(Object.getPrototypeOf(instance))) {
      const fn = instance[name];
      const m = Reflect.getMetadata(METHOD_METADATA, fn);
      if (m === undefined) continue;
      const sub = [].concat(Reflect.getMetadata(PATH_METADATA, fn) ?? '')[0] as string;
      const full = ('/api/' + [base, sub].filter(Boolean).join('/'))
        .replace(/\/+/g, '/')
        .replace(/\/$/, '');
      out.push({
        method: RequestMethod[m],
        path: full,
        sse: !!Reflect.getMetadata(SSE_METADATA, fn),
      });
    }
  }
  return out.sort((a, b) => `${a.method} ${a.path}`.localeCompare(`${b.method} ${b.path}`));
}

/** Field paths of a JSON answer. */
export function fieldPaths(v: unknown, prefix = '', out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) {
    for (const x of v) fieldPaths(x, `${prefix}[]`, out);
  } else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      const p = prefix ? `${prefix}.${k}` : k;
      out.add(p);
      fieldPaths(x, p, out);
    }
  }
  return out;
}

/** The first `id` in an answer, to fill a `:param` of the route under it. */
function firstId(v: unknown): string | null {
  if (Array.isArray(v)) {
    for (const x of v) {
      const id = firstId(x);
      if (id) return id;
    }
    return null;
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.id === 'string') return o.id;
    for (const k of ['data', 'items', 'rows', 'results']) {
      const id = firstId(o[k]);
      if (id) return id;
    }
  }
  return null;
}

// Requests that would end the session or stream for ever are not walked.
const SKIP = /^\/api\/(auth\/(logout|logout-all|refresh)|.*\/stream|.*\/events\/sse|.*\/sse)$/;

let w: T2World;
beforeAll(async () => {
  w = await bootWorld();
});
afterAll(async () => w?.app.close());

let owners = 0;
/** The venue with the most orders (the demo venue when it is loaded) and an owner made for it. */
async function venueOwner() {
  const branches = await w.prisma.order.groupBy({
    by: ['branchId'],
    _count: { _all: true },
    orderBy: { _count: { branchId: 'desc' } },
    take: 1,
  });
  const branchId = branches[0]?.branchId ?? w.branchId;
  const branch = await w.prisma.branch.findUniqueOrThrow({
    where: { id: branchId },
    select: { organizationId: true },
  });
  const password = `K4-${randomBytes(12).toString('base64url')}#1a`;
  const email = `k4.shapes.${w.run}.${++owners}@example.test`;
  const role = await w.prisma.role.findUniqueOrThrow({ where: { name: 'Owner' } });
  const user = await w.prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(password, 4),
      firstName: 'Shapes',
      lastName: 'K4',
    },
  });
  await w.prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
  await w.prisma.membership.create({
    data: {
      userId: user.id,
      organizationId: branch.organizationId,
      branchId,
      roleId: role.id,
      isDefaultBranch: true,
    },
  });
  const r = await w.http().post('/api/auth/login').send({ email, password });
  if (r.status !== 201) throw new Error(`login gave ${r.status}`);
  return {
    branchId,
    headers: { Authorization: `Bearer ${r.body.accessToken}`, 'X-Branch-Id': branchId },
  };
}

async function walk() {
  const routes = nestRoutes(w);
  const gets = routes.filter((r) => r.method === 'GET' && !r.sse && !SKIP.test(r.path));
  const { headers } = await venueOwner();
  const answers: Record<string, { status: number; fields: string[] }> = {};
  const bodies = new Map<string, unknown>();
  // Parameter-free routes first, so a `:id` route can take an id from the list above it.
  const ordered = [...gets].sort(
    (a, b) => (a.path.match(/:/g)?.length ?? 0) - (b.path.match(/:/g)?.length ?? 0),
  );
  for (const r of ordered) {
    let url = r.path;
    if (url.includes(':')) {
      const parent = url.slice(0, url.lastIndexOf('/'));
      const id = parent.includes(':') ? null : firstId(bodies.get(parent));
      url = url.replace(/:[^/]+/g, id ?? 'x-k4-no-such-id');
    }
    let res: { status: number; body: unknown };
    try {
      res = await w.http().get(url).set(headers).timeout(20000);
    } catch {
      // A route that does not answer in 20 s is written down as status 0 and walked again after.
      res = { status: 0, body: {} };
    }
    const body = res.body;
    bodies.set(r.path, body);
    answers[`GET ${r.path}`] = { status: res.status, fields: [...fieldPaths(body)].sort() };
  }
  return { routes: routes.map((r) => `${r.method} ${r.path}`), answers };
}

describe('K4 route shapes (Done-when 3)', () => {
  it('every route registered before the clean-up is still there or is on the removed list', async () => {
    const now = new Set(nestRoutes(w).map((r) => `${r.method} ${r.path}`));
    expect(now.size).toBeGreaterThan(500);
    if (!fs.existsSync(FIXTURE)) {
      // Before the record exists there is nothing to compare; record mode writes it.
      expect(MODE).toBe('record');
      return;
    }
    const before = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')) as { routes: string[] };
    const gone = before.routes.filter((r) => !now.has(r) && !REMOVED_BY_K4[r]);
    expect(gone).toEqual([]);
    // Control: the list is not empty and every removed route really is gone.
    expect(before.routes.length).toBeGreaterThan(500);
    const stillThere = Object.keys(REMOVED_BY_K4).filter((r) => now.has(r));
    expect(stillThere).toEqual([]);
  });

  (MODE ? it : it.skip)(`answers: ${MODE || 'skipped (K4_SHAPES unset)'}`, async () => {
    // Some GET routes create what they read on first use (a branch's store, procurement
    // suggestions), so the first walk warms the venue up and the second is the one compared.
    await walk();
    const got = await walk();
    const withFields = Object.values(got.answers).filter((a) => a.fields.length > 0).length;
    const ok = Object.values(got.answers).filter((a) => a.status === 200).length;
    if (MODE === 'record') {
      fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
      fs.writeFileSync(
        FIXTURE,
        JSON.stringify(
          {
            recordedAt: new Date().toISOString(),
            note: 'K4 before-snapshot: GET answers as the demo venue owner; fields are paths',
            getRoutesWalked: Object.keys(got.answers).length,
            answered200: ok,
            answersWithFields: withFields,
            routes: got.routes,
            answers: got.answers,
          },
          null,
          1,
        ) + '\n',
      );
      console.log(
        `K4 shapes recorded: ${got.routes.length} routes, ${Object.keys(got.answers).length} GETs walked, ${ok} answered 200, ${withFields} with fields`,
      );
      expect(withFields).toBeGreaterThan(100);
      return;
    }
    const before = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')) as {
      answers: Record<string, { status: number; fields: string[] }>;
    };
    const lost: string[] = [];
    const opened: string[] = [];
    const expected: string[] = [];
    let compared = 0;
    let skipped = 0;
    for (const [route, was] of Object.entries(before.answers)) {
      if (REMOVED_BY_K4[route]) {
        skipped++;
        continue;
      }
      const is = got.answers[route];
      if (!is) {
        lost.push(`${route}: not walked after`);
        continue;
      }
      compared++;
      // A refusal before (part 5: the key had no row, so even the owner got 403) carried no data
      // to lose: its fields were the error body. Listed as opened, never as lost.
      if (was.status === 403 && is.status !== 403) {
        opened.push(`${route}: ${was.status} -> ${is.status}`);
        continue;
      }
      if (was.status !== is.status) lost.push(`${route}: status ${was.status} -> ${is.status}`);
      const have = new Set(is.fields);
      const missing = was.fields.filter((f) => !have.has(f));
      if (!missing.length) continue;
      const line = `${route}: lost ${missing.join(', ')}`;
      if (EXPECTED_BY_K4[line]) expected.push(`${line}  (${EXPECTED_BY_K4[line]})`);
      else lost.push(line);
    }
    const out = path.join(ROOT, 'reports/proof/K4/route_shapes_compare.txt');
    fs.writeFileSync(
      out,
      [
        `# K4 route shapes compared ${new Date().toISOString()}`,
        `GET routes compared: ${compared}; answered 200 now: ${ok}; with fields now: ${withFields}`,
        `GET routes on the removed list, not compared: ${skipped}`,
        `fields lost: ${lost.length}`,
        ...lost.map((x) => `  ${x}`),
        `expected differences, each with its cause: ${expected.length}`,
        ...expected.map((x) => `  ${x}`),
        `opened by part 5 (refused with 403 before, answered now): ${opened.length}`,
        ...opened.map((x) => `  ${x}`),
      ].join('\n') + '\n',
    );
    // Every route of the before-snapshot is either compared or on the removed list.
    expect(compared + skipped).toBe(Object.keys(before.answers).length);
    expect(compared).toBeGreaterThan(250);
    expect(lost).toEqual([]);
    // Every expected difference was really seen (the list holds nothing stale).
    expect(expected.length).toBe(Object.keys(EXPECTED_BY_K4).length);
  });
});
