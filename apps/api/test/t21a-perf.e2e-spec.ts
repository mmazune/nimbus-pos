// T21A 0i: the rights are read at every press. This measures the slowest routes at 60 presses a
// second, and counts the database reads of one rights answer, on the base and on T21A. The label
// (T21A_PERF_LABEL, default "run") names the proof file. Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { rightsHere } from '../src/common/auth/rights-here';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(600_000);

let w: T2World;
let v: Venue;
let manager: P, waiter: P, supervisor: P;
const PROOF = path.resolve(__dirname, '../../../reports/proof/T21A');
const LABEL = process.env.T21A_PERF_LABEL || 'run';

const ROUTES = [
  '/api/auth/me',
  '/api/rights/me',
  '/api/rights/open-tonight',
  '/api/approval-requests',
  '/api/pos/orders',
  '/api/tables',
  '/api/menu/items',
  '/api/day-close',
  '/api/tills',
  '/api/shifts/current',
  '/api/staff-alerts',
  '/api/settings/org',
  '/api/floor',
  '/api/kds/tickets',
  '/api/rights/stand-ins',
  '/api/rights/log',
];

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T21A perf');
  manager = await v.person('Manager', 'Moses');
  supervisor = await v.person('Supervisor', 'Grace');
  waiter = await v.person('Waiter', 'Amina');
  await openShifts(w, v, [waiter, supervisor]);
  const dish = await v.item('Rolex', 7000);
  for (let i = 0; i < 10; i++) {
    const t = await v.table(`PF${i}`);
    await orderWith(w, v, waiter, t.id, [[dish.id, 1]]);
  }
});
afterAll(async () => {
  await w?.app.close();
});

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

/** 60 presses a second for `seconds`, each timed from send to answer. */
async function press(route: string, token: string, seconds = 3) {
  const times: number[] = [];
  const codes: Record<number, number> = {};
  const all: Promise<void>[] = [];
  const t0 = Date.now();
  for (let i = 0; i < 60 * seconds; i++) {
    const due = t0 + (i * 1000) / 60;
    const wait = due - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const s = performance.now();
    all.push(
      w
        .http()
        .get(route)
        .set(v.as(token))
        .then((r) => {
          times.push(performance.now() - s);
          codes[r.status] = (codes[r.status] ?? 0) + 1;
        }),
    );
  }
  await Promise.all(all);
  return {
    route,
    n: times.length,
    p50: +pct(times, 50).toFixed(1),
    p95: +pct(times, 95).toFixed(1),
    max: +Math.max(...times).toFixed(1),
    codes,
  };
}

it('the slowest routes at 60 presses a second, and the reads of one rights answer', async () => {
  // How many database calls one rights answer makes (each delegate call counted).
  let calls = 0;
  const counting = new Proxy(w.prisma as any, {
    get(target, prop) {
      const d = target[prop];
      if (d && typeof d === 'object' && typeof d.findMany === 'function') {
        return new Proxy(d, {
          get(dt, m) {
            const f = dt[m];
            if (typeof f !== 'function') return f;
            return (...a: unknown[]) => {
              calls++;
              return f.apply(dt, a);
            };
          },
        });
      }
      if (typeof d === 'function' && String(prop).startsWith('$query')) {
        return (...a: unknown[]) => {
          calls++;
          return d.apply(target, a);
        };
      }
      return d;
    },
  });
  await rightsHere(counting, manager.userId, { organizationId: w.orgId, branchId: v.B });
  const readsOfOneAnswer = calls;
  // Warm up once, then press each route.
  for (const r of ROUTES) await w.http().get(r).set(v.as(manager.token));
  const rows = [] as Awaited<ReturnType<typeof press>>[];
  for (const r of ROUTES) rows.push(await press(r, manager.token));
  rows.sort((a, b) => b.p95 - a.p95);
  const slowest = rows.slice(0, 10);
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(
    path.join(PROOF, `part0i_perf_${LABEL}.json`),
    JSON.stringify({ label: LABEL, readsOfOneAnswer, slowest, all: rows }, null, 2),
  );
  expect(rows.every((r) => r.n === 180)).toBe(true);
});
