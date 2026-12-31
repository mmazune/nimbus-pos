/**
 * T17 part 1 (Done-when 3): "server A", a second process on the same database. It ticks the
 * runner once for one test job at the clock it is given; the job's work writes one effect and
 * then takes `T17_WORK_MS` inside its transaction (a slow night, or the moment it is killed).
 * The test starts it, waits for "EFFECT", and then either kills it (SIGKILL, by its own pid) or
 * lets it finish late. Run by `node -r ts-node/register`.
 */
import { PrismaClient } from '@prisma/client';
import { JobRunner } from '../../src/modules/jobs/job-runner';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};

async function main() {
  const db = new PrismaClient();
  const at = new Date(env('T17_AT'));
  const code = env('T17_JOB');
  const workMs = Number(process.env.T17_WORK_MS ?? '2000');
  const runner = new JobRunner(db, {
    server: 'server-A',
    now: () => at,
    fence: process.env.T17_NO_LEASE !== '1',
    log: (line) => process.stdout.write(`FAILED ${line}\n`),
  });
  runner.register(code, async ({ tx, run, server }) => {
    await tx.$executeRaw`INSERT INTO t17_effects (run_id, server, token) VALUES (${run.id}, ${server}, ${run.token})`;
    process.stdout.write(`EFFECT ${run.id} ${run.token}\n`);
    await tx.$executeRaw`SELECT pg_sleep(${workMs / 1000})`;
    return { by: server };
  });
  const r = await runner.tick(at, { jobCodes: [code], scopeIds: ['*'] });
  process.stdout.write(`TICK ${JSON.stringify({ done: r.done.length, stale: r.stale.length, failed: r.failed.length })}\n`);
  await db.$disconnect();
}

main().catch((e) => {
  process.stderr.write(`server-A failed: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
