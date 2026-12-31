import { spawn, ChildProcess } from 'child_process';
import { join } from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { JobRunner, localTimeOn } from '../src/modules/jobs/job-runner';
import { JobsService } from '../src/modules/jobs/jobs.service';

/**
 * T17 part 1: the clock (Done-when 3). Two servers on one database, one killed mid-run: the run's
 * work is kept once. Three missed nights are caught up; a job that only matters now runs once.
 * Three tries, then it says so. Times are the venue's. The clock is moved by the test: the only
 * waiting is a second process doing its work.
 *
 * Seen red without the lease: `T17_NO_LEASE=1` runs both servers without the fence
 * (reports/proof/T17/part1_red_no_lease.txt).
 */
jest.setTimeout(300000);

const NO_LEASE = process.env.T17_NO_LEASE === '1';
let w: T2World;
let v: Venue;
let manager: P;
const tag = `${Date.now().toString(36)}`;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T17-CLK');
  manager = await v.person('Manager', 'Peter');
  // The effect a test job leaves: one row per kept try. Dropped at the end.
  await w.prisma.$executeRawUnsafe(
    'CREATE TABLE IF NOT EXISTS t17_effects (run_id TEXT NOT NULL, server TEXT NOT NULL, token INT NOT NULL, business_day TEXT)',
  );
});

afterAll(async () => {
  if (!w) return;
  await w.prisma.$executeRawUnsafe('DROP TABLE IF EXISTS t17_effects');
  // The test's own jobs are put away (switched off), not removed: nothing is deleted.
  await w.prisma.$executeRaw`UPDATE jobs SET enabled = false WHERE code LIKE ${'test.' + tag + '%'}`;
  await w.app.close();
});

async function job(
  name: string,
  o: { scope?: 'GLOBAL' | 'BRANCH'; catchUp?: 'EACH_DAY' | 'ONCE'; every?: number | null; at?: string | null; lease?: number; tries?: number },
) {
  const code = `test.${tag}.${name}`;
  await w.prisma.$executeRaw`
    INSERT INTO jobs (code, name, what, scope, catch_up, every_minutes, at_local, max_tries, lease_seconds, enabled, updated_at)
    VALUES (${code}, ${name}, 'a job of the test', ${o.scope ?? 'GLOBAL'}::"JobScope", ${o.catchUp ?? 'ONCE'}::"JobCatchUp",
            ${o.at ? null : (o.every ?? 1)}, ${o.at ?? null}, ${o.tries ?? 3}, ${o.lease ?? 5}, true, now())`;
  return code;
}

const effects = (runId: string) =>
  w.prisma.$queryRaw<{ server: string; token: number; business_day: string | null }[]>`
    SELECT server, token, business_day FROM t17_effects WHERE run_id = ${runId} ORDER BY token`;
const runsOf = (code: string) =>
  w.prisma.$queryRaw<{ id: string; state: string; tries: number; token: number; claimed_by: string | null; due_at: Date; business_day: string | null; error: string | null }[]>`
    SELECT id, state::text, tries, token, claimed_by, due_at, business_day, error FROM job_runs WHERE job_code = ${code} ORDER BY due_at`;

/** Server B, in this process, with its own name. */
const serverB = (handler: (c: any) => Promise<any>, code: string) => {
  const r = new JobRunner(w.prisma, { server: 'server-B', fence: !NO_LEASE });
  r.register(code, handler);
  return r;
};
const writesEffect = async ({ tx, run, server }: any) => {
  await tx.$executeRaw`INSERT INTO t17_effects (run_id, server, token, business_day) VALUES (${run.id}, ${server}, ${run.token}, ${run.businessDay})`;
  return { by: server };
};

