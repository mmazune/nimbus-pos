import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma';
import { assertDisposableEventDb } from './support/event-db-guard';

/**
 * T17: what every page that shows a figure answers on the demo venue (Tapas Downtown), so the
 * report can set the old answer beside the new one (part 6). It reads only, except POST
 * kpi/refresh, which writes one snapshot; run it on a clone of the demo copy, never on the copy.
 *
 *   T17_BASELINE=<label> loadmaster run api-e2e -- t17-baseline
 *
 * Writes reports/proof/T17/baseline/<label>.json. Skipped unless T17_BASELINE is set.
 * The owner's password is replaced by a random one made here and never written down.
 */
const label = process.env.T17_BASELINE;
const maybe = label ? describe : describe.skip;
jest.setTimeout(300000);

maybe('T17 baseline: every figure page on the demo venue', () => {
  it('reads and writes them down', async () => {
    assertDisposableEventDb();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = mod.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    await app.listen(0, '127.0.0.1');
    const port = (app.getHttpServer().address() as { port: number }).port;
    const http = () => request(`http://127.0.0.1:${port}`);
    const prisma = app.get(PrismaService);
    try {
      const branch = await prisma.branch.findFirstOrThrow({ where: { name: 'Tapas Downtown' } });
      const owner = await prisma.user.findFirstOrThrow({
        where: {
          memberships: { some: { branchId: branch.id, role: { name: 'Owner' } } },
        },
        orderBy: { createdAt: 'asc' },
      });
      const password = `T17-${randomBytes(12).toString('base64url')}#1a`;
      await prisma.user.update({
        where: { id: owner.id },
        data: { passwordHash: await bcrypt.hash(password, 4) },
      });
      const login = await http().post('/api/auth/login').send({ email: owner.email, password });
      expect(login.status).toBe(201);
      const h = { Authorization: `Bearer ${login.body.accessToken}`, 'X-Branch-Id': branch.id };
      const days = (
        await prisma.order.findMany({
          where: { branchId: branch.id },
          distinct: ['tradingDay'],
          select: { tradingDay: true },
        })
      )
        .map((o) => o.tradingDay)
        .filter((d): d is string => !!d)
        .sort();
      const out: Record<string, unknown> = { branchId: branch.id, days };
      const get = async (key: string, url: string) => {
        const r = await http().get(url).set(h);
        out[key] = { status: r.status, body: r.headers['content-type']?.includes('csv') ? r.text : r.body };
      };
      for (const u of ['owner', 'manager', 'today-summary', 'payment-mix', 'open-orders', 'low-stock', 'snapshots'])
        await get(`dash/${u}`, `/api/dash/${u}`);
      await get('owner/live', '/api/owner/live');
      await get('franchise/overview', '/api/franchise/overview');
      await get('day-close', '/api/day-close');
      const list = await http().get('/api/report-book').set(h);
      const keys: string[] = (list.body?.reports ?? list.body ?? []).map((r: any) => r.key);
      out.reportKeys = keys;
      const from = days[0];
      const to = days[days.length - 1];
      for (const d of days) {
        await get(`day-tax/${d}`, `/api/money/day-tax?day=${d}`);
        await get(`day-close/report/${d}`, `/api/day-close/report?day=${d}`);
      }
      for (const k of keys) {
        await get(`report-book/${k}`, `/api/report-book/${k}?from=${from}&to=${to}`);
        await get(`report-book/${k}.csv`, `/api/report-book/${k}?from=${from}&to=${to}&format=csv`);
      }
      const kpi = await http().post('/api/dash/kpi/refresh').set(h).send({});
      out['dash/kpi/refresh'] = { status: kpi.status, body: kpi.body };
      const dir = path.resolve(__dirname, '../../../reports/proof/T17/baseline');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${label}.json`), JSON.stringify(out, null, 1));
      // eslint-disable-next-line no-console
      console.log(`T17 baseline ${label}: ${Object.keys(out).length} answers, days ${days.join(', ')}`);
    } finally {
      await app.close();
    }
  });
});
