import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';

/**
 * T19: what the one resolver costs a request. JwtStrategy reads `rightsHere` on every request
 * for a branch (T19-D3). This measures `GET /api/auth/me` for a branch, the call every screen
 * waits on before it draws, and writes the figures to reports/proof/T19/resolver_timing.txt.
 * The bound is loose (a busy machine): it catches a resolver that costs seconds, not ms.
 */
jest.setTimeout(120_000);

let w: T2World;
let v: Venue;
let store: P;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T19 timing');
  store = await v.person('Store Manager', 'Halima');
});
afterAll(async () => {
  await w?.app.close();
});

it('a request for a branch, with the resolver, answers in milliseconds', async () => {
  const times: number[] = [];
  for (let i = 0; i < 40; i++) {
    const t0 = process.hrtime.bigint();
    const r = await w.http().get('/api/auth/me').set(v.as(store.token));
    times.push(Number(process.hrtime.bigint() - t0) / 1e6);
    expect(r.status).toBe(200);
  }
  const sorted = [...times].sort((a, b) => a - b);
  const p50 = sorted[Math.floor(sorted.length / 2)];
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  const line = `GET /api/auth/me for a branch, store keeper, 40 calls: p50 ${p50.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms, max ${sorted[sorted.length - 1].toFixed(1)} ms`;
  const dir = path.join(__dirname, '../../../reports/proof/T19');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'resolver_timing.txt'), line + '\n');
  expect(p50).toBeLessThan(250);
});
