// T16B Done-when 6: every old answer about stations, menu, tickets and stock, read on a copy of the
// demo venue with the clock frozen, written to a file so that the answers before this run and after
// it can be laid side by side. It runs only when T16B_OLD_ANSWERS names the file to write; in the
// full suite it is skipped. A probe manager is made on the copy (the same way each time) because
// the demo venue's passwords are shown once and kept nowhere.
import * as bcrypt from 'bcrypt';
import { randomBytes, createHash } from 'crypto';
import * as fs from 'fs';
import { bootWorld, T2World } from './support/t2-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { clock } from '../src/common/clock';

jest.setTimeout(600_000);

const OUT = process.env.T16B_OLD_ANSWERS;
const run = OUT ? describe : describe.skip;

/** Fields whose value is a fresh id or a moment of this read, never a fact of the venue. */
const VOLATILE = new Set(['version', 'generatedAt', 'asOf', 'now', 'serverTime']);

function stable(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const k of Object.keys(v as object).sort()) {
      if (VOLATILE.has(k)) continue;
      o[k] = stable((v as Record<string, unknown>)[k]);
    }
    return o;
  }
  return v;
}

run('T16B old answers on the demo venue', () => {
  let w: T2World;
  afterAll(async () => {
    clock.reset();
    if (w) await w.app.close();
  });

  it('reads every old route of stations, menu, tickets and stock', async () => {
    assertDisposableEventDb();
    w = await bootWorld();
    const branch = await w.prisma.branch.findFirstOrThrow({
      where: { name: { startsWith: 'Tapas Downtown' } },
      select: { id: true, organizationId: true },
    });
    const newest = await w.prisma.order.findFirstOrThrow({
      where: { branchId: branch.id },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    // The clock stands 10 minutes after the newest bill, on every copy.
    const frozen = new Date(newest.createdAt.getTime() + 10 * 60_000);
    clock.set(() => new Date(frozen.getTime()));

    const role = await w.prisma.role.findFirstOrThrow({ where: { name: 'Manager', orgId: null } });
    const email = 't16b.probe.manager@example.test';
    const password = `T16B-${randomBytes(12).toString('base64url')}#1a`;
    let u = await w.prisma.user.findUnique({ where: { email } });
    if (!u) {
      u = await w.prisma.user.create({
        data: {
          email,
          passwordHash: await bcrypt.hash(password, 4),
          firstName: 'Probe',
          lastName: 'Manager',
        },
      });
      await w.prisma.userRole.create({ data: { userId: u.id, roleId: role.id } });
      await w.prisma.membership.create({
        data: {
          userId: u.id,
          organizationId: branch.organizationId,
          branchId: branch.id,
          roleId: role.id,
          isDefaultBranch: true,
        },
      });
    } else {
      await w.prisma.user.update({
        where: { id: u.id },
        data: { passwordHash: await bcrypt.hash(password, 4) },
      });
    }
    const login = await w.http().post('/api/auth/login').send({ email, password });
    expect(login.status).toBe(201);
    const h = { Authorization: `Bearer ${login.body.accessToken}`, 'X-Branch-Id': branch.id };

    const items = await w.prisma.menuItem.findMany({
      where: { branchId: branch.id },
      orderBy: { name: 'asc' },
      select: { id: true },
      take: 12,
    });
    const orders = await w.prisma.order.findMany({
      where: { branchId: branch.id },
      orderBy: { orderNumber: 'asc' },
      select: { id: true },
      take: 6,
    });
    const stores = await w.prisma.store.findMany({
      where: { branchId: branch.id },
      select: { id: true },
    });
    const routes: string[] = [
      '/api/menu/catalog',
      '/api/menu/workspace',
      '/api/menu/items',
      '/api/menu/items?activeOnly=true',
      '/api/menu/navigation',
      '/api/menu/categories',
      '/api/menu/modifier-groups',
      '/api/menu/browse-groups',
      '/api/menu/availability',
      '/api/menu/availability/unavailable',
      '/api/menu/availability/yesterday',
      '/api/menu/availability/stock',
      ...items.map((i) => `/api/menu/items/${i.id}`),
      ...items.map((i) => `/api/menu/items/${i.id}/servings`),
      ...items.map((i) => `/api/menu/items/${i.id}/modifier-groups`),
      ...items.map((i) => `/api/inventory/recipes/${i.id}`),
      ...items.map((i) => `/api/inventory/recipes/${i.id}/cost`),
      ...items.map((i) => `/api/cost/items/${i.id}`),
      '/api/kds/queue',
      '/api/kds/queue?station=KITCHEN',
      '/api/kds/queue?station=BAR',
      '/api/kds/queue?station=COLD_KITCHEN',
      '/api/kds/queue?station=DESSERT',
      '/api/kds/queue?pageSize=200',
      '/api/kds/stations',
      '/api/kds/ready',
      '/api/kds/sla-config/KITCHEN',
      '/api/kds/sla-config/BAR',
      '/api/floor/state',
      ...orders.map((o) => `/api/pos/orders/${o.id}`),
      '/api/stores',
      ...stores.map((s) => `/api/stores/${s.id}/suggestion`),
      '/api/store-requests',
      '/api/to-buy',
      '/api/cost-changes',
      '/api/stock/levels',
      '/api/stock/servings-left',
      '/api/stock/movements',
      '/api/stock/count-tasks',
      '/api/cost/items',
      '/api/cost/no-cost',
      '/api/inventory/items',
      '/api/inventory/levels',
      '/api/inventory/batches',
      '/api/devices/printers/routes',
    ];
    const out: Record<string, { status: number; sha: string; body: unknown }> = {};
    for (const r of routes) {
      const res = await w.http().get(r).set(h);
      const body = stable(res.body);
      const sha = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 16);
      out[r.replace(/[a-z0-9]{25}/g, (id) => `<${id.slice(-6)}>`)] = {
        status: res.status,
        sha,
        body,
      };
    }
    fs.writeFileSync(OUT as string, JSON.stringify({ frozenAt: frozen, routes: out }, null, 1));
    expect(Object.keys(out).length).toBe(routes.length);
  });
});
