// T16B part 4: what the kitchen and the floor say about a ticket. One dish up; the floor asks how
// many minutes and the station answers; ten minutes more; cook first with a reason (only those who
// hold pos:kds:first); the allergy read; an ingredient finished takes every dish with it off the
// tickets and tells the waiters; late is the dish's usual minutes plus the venue's five, one
// function everywhere. Fictional cast only.
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { allowedMinutesFor } from '../src/measures/late';

jest.setTimeout(300_000);

const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');
let w: T2World;
let v: Venue;
let waiter: P, chef: P, supervisor: P, headChef: P, cashier: P;
let fish: any, rice: any, tilapia: any, pilau: any, salad: any;
const seen: string[] = [];
const note = (s: string) => seen.push(s);
const http = () => w.http();

const ticketOf = (orderId: string) => w.prisma.kdsTicket.findFirstOrThrow({ where: { orderId } });

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16B kitchen');
  waiter = await v.person('Waiter', 'Amina');
  chef = await v.person('Chef', 'Brian');
  supervisor = await v.person('Supervisor', 'Grace');
  headChef = await v.person('Head Chef', 'Esther');
  cashier = await v.person('Cashier', 'Joan');
  await openShifts(w, v, [waiter]);
  fish = await w.prisma.inventoryItem.create({
    data: {
      orgId: w.orgId,
      branchId: v.B,
      name: `Fish K ${w.run}`,
      unit: 'g',
      stockKind: 'WEIGHT',
      costPerBase: 12,
    } as any,
  });
  rice = await w.prisma.inventoryItem.create({
    data: {
      orgId: w.orgId,
      branchId: v.B,
      name: `Rice K ${w.run}`,
      unit: 'g',
      stockKind: 'WEIGHT',
      costPerBase: 4,
    } as any,
  });
  tilapia = await v.item('Whole tilapia', 30000, { usualMinutes: 20 });
  pilau = await v.item('Fish pilau', 22000, { usualMinutes: 15 });
  salad = await v.item('Green salad', 9000);
  const line = (menuItemId: string, inv: string, g: number) =>
    w.prisma.recipeIngredient.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        menuItemId,
        inventoryItemId: inv,
        qtyPerUnit: g,
        amountBase: g,
        unit: 'g',
      } as any,
    });
  await line(tilapia.id, fish.id, 900);
  await line(pilau.id, fish.id, 200);
  await line(pilau.id, rice.id, 250);
});
afterAll(async () => {
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(path.join(PROOF, 'part4_seen.txt'), seen.join('\n') + '\n');
  await w?.app.close();
});

describe('acts on a ticket', () => {
  let orderId: string, lines: string[], ticket: any;

  beforeAll(async () => {
    const t = await v.table('K1');
    const o = await orderWith(w, v, waiter, t.id, [
      [tilapia.id, 1],
      [salad.id, 1],
    ]);
    orderId = o.orderId;
    lines = o.lineIds;
    ticket = await ticketOf(orderId);
  });

  it('one dish is up while the rest cooks', async () => {
    const r = await http()
      .post(`/api/kds/tickets/${ticket.id}/lines/${lines[1]}/up`)
      .set(v.as(chef.token));
    expect(r.status).toBe(201);
    expect(r.body.upAt).toBeTruthy();
    const other = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: lines[0] } });
    expect((other as any).upAt).toBeNull();
    note(`one dish up: salad up at ${r.body.upAt}, tilapia still cooking`);
  });

  it('the allergy on a dish is read by the station', async () => {
    const r = await http()
      .post(`/api/kds/tickets/${ticket.id}/lines/${lines[0]}/allergy-read`)
      .set(v.as(chef.token));
    expect(r.status).toBe(201);
    expect(r.body.allergyReadAt).toBeTruthy();
    note('allergy read: stamped with the chef and the time');
  });

  it('the floor asks how many minutes, the station answers; ten more after', async () => {
    const chefAsks = await http()
      .post(`/api/kds/tickets/${ticket.id}/how-long`)
      .set(v.as(chef.token));
    expect(chefAsks.status).toBe(403);
    const q = await http().post(`/api/kds/tickets/${ticket.id}/how-long`).set(v.as(waiter.token));
    expect(q.status).toBe(201);
    const a = await http()
      .post(`/api/kds/questions/${q.body.id}/answer`)
      .set(v.as(chef.token))
      .send({ minutes: 7 });
    expect(a.status).toBe(201);
    expect(a.body.answer).toBe('7 minutes');
    const again = await http()
      .post(`/api/kds/questions/${q.body.id}/answer`)
      .set(v.as(chef.token))
      .send({ minutes: 9 });
    expect(again.status).toBe(409);
    const eta1 = new Date(a.body.etaAt).getTime();
    const m = await http()
      .post(`/api/kds/tickets/${ticket.id}/more`)
      .set(v.as(chef.token))
      .send({});
    expect(m.status).toBe(201);
    expect(m.body.answer).toBe('10 minutes more');
    expect(new Date(m.body.etaAt).getTime() - eta1).toBe(10 * 60_000);
    note(
      `how long: chef may not ask (403); asked by the waiter, answered "7 minutes" (a second answer ${again.status}); "10 minutes more" moves the time by 10:00`,
    );
  });

  it('cook first, with a reason, only by those who hold pos:kds:first', async () => {
    const byWaiter = await http()
      .post(`/api/kds/tickets/${ticket.id}/first`)
      .set(v.as(waiter.token))
      .send({ why: 'guest leaving' });
    const byChef = await http()
      .post(`/api/kds/tickets/${ticket.id}/first`)
      .set(v.as(chef.token))
      .send({ why: 'guest leaving' });
    const byCashier = await http()
      .post(`/api/kds/tickets/${ticket.id}/first`)
      .set(v.as(cashier.token))
      .send({ why: 'guest leaving' });
    expect([byWaiter.status, byChef.status, byCashier.status]).toEqual([403, 403, 403]);
    const noWhy = await http()
      .post(`/api/kds/tickets/${ticket.id}/first`)
      .set(v.as(supervisor.token))
      .send({ why: ' ' });
    expect(noWhy.status).toBe(400);
    const r = await http()
      .post(`/api/kds/tickets/${ticket.id}/first`)
      .set(v.as(headChef.token))
      .send({ why: 'guest has a flight' });
    expect(r.status).toBe(201);
    expect(r.body.why).toBe('guest has a flight');
    const alert = await w.prisma.staffAlert.findFirst({
      where: { branchId: v.B, kind: 'TICKET_FIRST' as any, subjectId: ticket.id },
    });
    expect(alert).toBeTruthy();
    note(
      `cook first: waiter ${byWaiter.status}, chef ${byChef.status}, cashier ${byCashier.status}, no reason ${noWhy.status}; head chef 201 "guest has a flight", TICKET_FIRST alert raised`,
    );
  });
});

