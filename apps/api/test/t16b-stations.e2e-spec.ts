// T16B part 2 (V3-51): stations as records. The four of today become records with the same codes;
// the manager makes a second bar with its own store; closing it tonight moves its unmade tickets
// with its name on them; the day's close opens it again; a station in use is put away, never
// deleted. Fictional cast only.
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { StationsService } from '../src/modules/stations/stations.service';
import { StockService } from '../src/modules/stock/stock.service';

jest.setTimeout(300_000);

const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');
let w: T2World;
let v: Venue;
let manager: P, supervisor: P, waiter: P, bartender: P;
const seen: string[] = [];
const note = (s: string) => seen.push(s);
const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16B stations');
  manager = await v.person('Manager', 'Ruth');
  supervisor = await v.person('Supervisor', 'Grace');
  waiter = await v.person('Waiter', 'Amina');
  bartender = await v.person('Bartender', 'Peter');
  await openShifts(w, v, [waiter]);
});
afterAll(async () => {
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(path.join(PROOF, 'part2_seen.txt'), seen.join('\n') + '\n');
  await w?.app.close();
});

const store = (name: string) =>
  w.prisma.store.create({
    data: { orgId: w.orgId, branchId: v.B, name: `${name} ${w.run}`, kind: 'POINT' } as any,
  });

