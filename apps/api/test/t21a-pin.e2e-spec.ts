// T21A part 1 (Done-when 3): one person, one PIN, in every house where they work. Set in the
// second house, it works in both; a clash inside one branch is refused without saying whose; the
// same digits may be another person's in another branch. With it the person signs in, answers
// and takes over a till in both. Fictional cast only; PINs are made here and never written.
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(240_000);

let w: T2World;
let a: Venue, b: Venue;
let managerA: P, waiterA: P, cashierA: P;
let ownerB: P, waiterB: P, cashierB: P;
let grace: P;

const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  a = await freshVenue(w, 'T21A pin first house');
  b = await freshVenue(w, 'T21A pin second house');
  await a.person('Owner', 'Esther');
  managerA = await a.person('Manager', 'Moses');
  waiterA = await a.person('Waiter', 'Amina');
  cashierA = await a.person('Cashier', 'Mercy');
  ownerB = await b.person('Owner', 'Esther B');
  waiterB = await b.person('Waiter', 'Brian');
  cashierB = await b.person('Cashier', 'Stella');
  // Grace is a supervisor in both houses.
  grace = await a.person('Supervisor', 'Grace');
  const sup = await w.prisma.role.findFirstOrThrow({ where: { name: 'Supervisor', orgId: null } });
  await w.prisma.membership.create({
    data: { userId: grace.userId, organizationId: w.orgId, branchId: b.B, roleId: sup.id },
  });
});
afterAll(async () => {
  await w?.app.close();
});

/** Issue a PIN at the branch, and the person sets exactly these digits. */
async function setPin(v: Venue, p: P, issuer: P, pin: string) {
  const s = await http()
    .post(`/api/auth/users/${p.userId}/issue-quick-pin`)
    .set(v.as(issuer.token))
    .send({ branchId: v.B });
  expect(s.status).toBe(201);
  const len: number = s.body.pinLength;
  const digits = pin.slice(0, len).padEnd(len, '7');
  const r = await http()
    .post('/api/auth/pin-setup')
    .send({ setupToken: s.body.pinSetup.setupToken, pin: digits, pinConfirm: digits });
  return { status: r.status, body: r.body, digits };
}

const signIn = (v: Venue, pin: string) =>
  http().post('/api/auth/quick-pin-login').send({ branchId: v.B, pin, platform: 'POS_DESKTOP' });

/** A six- or eight-digit PIN nobody in the test database will have picked. */
const fresh = (n: number) =>
  String(100000 + ((Date.now() * 7 + n * 7919) % 800000)).slice(0, 6) + '31';

it('one PIN, set in the second house, works in both; the person answers and takes over a till in both', async () => {
  const first = await setPin(a, grace, managerA, fresh(1));
  expect(first.status).toBe(200);
  expect((await signIn(a, first.digits)).status).toBe(201);
  // She sets a new one in the second house.
  const second = await setPin(b, grace, ownerB, fresh(2));
  expect(second.status).toBe(200);
  const inA = await signIn(a, second.digits);
  const inB = await signIn(b, second.digits);
  expect([inA.status, inB.status]).toEqual([201, 201]);
  // The old digits no longer open anything.
  expect((await signIn(a, first.digits)).status).toBe(401);
  expect((await signIn(b, first.digits)).status).toBe(401);

  // In each house: she answers a discount by her PIN at the waiter's terminal, and takes over the
  // cashier's till with a second PIN.
  for (const [v, waiter, cashier, boss] of [
    [a, waiterA, cashierA, managerA],
    [b, waiterB, cashierB, ownerB],
  ] as const) {
    const token = (v === a ? inA : inB).body.accessToken as string;
    const gracePin: P = { userId: grace.userId, token, firstName: 'Grace' };
    await openShifts(w, v, [waiter, cashier, gracePin]);
    const dish = await v.item('Goat stew', 40000);
    const t = await v.table('PIN');
    const bill = await orderWith(w, v, waiter, t.id, [[dish.id, 1]]);
    const ask = await http()
      .post(`/api/pos/orders/${bill.orderId}/discount-request`)
      .set(v.as(waiter.token))
      .send({ type: 'FIXED', value: 4000, reason: 'cold food' });
    expect(ask.status).toBe(201);
    const yes = await http()
      .post(`/api/approval-requests/${ask.body.id}/pin`)
      .set(v.as(waiter.token))
      .send({ decision: 'APPROVE', pin: second.digits });
    expect(yes.status).toBe(200);
    const till = await http()
      .post('/api/tills/open')
      .set(v.as(cashier.token))
      .send({ tillCode: `PIN-${w.run}-${v.B.slice(-4)}`, openingFloat: 50000 });
    expect(till.status).toBe(201);
    const secondPin = (await setPin(v, waiter, boss, fresh(v === a ? 3 : 4))).digits;
    const take = await http()
      .post(`/api/tills/${till.body.id}/take-over`)
      .set(v.as(token))
      .send({ counted: '50000', myPin: second.digits, secondPin });
    expect(take.status).toBe(200);
  }
});