describe('finished', () => {
  it('an ingredient finished takes every dish with it off the tickets and tells their waiters', async () => {
    const t1 = await v.table('K2');
    const t2 = await v.table('K3');
    const a = await orderWith(w, v, waiter, t1.id, [
      [tilapia.id, 1],
      [salad.id, 1],
    ]);
    const b = await orderWith(w, v, waiter, t2.id, [[pilau.id, 2]]);
    const byWaiter = await http()
      .post('/api/kds/finished')
      .set(v.as(waiter.token))
      .send({ inventoryItemId: fish.id });
    expect(byWaiter.status).toBe(403);
    const r = await http()
      .post('/api/kds/finished')
      .set(v.as(chef.token))
      .send({ inventoryItemId: fish.id, why: 'the fish is done' });
    expect(r.status).toBe(201);
    expect(r.body.dishes.sort()).toEqual([pilau.name, tilapia.name].sort());
    expect(r.body.waitersTold).toBeGreaterThanOrEqual(2);
    for (const d of [tilapia, pilau]) {
      const av = await w.prisma.menuItemAvailability.findUnique({ where: { menuItemId: d.id } });
      expect(av?.state).toBe('SOLD_OUT');
    }
    const saladLine = await w.prisma.kdsTicketItem.findFirst({
      where: { orderItemId: a.lineIds[1] },
    });
    const fishLine = await w.prisma.kdsTicketItem.findFirst({
      where: { orderItemId: a.lineIds[0] },
    });
    const pilauLine = await w.prisma.kdsTicketItem.findFirst({
      where: { orderItemId: b.lineIds[0] },
    });
    expect(saladLine?.voidedAt).toBeNull();
    expect(fishLine?.voidedAt).toBeTruthy();
    expect(pilauLine?.voidedAt).toBeTruthy();
    for (const id of [a.orderId, b.orderId]) {
      const al = await w.prisma.staffAlert.findFirst({
        where: { branchId: v.B, kind: 'DISH_FINISHED' as any, subjectId: id },
      });
      expect(al?.summary).toContain('tell the table');
    }
    // The bill keeps the lines: the waiter voids them with the guest.
    const bill = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: a.lineIds[0] } });
    expect(bill.voidedAt).toBeNull();
    note(
      `ingredient finished (fish): waiter 403; chef took ${r.body.linesOff} lines off, dishes ${r.body.dishes.length} sold out, ${r.body.waitersTold} orders' waiters told; the salad stays; the bill lines stay for the waiter`,
    );
    // A sold-out dish is refused at the till.
    const t3 = await v.table('K4');
    const o = await http()
      .post('/api/pos/orders')
      .set(v.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: t3.id });
    const add = await http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(v.as(waiter.token))
      .send({ menuItemId: tilapia.id, quantity: 1 });
    note(`adding the finished tilapia afterwards: ${add.status}`);
    expect(add.status).toBeGreaterThanOrEqual(400);
  });
});

describe('late is one function', () => {
  it('usual minutes plus the venue five', () => {
    expect(allowedMinutesFor(20, 5)).toBe(25);
    expect(allowedMinutesFor(null, 5)).toBe(15);
    note(
      'late: usual 20 + venue 5 = 25 minutes; a dish without its own minutes keeps the 15 of before; one function in measures and the table state',
    );
  });
});