describe('stations as records', () => {
  let rooftop: any, bar: any, rooftopStore: any;

  it('the four of today are records with the same codes', async () => {
    const r = await http().get('/api/stations').set(v.as(waiter.token));
    expect(r.status).toBe(200);
    const codes = r.body.stations.map((s: any) => s.code);
    note(`the four of before: ${codes.join(', ')}`);
    expect(codes).toEqual(['KITCHEN', 'BAR', 'COLD_KITCHEN', 'DESSERT']);
    bar = r.body.stations.find((s: any) => s.code === 'BAR');
    expect(bar.kind).toBe('DRINKS');
  });

  it('the manager makes a second bar with its own store; a waiter and a supervisor may not', async () => {
    rooftopStore = await store('Rooftop store');
    const body = { name: 'Rooftop bar', kind: 'DRINKS', storeId: rooftopStore.id, lateMinutes: 8 };
    const wr = await http().post('/api/stations').set(v.as(waiter.token)).send(body);
    const sr = await http().post('/api/stations').set(v.as(supervisor.token)).send(body);
    expect([wr.status, sr.status]).toEqual([403, 403]);
    const r = await http().post('/api/stations').set(v.as(manager.token)).send(body);
    note(
      `manager makes "Rooftop bar": ${r.status} code ${r.body.code}; waiter ${wr.status}, supervisor ${sr.status}`,
    );
    expect(r.status).toBe(201);
    rooftop = r.body;
    expect(rooftop.code).toBe('ROOFTOP_BAR');
    expect(rooftop.storeId).toBe(rooftopStore.id);
  });

  it("two bars own stores: each bar's drinks leave its own store", async () => {
    const mainStore = await store('Main bar store');
    await http()
      .patch(`/api/stations/${bar.id}`)
      .set(v.as(manager.token))
      .send({ storeId: mainStore.id });
    const stock = w.app.get(StockService);
    const ctx = { organizationId: w.orgId, branchId: v.B };
    const a = await stock.storeForStation(w.prisma as any, ctx, 'BAR', {
      station: 'BAR',
      stationId: null,
    });
    const b = await stock.storeForStation(w.prisma as any, ctx, 'BAR', {
      station: 'BAR',
      stationId: rooftop.id,
    });
    note(`a drink of the bar leaves "${a.name}"; a drink of the rooftop leaves "${b.name}"`);
    expect(a.id).toBe(mainStore.id);
    expect(b.id).toBe(rooftopStore.id);
  });

  it('closing the rooftop tonight moves its unmade tickets with its name; new sends follow', async () => {
    const drink = await v.item('Passion cocktail', 15000, {
      itemType: 'DRINK',
      station: 'BAR',
      stationId: rooftop.id,
    });
    const t1 = await orderWith(w, v, waiter, (await v.table('R1')).id, [[drink.id, 2]]);
    const tk = await w.prisma.kdsTicket.findFirstOrThrow({ where: { orderId: t1.orderId } });
    expect(tk.stationId).toBe(rooftop.id);
    expect(tk.station).toBe('BAR');
    const byWaiter = await http()
      .post(`/api/stations/${rooftop.id}/close`)
      .set(v.as(waiter.token))
      .send({ sendToId: bar.id });
    expect(byWaiter.status).toBe(403);
    const toKitchen = await http()
      .post(`/api/stations/${rooftop.id}/close`)
      .set(v.as(supervisor.token))
      .send({
        sendToId: (
          await w.prisma.station.findFirstOrThrow({ where: { branchId: v.B, code: 'KITCHEN' } })
        ).id,
      });
    expect([toKitchen.status, toKitchen.body.code]).toEqual([400, 'KIND']);
    const c = await http()
      .post(`/api/stations/${rooftop.id}/close`)
      .set(v.as(supervisor.token))
      .send({ sendToId: bar.id, why: 'Rain on the roof' });
    note(`supervisor closes the rooftop to the bar: ${c.status}, moved ${c.body.moved}`);
    expect(c.status).toBe(201);
    expect(c.body.moved).toBe(1);
    const moved = await w.prisma.kdsTicket.findUniqueOrThrow({ where: { id: tk.id } });
    expect(moved.stationId).toBe(bar.id);
    expect(moved.movedFromStationId).toBe(rooftop.id);
    expect((moved.metadata as any).movedFrom.name).toBe('Rooftop bar');
    const alert = await w.prisma.staffAlert.findFirst({
      where: { branchId: v.B, kind: 'STATION_CLOSED' as any, subjectId: rooftop.id },
    });
    note(`told: ${alert?.summary}`);
    expect(alert).not.toBeNull();
    const t2 = await orderWith(w, v, waiter, (await v.table('R2')).id, [[drink.id, 1]]);
    const tk2 = await w.prisma.kdsTicket.findFirstOrThrow({ where: { orderId: t2.orderId } });
    note(
      `a drink sent after the close goes to ${tk2.stationId === bar.id ? 'the bar' : tk2.stationId}, "${(tk2.metadata as any)?.movedFrom?.words}"`,
    );
    expect(tk2.stationId).toBe(bar.id);
    expect((tk2.metadata as any).movedFrom.name).toBe('Rooftop bar');
    // The bartender sees both on the bar's lane.
    const lane = await http().get(`/api/stations/${bar.id}/tickets`).set(v.as(bartender.token));
    expect(lane.status).toBe(200);
  });

  it("the day's close opens it again", async () => {
    const s = await w.prisma.station.findUniqueOrThrow({ where: { id: rooftop.id } });
    expect(s.closedTonightAt).not.toBeNull();
    const n = await w.app
      .get(StationsService)
      .openAfterClose(
        w.prisma as any,
        { organizationId: w.orgId, branchId: v.B },
        s.closedTonightDay!,
      );
    const after = await w.prisma.station.findUniqueOrThrow({ where: { id: rooftop.id } });
    const ev = await w.prisma.stationEvent.findFirst({
      where: { stationId: rooftop.id, what: 'OPENED_BY_CLOSE' },
    });
    note(
      `the close of ${s.closedTonightDay} opens ${n} station(s); rooftop open: ${!after.closedTonightAt}`,
    );
    expect(after.closedTonightAt).toBeNull();
    expect(after.redirectToId).toBeNull();
    expect(ev).not.toBeNull();
  });

  it('a station in use is put away, never deleted', async () => {
    const used = await http()
      .post(`/api/stations/${rooftop.id}/put-away`)
      .set(v.as(manager.token))
      .send({});
    note(
      `putting away the rooftop (dishes and tickets on it): ${used.status} ${used.body.code ?? ''}`,
    );
    expect([used.status, used.body.code]).toEqual([409, 'STILL_USED']);
    const spare = await http()
      .post('/api/stations')
      .set(v.as(manager.token))
      .send({ name: 'Juice corner', kind: 'DRINKS' });
    const away = await http()
      .post(`/api/stations/${spare.body.id}/put-away`)
      .set(v.as(manager.token))
      .send({});
    expect([200, 201]).toContain(away.status);
    const list = await http().get('/api/stations').set(v.as(manager.token));
    const all = await http().get('/api/stations?all=true').set(v.as(manager.token));
    expect(list.body.stations.map((s: any) => s.id)).not.toContain(spare.body.id);
    expect(all.body.stations.map((s: any) => s.id)).toContain(spare.body.id);
    expect(await w.prisma.station.count({ where: { id: spare.body.id } })).toBe(1);
    note(`"Juice corner" put away: ${away.status}; still a row; seen only with all=true`);
  });
});
