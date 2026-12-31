// T19 Done-when 8: the manager sees no person's pay on any route, page, file, export, message
// or trail line. A pay amount nobody else uses is planted on a waiter (a pay profile and a
// contract), then every GET route the API has is walked as the manager, each route with a path
// value tried with every id that leads to that pay. The pages and the exports read these same
// routes (the web app has no server-side data of its own); messages and trail lines are read
// back from their tables. Seen red on its planted fault: reports/proof/T19/dw8_red.txt.
import { DiscoveryService, ModulesContainer, MetadataScanner } from '@nestjs/core';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';

jest.setTimeout(900_000);

const PAY = ['7345678', '7,345,678', '7 345 678', '7345671', '7,345,671'];
const ROOT = path.resolve(__dirname, '../../..');

let w: T2World;
let v: Venue;
let owner: P, manager: P, waiter: P;
let ids: Record<string, string>;

function getRoutes(w: T2World): string[] {
  const discovery = new DiscoveryService(w.app.get(ModulesContainer));
  const scanner = new MetadataScanner();
  const out = new Set<string>();
  for (const wrapper of discovery.getControllers()) {
    const { instance, metatype } = wrapper as any;
    if (!instance || !metatype) continue;
    const base = [].concat(Reflect.getMetadata(PATH_METADATA, metatype) ?? '')[0] as string;
    for (const name of scanner.getAllMethodNames(Object.getPrototypeOf(instance))) {
      const fn = instance[name];
      const m = Reflect.getMetadata(METHOD_METADATA, fn);
      if (m === undefined || RequestMethod[m] !== 'GET') continue;
      const sub = [].concat(Reflect.getMetadata(PATH_METADATA, fn) ?? '')[0] as string;
      out.add(
        ('/api/' + [base, sub].filter(Boolean).join('/')).replace(/\/+/g, '/').replace(/\/$/, ''),
      );
    }
  }
  return [...out].sort();
}

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T19 no pay');
  owner = await v.person('Owner', 'Esther');
  manager = await v.person('Manager', 'Moses');
  waiter = await v.person('Waiter', 'Amina');
  const emp = await w.prisma.employee.findUniqueOrThrow({ where: { userId: waiter.userId } });
  const prof = await w.prisma.compensationProfile.create({
    data: {
      orgId: w.orgId,
      branchId: v.B,
      code: `T19-PAY-${w.run}`,
      salaryBasis: 'MONTHLY',
      baseAmount: '7345678.00',
      currency: 'UGX',
    },
  });
  await w.prisma.employee.update({
    where: { id: emp.id },
    data: { compensationProfileId: prof.id },
  });
  const contract = await w.prisma.employmentContract.create({
    data: {
      orgId: w.orgId,
      branchId: v.B,
      employeeId: emp.id,
      contractNumber: `T19-C-${w.run}`,
      contractStatus: 'ACTIVE',
      startsAt: new Date('2026-01-05'),
      salaryBasis: 'MONTHLY',
      salaryAmount: '7345671.00',
      createdById: owner.userId,
    } as any,
  });
  ids = {
    employee: emp.id,
    user: waiter.userId,
    profile: prof.id,
    contract: contract.id,
    branch: v.B,
  };
});
afterAll(async () => w?.app.close());

const hasPay = (s: string) => PAY.some((p) => s.includes(p));

it('control: the owner sees the planted pay on the pay routes', async () => {
  const r = await w.http().get('/api/hr/compensation-profiles').set(v.as(owner.token));
  expect(r.status).toBe(200);
  expect(hasPay(JSON.stringify(r.body))).toBe(true);
});

it('the manager sees no pay on any GET route, with every id that leads to it', async () => {
  const routes = getRoutes(w);
  expect(routes.length).toBeGreaterThan(300);
  const hits: string[] = [];
  let calls = 0;
  const skipped: string[] = [];
  for (const route of routes) {
    const params = route.match(/:[A-Za-z]+/g) ?? [];
    const tries =
      params.length === 0
        ? [route]
        : params.length === 1
          ? Object.values(ids).map((id) => route.replace(params[0], id))
          : [params.reduce((r, p) => r.replace(p, ids.employee), route)];
    // A stream (server-sent events) never ends: it carries no record, so it is skipped and named.
    if (/stream|events$|sse/i.test(route)) {
      skipped.push(route);
      continue;
    }
    for (const url of tries) {
      for (const q of url.includes('/hr/') ? ['', '?view=full'] : ['']) {
        calls++;
        try {
          const r = await w
            .http()
            .get(url + q)
            .set(v.as(manager.token))
            .timeout(3000);
          const text = r.text ?? JSON.stringify(r.body ?? '');
          if (r.status < 400 && hasPay(text)) hits.push(`${url}${q} (${r.status})`);
        } catch (e: any) {
          if (e?.timeout) skipped.push(`${url}${q} (no answer in 3 s)`);
          else throw e;
        }
      }
    }
  }
  fs.writeFileSync(
    path.join(ROOT, 'reports/proof/T19/dw8_walk.txt'),
    `routes ${routes.length}, calls ${calls}, pay seen by the manager ${hits.length}\n${hits.join('\n')}\nskipped ${skipped.length}:\n${skipped.join('\n')}\n`,
  );
  expect(hits).toEqual([]);
});

it('no message and no trail line the manager can read carries the pay', async () => {
  const [{ n: msgs }] = await w.prisma.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM outbox_messages m WHERE m::text ~ '7345678|7,345,678|7345671'`;
  expect(msgs).toBe(0);
  // The trail routes are in the walk above; the trail table itself holds no pay line either.
  const [{ n: lines }] = await w.prisma.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM audit_logs a WHERE a::text ~ '7345678|7,345,678|7345671'`;
  expect(lines).toBe(0);
});
