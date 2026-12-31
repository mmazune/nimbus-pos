/**
 * T17 Done-when 1: "server A" of the real case, a second process with the whole API on the same
 * database. It ticks the clock once at the venue's 02:00 for the real nightly comparison
 * (`measures.compare`), claims the run, says CLAIMED, and then holds the run's transaction for
 * `T17_WORK_MS` before doing the work: the test kills it there (SIGKILL, by its own pid), as a
 * server that stops in the middle of the night. Run by `node -r ts-node/register`.
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module';
import { JobsService } from '../../src/modules/jobs/jobs.service';
import type { JobHandler } from '../../src/modules/jobs/job-runner';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const at = new Date(env('T17_AT'));
  const branchId = env('T17_BRANCH');
  const workMs = Number(process.env.T17_WORK_MS ?? '60000');
  const jobs = app.get(JobsService);
  const real = ((jobs as any).runner.handlers as Map<string, JobHandler>).get('measures.compare');
  if (!real) throw new Error('measures.compare has no handler');
  const a = jobs.serverOf({ server: 'server-A', now: () => at });
  a.register('measures.compare', async (c) => {
    process.stdout.write(`CLAIMED ${c.run.id} ${c.run.token}\n`);
    await c.tx.$executeRaw`SELECT pg_sleep(${workMs / 1000})`;
    return real(c);
  });
  const r = await a.tick(at, { jobCodes: ['measures.compare'], scopeIds: [branchId] });
  process.stdout.write(`TICK ${JSON.stringify({ done: r.done.length, stale: r.stale.length })}\n`);
  await app.close();
}

main().catch((e) => {
  process.stderr.write(`server-A failed: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