it('a clash inside one branch is refused without saying whose; the same digits are fine in another branch', async () => {
  const p1 = await a.person('Waiter', 'Joan');
  const p2 = await a.person('Waiter', 'Musa');
  const p3 = await b.person('Waiter', 'Okello');
  const digits = fresh(5);
  const one = await setPin(a, p1, managerA, digits);
  expect(one.status).toBe(200);
  const clash = await setPin(a, p2, managerA, digits);
  expect([clash.status, clash.body.code]).toEqual([409, 'PIN_TAKEN']);
  expect(JSON.stringify(clash.body)).not.toMatch(/Joan|p1|userId/i);
  const other = await setPin(b, p3, ownerB, digits);
  expect(other.status).toBe(200);
  const inA = await signIn(a, one.digits);
  const inB = await signIn(b, one.digits);
  expect([inA.status, inA.body.user?.id]).toEqual([201, p1.userId]);
  expect([inB.status, inB.body.user?.id]).toEqual([201, p3.userId]);
});

// Done-when 3 (the demo PINs still work): a PIN written the way the demo venue's loader writes it
// (packages/db/demo-venue/load.ts:57 and :227: the old one-branch lookup on the person, a bcrypt
// hash, no set-up link, no person_pins row) signs in through the real route after T21A, and that
// first sign-in carries it to the person's other branch (D15).
it('a PIN written as the demo venue writes it, before T21A, still signs in, and is carried to the other house', async () => {
  const p = await a.person('Waiter', 'Lydia');
  const sup = await w.prisma.role.findFirstOrThrow({ where: { name: 'Waiter', orgId: null } });
  await w.prisma.membership.create({
    data: { userId: p.userId, organizationId: w.orgId, branchId: b.B, roleId: sup.id },
  });
  const digits = fresh(6).slice(0, 6);
  const pepper = process.env.QUICK_PIN_PEPPER ?? 'nimbus-dev-pin-pepper';
  const lookup = crypto.createHmac('sha256', pepper).update(`${a.B}:${digits}`).digest('hex');
  await w.prisma.user.update({
    where: { id: p.userId },
    data: {
      quickPinHash: await bcrypt.hash(digits, 10),
      pinLookupHash: lookup,
      quickPinEnabled: true,
      pinLength: 6,
      pinTier: 'LOW_6',
    } as any,
  });
  expect(await w.prisma.personPin.count({ where: { userId: p.userId } })).toBe(0);
  const inA = await signIn(a, digits);
  expect([inA.status, inA.body.user?.id]).toEqual([201, p.userId]);
  // Carried by that sign-in: the same digits now open the second house too.
  const inB = await signIn(b, digits);
  expect([inB.status, inB.body.user?.id]).toEqual([201, p.userId]);
});
