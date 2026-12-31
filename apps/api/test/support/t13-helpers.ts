// A fresh fictional branch inside the test database, with its own people, items and
// tables, so a probe that closes a day or counts every number in a branch is not disturbed by
// other specs' rows. Fictional cast only; passwords and PINs are made here and never written.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { T2World } from './t2-helpers';

export type P = { userId: string; token: string; firstName: string };

let seq = 0;
let pinSeq = 0;

export interface Venue {
  B: string;
  catId: string;
  as: (token: string) => Record<string, string>;
  person: (role: string, firstName: string) => Promise<P>;
  pinFor: (p: P, issuer: P) => Promise<string>;
  item: (
    name: string,
    price: number,
    extra?: Record<string, unknown>,
  ) => Promise<{ id: string; name: string }>;
  table: (label: string) => Promise<{ id: string }>;
}

export async function freshVenue(w: T2World, label: string): Promise<Venue> {
  const B = (
    await w.prisma.branch.create({
      data: { organizationId: w.orgId, name: `T13 ${label} ${w.run}` } as any,
    })
  ).id;
  const catId = (
    await w.prisma.category.create({
      data: { orgId: w.orgId, branchId: B, name: `T13 ${label} ${w.run}` } as any,
    })
  ).id;
  const as = (token: string) => ({ Authorization: `Bearer ${token}`, 'X-Branch-Id': B });
  const person = async (role: string, firstName: string): Promise<P> => {
    const password = `T13-${randomBytes(12).toString('base64url')}#1a`;
    const n = ++seq;
    const email = `t13.${role.replace(/\s/g, '').toLowerCase()}.${w.run}.${n}@example.test`;
    const r = await w.prisma.role.findFirstOrThrow({ where: { name: role, orgId: null } });
    const u = await w.prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 4),
        firstName,
        lastName: `T13 ${n}`,
      },
    });
    await w.prisma.userRole.create({ data: { userId: u.id, roleId: r.id } });
    await w.prisma.membership.create({
      data: {
        userId: u.id,
        organizationId: w.orgId,
        branchId: B,
        roleId: r.id,
        isDefaultBranch: true,
      },
    });
    await w.prisma.employee.create({
      data: {
        orgId: w.orgId,
        branchId: B,
        userId: u.id,
        employeeCode: `T13-${w.run}-${n}`,
        firstName,
        lastName: `T13 ${n}`,
        phone: `+256 700 000 ${String(100 + (n % 800)).padStart(3, '0')}`,
        hireDate: new Date('2026-01-05'),
        employmentType: 'PERMANENT',
      } as any,
    });
    const login = await w.http().post('/api/auth/login').send({ email, password });
    if (login.status !== 201) throw new Error(`login ${role} gave ${login.status}`);
    return { userId: u.id, token: login.body.accessToken, firstName };
  };
  const pinFor = async (p: P, issuer: P): Promise<string> => {
    const s = await w
      .http()
      .post(`/api/auth/users/${p.userId}/issue-quick-pin`)
      .set(as(issuer.token))
      .send({ branchId: B });
    if (s.status !== 201) throw new Error(`issue-quick-pin ${s.status} ${JSON.stringify(s.body)}`);
    const len: number = s.body.pinLength;
    for (let attempt = 0; attempt < 6; attempt++) {
      const base = String(Date.now() * 13 + ++pinSeq * 7919 + attempt * 31);
      let pin = base.slice(-len).padStart(len, '3');
      if (/^(\d)\1+$/.test(pin)) pin = pin.slice(0, -1) + ((Number(pin.slice(-1)) + 3) % 10);
      const r = await w
        .http()
        .post('/api/auth/pin-setup')
        .send({ setupToken: s.body.pinSetup.setupToken, pin, pinConfirm: pin });
      if (r.status === 200) return pin;
      if (r.status !== 409) throw new Error(`pin-setup ${r.status} ${JSON.stringify(r.body)}`);
    }
    throw new Error('no free PIN');
  };
  const item = (name: string, price: number, extra: Record<string, unknown> = {}) =>
    w.prisma.menuItem.create({
      data: {
        orgId: w.orgId,
        branchId: B,
        categoryId: catId,
        name: `${name} ${w.run}`,
        price,
        itemType: 'FOOD',
        station: 'KITCHEN',
        ...extra,
      } as any,
      select: { id: true, name: true },
    });
  const table = (label: string) =>
    w.prisma.table.create({
      data: { orgId: w.orgId, branchId: B, label: `${label}-${w.run}`, capacity: 4 },
      select: { id: true },
    });
  return { B, catId, as, person, pinFor, item, table };
}

/** Opens a shift for each (waiters and cashiers need one to write). */
export async function openShifts(w: T2World, v: Venue, people: P[]) {
  for (const p of people) {
    const s = await w.http().post('/api/shifts/open').set(v.as(p.token)).send({});
    if (![200, 201].includes(s.status)) throw new Error(`shift ${s.status}`);
  }
}

/** An order on a table with lines added (and sent, unless `send` is false). */
export async function orderWith(
  w: T2World,
  v: Venue,
  waiter: P,
  tableId: string,
  lines: [string, number][],
  send = true,
) {
  const o = await w
    .http()
    .post('/api/pos/orders')
    .set(v.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId });
  if (o.status !== 201) throw new Error(`order ${o.status} ${JSON.stringify(o.body)}`);
  const lineIds: string[] = [];
  for (const [menuItemId, quantity] of lines) {
    const a = await w
      .http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(v.as(waiter.token))
      .send({ menuItemId, quantity });
    if (a.status !== 201) throw new Error(`add ${a.status} ${JSON.stringify(a.body)}`);
    lineIds.push(a.body.id);
  }
  if (send) {
    const s = await w
      .http()
      .post(`/api/pos/orders/${o.body.id}/send`)
      .set(v.as(waiter.token))
      .send({});
    if (s.status >= 300) throw new Error(`send ${s.status} ${JSON.stringify(s.body)}`);
  }
  return { orderId: o.body.id as string, lineIds };
}