/** Starts server A for one job at a clock time; resolves when its work has written its effect. */
function startA(code: string, at: Date, workMs: number) {
  const child: ChildProcess = spawn(
    process.execPath,
    ['-r', 'ts-node/register', join(__dirname, 'support', 't17-server-a.ts')],
    {
      cwd: join(__dirname, '..'),
      env: {
        ...process.env,
        TS_NODE_TRANSPILE_ONLY: '1',
        T17_AT: at.toISOString(),
        T17_JOB: code,
        T17_WORK_MS: String(workMs),
        T17_NO_LEASE: NO_LEASE ? '1' : '0',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let out = '';
  const exited = new Promise<number | null>((ok) => child.on('exit', (c) => ok(c)));
  const effect = new Promise<string>((ok, no) => {
    const t = setTimeout(() => no(new Error(`server A wrote nothing: ${out}`)), 90_000);
    child.stdout!.on('data', (d) => {
      out += String(d);
      const m = out.match(/EFFECT (\S+) (\d+)/);
      if (m) {
        clearTimeout(t);
        ok(m[1]);
      }
    });
    child.stderr!.on('data', (d) => (out += String(d)));
  });
  return { child, effect, exited, output: () => out };
}

describe('T17 part 1: the clock', () => {
  it('two servers, one killed mid-run (SIGKILL, by its pid): the job ran once to its end', async () => {
    const code = await job('kill', { lease: 10 });
    const at = new Date('2027-01-09T10:00:00Z');
    const a = startA(code, at, 4000);
    const runId = await a.effect;
    expect(a.child.pid).toBeGreaterThan(0);
    a.child.kill('SIGKILL');
    await a.exited;
    // Server B, past A's lease (the clock moved, not slept), takes the run over and finishes it.
    const b = serverB(writesEffect, code);
    const r = await b.tick(new Date(at.getTime() + 11_000), { jobCodes: [code], scopeIds: ['*'] });
    expect(r.done).toEqual([runId]);
    const [run] = await runsOf(code);
    expect(run).toMatchObject({ state: 'DONE', tries: 2, token: 2, claimed_by: 'server-B' });
    expect(await effects(runId)).toEqual([{ server: 'server-B', token: 2, business_day: run.business_day }]);
  });

  it('a slow server that wakes after its lease was taken over keeps nothing: one effect, not two', async () => {
    const code = await job('slow', { lease: 10 });
    const at = new Date('2027-01-09T11:00:00Z');
    const a = startA(code, at, 3000);
    const runId = await a.effect;
    // While A is still at work, B takes the run over (A's lease is over on the moved clock).
    const b = serverB(writesEffect, code);
    const r = await b.tick(new Date(at.getTime() + 11_000), { jobCodes: [code], scopeIds: ['*'] });
    expect(r.done).toEqual([runId]);
    expect(await a.exited).toBe(0);
    expect(a.output()).toMatch(NO_LEASE ? /"done":1/ : /"stale":1/);
    // The red, without the lease: both kept their work.
    const [run] = await runsOf(code);
    expect(await effects(runId)).toEqual([{ server: 'server-B', token: 2, business_day: run.business_day }]);
    expect(run).toMatchObject({ state: 'DONE', claimed_by: 'server-B', token: 2 });
  });

  it('the same due time planned by two servers at once is one run', async () => {
    const code = await job('twice', { every: 15 });
    const at = new Date('2027-01-09T12:07:00Z');
    const r1 = new JobRunner(w.prisma, { server: 's1' });
    const r2 = new JobRunner(w.prisma, { server: 's2' });
    await Promise.all([r1.plan(at, { jobCodes: [code] }), r2.plan(at, { jobCodes: [code] })]);
    const runs = await runsOf(code);
    expect(runs).toHaveLength(1);
    expect(runs[0].due_at.toISOString()).toBe('2027-01-09T12:00:00.000Z');
  });

  it("three missed nights are caught up, each for its own business day, at the venue's 02:00", async () => {
    const code = await job('nightly', { scope: 'BRANCH', catchUp: 'EACH_DAY', at: '02:00' });
    const zone = (await w.prisma.branch.findUniqueOrThrow({ where: { id: v.B } })).timezone ?? 'Africa/Kampala';
    // The last night it ran: the night of 5 January (due 02:00 on the 6th, the venue's time).
    const lastDue = localTimeOn('2027-01-06', '02:00', zone);
    await w.prisma.$executeRaw`
      INSERT INTO job_runs (id, job_code, scope_id, org_id, branch_id, due_at, business_day, state, tries, finished_at)
      VALUES (${'jr-' + tag + '-last'}, ${code}, ${v.B}, ${w.orgId}, ${v.B}, ${lastDue}, '2027-01-05', 'DONE', 1, ${lastDue})`;
    // The power came back on the 9th at 03:00: the nights of the 6th, 7th and 8th were missed.
    const now = localTimeOn('2027-01-09', '03:00', zone);
    const b = serverB(writesEffect, code);
    const r = await b.tick(now, { jobCodes: [code], scopeIds: [v.B] });
    expect(r.done).toHaveLength(3);
    const runs = (await runsOf(code)).filter((x) => x.state === 'DONE' && x.id !== `jr-${tag}-last`);
    expect(runs.map((x) => x.business_day)).toEqual(['2027-01-06', '2027-01-07', '2027-01-08']);
    expect(runs.map((x) => x.due_at.toISOString())).toEqual(
      ['2027-01-07', '2027-01-08', '2027-01-09'].map((d) => localTimeOn(d, '02:00', zone).toISOString()),
    );
    if (zone === 'Africa/Kampala') expect(runs[0].due_at.toISOString()).toBe('2027-01-06T23:00:00.000Z');
    // A second tick at the same moment plans nothing more.
    expect((await b.tick(now, { jobCodes: [code], scopeIds: [v.B] })).planned).toBe(0);
  });

  it('a job that only matters now runs once after a long gap, not once for each missed beat', async () => {
    const code = await job('now', { every: 15 });
    const b = serverB(writesEffect, code);
    await b.tick(new Date('2027-01-09T06:00:00Z'), { jobCodes: [code] });
    const r = await b.tick(new Date('2027-01-09T09:05:00Z'), { jobCodes: [code] });
    expect(r.done).toHaveLength(1);
    const runs = await runsOf(code);
    // One row for the job, put back to due for each beat (T17-D16): it never piles up.
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ state: 'DONE' });
    expect(runs[0].due_at.toISOString()).toBe('2027-01-09T09:00:00.000Z');
  });

  it('three tries, then it gives up and says so: the trail and an alert for the venue', async () => {
    const code = await job('broken', { scope: 'BRANCH', every: 60 });
    const svc = w.app.get(JobsService);
    const b = svc.serverOf({ server: 'server-B' });
    b.register(code, async () => {
      throw new Error('the printer of the test is out of paper');
    });
    const t0 = new Date('2027-01-09T07:00:00Z');
    await b.tick(t0, { jobCodes: [code], scopeIds: [v.B] });
    await b.tick(new Date(t0.getTime() + 2 * 60_000), { jobCodes: [code], scopeIds: [v.B] });
    const last = await b.tick(new Date(t0.getTime() + 7 * 60_000), { jobCodes: [code], scopeIds: [v.B] });
    expect(last.gaveUp).toHaveLength(1);
    const [run] = await runsOf(code);
    expect(run).toMatchObject({ state: 'GAVE_UP', tries: 3 });
    expect(run.error).toMatch(/out of paper/);
    const said = await w.prisma.auditLog.findFirst({ where: { action: 'JOB_GAVE_UP', entityId: run.id } });
    expect(said).toBeTruthy();
    const alert = await w.prisma.staffAlert.findFirst({ where: { branchId: v.B, kind: 'JOB_GAVE_UP' as any, subjectId: code, state: 'OPEN' } });
    expect(alert).toBeTruthy();
    const seen = await w.http().get('/api/alerts/needs-you').set(v.as(manager.token));
    expect(JSON.stringify(seen.body)).toContain(code);
  });
});
