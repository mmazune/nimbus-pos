// T16B part 5: the stock acts a bar and a store needed. Waste, staff food, buffet and the owner's
// guests leave the station's own store; more than the limit thrown away takes two names even for
// a manager; pieces beside the weight (1 fish and 1,350 g); bottles and kegs; another bottle
// poured; crates and empties by brewery, a lost crate a loss with a name; goods nobody ordered
// take a second name; refused at the gate with a photo and a reason (never ours); the date on
// the box; a delivery counted by half and resumed; a request withdrawn; the rest of a short
// issue; stock sent station to station and signed at both ends. Fictional cast only.
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { StockService } from '../src/modules/stock/stock.service';

jest.setTimeout(300_000);

const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');
let w: T2World;
let v: Venue;
let manager: P, supervisor: P, bartender: P, headBartender: P, storeKeeper: P, chef: P, waiter: P;
let supervisorPin: string;
let fish: any, gin: any, vodka: any, beer: any;
let mainBar: any, rooftop: any, kitchen: any, mainBarStore: any, rooftopStore: any;
const seen: string[] = [];
const note = (s: string) => seen.push(s);
const http = () => w.http();
const ctx = () => ({ organizationId: w.orgId, branchId: v.B });

const onHand = async (storeId: string, inventoryItemId: string) =>
  (await w.prisma.storeLevel.findFirst({ where: { storeId, inventoryItemId } }))?.onHand ?? 0;
const put = (storeId: string, inventoryItemId: string, amount: number) =>
  w.app.get(StockService).move(w.prisma as any, ctx(), {
    storeId,
    inventoryItemId,
    amount,
    type: 'OPENING',
    refType: 'T16B test',
  });

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16B stock');
  manager = await v.person('Manager', 'Ruth');
  supervisor = await v.person('Supervisor', 'Grace');
  bartender = await v.person('Bartender', 'Peter');
  headBartender = await v.person('Head Bartender', 'Sarah');
  storeKeeper = await v.person('Store Manager', 'Daniel');
  chef = await v.person('Chef', 'Brian');
  waiter = await v.person('Waiter', 'Amina');
  supervisorPin = await v.pinFor(supervisor, manager);
  const inv = (
    name: string,
    unit: string,
    stockKind: string,
    costPerBase: number,
    extra: Record<string, unknown> = {},
  ) =>
    w.prisma.inventoryItem.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        name: `${name} ${w.run}`,
        unit,
        stockKind,
        costPerBase,
        ...extra,
      } as any,
    });
  fish = await inv('Tilapia S', 'g', 'WEIGHT', 20, { pieceWord: 'fish' });
  gin = await inv('Gin S', 'ml', 'VOLUME', 60, { packSize: 750 });
  vodka = await inv('Vodka S', 'ml', 'VOLUME', 50, { packSize: 750 });
  beer = await inv('Lager S', 'ml', 'VOLUME', 8, { packSize: 500 });
  const store = (name: string) =>
    w.prisma.store.create({
      data: { orgId: w.orgId, branchId: v.B, name: `${name} ${w.run}`, kind: 'POINT' } as any,
    });
  mainBarStore = await store('Main bar store S');
  rooftopStore = await store('Rooftop store S');
  const st = (await http().get('/api/stations').set(v.as(manager.token))).body.stations;
  mainBar = st.find((s: any) => s.code === 'BAR');
  kitchen = st.find((s: any) => s.code === 'KITCHEN');
  const ch = await http()
    .patch(`/api/stations/${mainBar.id}`)
    .set(v.as(manager.token))
    .send({ storeId: mainBarStore.id });
  if (ch.status !== 200) throw new Error(`station ${ch.status} ${JSON.stringify(ch.body)}`);
  const r = await http()
    .post('/api/stations')
    .set(v.as(manager.token))
    .send({ name: 'Rooftop S', kind: 'DRINKS', storeId: rooftopStore.id });
  if (r.status !== 201) throw new Error(`rooftop ${r.status} ${JSON.stringify(r.body)}`);
  rooftop = r.body;
  await put(mainBarStore.id, gin.id, 3000);
  await put(mainBarStore.id, vodka.id, 3000);
  await put(rooftopStore.id, gin.id, 750);
});
afterAll(async () => {
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(path.join(PROOF, 'part5_seen.txt'), seen.join('\n') + '\n');
  await w?.app.close();
});

describe('taken out of the station’s own store', () => {
  it('waste, staff food, buffet and the owner’s guests leave the station’s store', async () => {
    const before = await onHand(mainBarStore.id, gin.id);
    const out = (reason: string, extra: Record<string, unknown> = {}) =>
      http()
        .post('/api/stock/take-out')
        .set(v.as(headBartender.token))
        .send({
          inventoryItemId: gin.id,
          amount: '25',
          unit: 'ml',
          reason,
          stationId: mainBar.id,
          ...extra,
        });
    const rs = [
      await out('BURNT_DROPPED_OR_BROKEN'),
      await out('STAFF_MEAL', { forWhom: 'the night porter' }),
      await out('BUFFET'),
      await out('OWNERS_GUESTS'),
    ];
    expect(rs.map((r) => r.status)).toEqual([201, 201, 201, 201]);
    expect(rs.map((r) => r.body.type)).toEqual([
      'WASTE',
      'STAFF_MEAL',
      'ON_THE_HOUSE',
      'ON_THE_HOUSE',
    ]);
    expect(await onHand(mainBarStore.id, gin.id)).toBe(before - 100);
    expect(await onHand(rooftopStore.id, gin.id)).toBe(750);
    note(
      `four take-outs from the main bar's store: ${rs.map((r) => r.body.type).join(', ')}; shelf ${before} → ${before - 100} ml; the rooftop's stays 750`,
    );
  });

  it('more than 50,000 thrown away takes two names, a manager’s too', async () => {
    await put(mainBarStore.id, fish.id, 5000);
    const body = {
      inventoryItemId: fish.id,
      amount: '2700',
      unit: 'g',
      pieces: 2,
      reason: 'SPOILED_OR_EXPIRED',
      stationId: mainBar.id,
    };
    const alone = await http().post('/api/stock/take-out').set(v.as(manager.token)).send(body);
    expect(alone.status).toBe(403);
    expect(alone.body.code).toBe('NEEDS_SUPERVISOR_PIN');
    const two = await http()
      .post('/api/stock/take-out')
      .set(v.as(manager.token))
      .send({ ...body, supervisorPin });
    expect(two.status).toBe(201);
    expect(two.body.approvedById).toBe(supervisor.userId);
    expect(two.body.pieces).toBe(2);
    note(
      `54,000 of fish thrown away: manager alone ${alone.status} ${alone.body.code}; with the supervisor's PIN 201, two names; 2 fish and 2,700 g on the row`,
    );
  });
});

describe('bottles and kegs', () => {
  it('opened, its level read, finished with the next opened, one broken', async () => {
    const byWaiter = await http()
      .post('/api/bar/bottles')
      .set(v.as(waiter.token))
      .send({ inventoryItemId: gin.id, stationId: mainBar.id });
    expect(byWaiter.status).toBe(403);
    const b = await http()
      .post('/api/bar/bottles')
      .set(v.as(bartender.token))
      .send({ inventoryItemId: gin.id, stationId: mainBar.id });
    expect(b.status).toBe(201);
    const l = await http()
      .patch(`/api/bar/bottles/${b.body.id}/level`)
      .set(v.as(bartender.token))
      .send({ percent: 40 });
    expect(l.body.levelPercent).toBe('40');
    const f = await http()
      .post(`/api/bar/bottles/${b.body.id}/end`)
      .set(v.as(bartender.token))
      .send({ openNext: true });
    expect(f.body.state).toBe('FINISHED');
    expect(f.body.nextId).toBeTruthy();
    const before = await onHand(mainBarStore.id, gin.id);
    const l2 = await http()
      .patch(`/api/bar/bottles/${f.body.nextId}/level`)
      .set(v.as(bartender.token))
      .send({ percent: 60 });
    expect(l2.status).toBe(200);
    const noWhy = await http()
      .post(`/api/bar/bottles/${f.body.nextId}/end`)
      .set(v.as(bartender.token))
      .send({ broken: true });
    expect(noWhy.status).toBe(400);
    const br = await http()
      .post(`/api/bar/bottles/${f.body.nextId}/end`)
      .set(v.as(bartender.token))
      .send({ broken: true, words: 'slipped off the shelf' });
    expect(br.body.state).toBe('BROKEN');
    expect(await onHand(mainBarStore.id, gin.id)).toBe(before - 450);
    const open = await http()
      .get(`/api/bar/bottles?stationId=${mainBar.id}`)
      .set(v.as(bartender.token));
    expect(open.body.open.length).toBe(0);
    note(
      `bottles: waiter 403; opened, read at 40 %, finished with the next opened; the next broken at 60 % without words 400, with words BROKEN and 450 ml left the shelf as waste`,
    );
  });

  it('another bottle poured than ordered: the ordered one back, the poured one out', async () => {
    const g0 = await onHand(mainBarStore.id, gin.id);
    const v0 = await onHand(mainBarStore.id, vodka.id);
    const r = await http().post('/api/bar/poured-instead').set(v.as(bartender.token)).send({
      orderedItemId: gin.id,
      pouredItemId: vodka.id,
      amount: '50',
      unit: 'ml',
      stationId: mainBar.id,
      words: 'gin was finished',
    });
    expect(r.status).toBe(201);
    expect(await onHand(mainBarStore.id, gin.id)).toBe(g0 + 50);
    expect(await onHand(mainBarStore.id, vodka.id)).toBe(v0 - 50);
    note(`poured vodka instead of gin: gin ${g0} → ${g0 + 50}, vodka ${v0} → ${v0 - 50}`);
  });
});

describe('crates and empties', () => {
  it('the book by brewery: full in, empties, back, lost with a name, counted', async () => {
    const byWaiter = await http().post('/api/crates/kinds').set(v.as(waiter.token)).send({
      supplierName: 'Lakeside Brewery',
      name: 'Lager crate',
      piecesInCrate: 25,
      depositPerCrate: '20000',
    });
    expect(byWaiter.status).toBe(403);
    const k = await http().post('/api/crates/kinds').set(v.as(storeKeeper.token)).send({
      supplierName: 'Lakeside Brewery',
      name: 'Lager crate',
      piecesInCrate: 25,
      depositPerCrate: '20000',
      depositPerPiece: '500',
    });
    expect(k.status).toBe(201);
    const mv = (kind: string, crates: number, extra: Record<string, unknown> = {}) =>
      http()
        .post('/api/crates/moves')
        .set(v.as(storeKeeper.token))
        .send({ crateKindId: k.body.id, kind, crates, ...extra });
    expect((await mv('CAME_FULL', 10)).status).toBe(201);
    expect((await mv('EMPTIES_IN', 6)).status).toBe(201);
    expect((await mv('WENT_BACK', 4)).status).toBe(201);
    const noName = await mv('LOST', 1);
    const noPin = await mv('LOST', 1, { whoLostIt: 'Rooftop S' });
    const lost = await mv('LOST', 1, {
      whoLostIt: 'Rooftop S',
      secondPin: supervisorPin,
      pieces: 3,
    });
    expect([noName.status, noPin.status, lost.status]).toEqual([400, 403, 201]);
    expect(lost.body.value).toBe('21500.00');
    expect((await mv('COUNTED', 4)).status).toBe(201);
    const book = await http().get('/api/crates').set(v.as(manager.token));
    const row = book.body.kinds.find((x: any) => x.id === k.body.id);
    expect(row).toMatchObject({
      brewery: 'Lakeside Brewery',
      cratesHere: 5,
      emptiesHere: 2,
      depositHeld: '100000.00',
    });
    expect(row.lost).toEqual({ crates: 1, value: '21500.00', names: ['Rooftop S'] });
    expect(row.counted.differs).toBe(-1);
    note(
      `crates: waiter 403; 10 full in, 6 empties in, 4 back, 1 lost (no name 400, no PIN 403, then 21,500 with Rooftop S and the supervisor); book: 5 here, 2 empties, deposit 100,000; counted 4, one short`,
    );
  });
});

describe('deliveries', () => {
  it('goods nobody ordered come in marked, and a second name signs them', async () => {
    const d = await http()
      .post('/api/deliveries')
      .set(v.as(storeKeeper.token))
      .send({
        supplierName: 'Fresh fish co',
        lines: [
          {
            inventoryItemId: fish.id,
            amount: '1350',
            unit: 'g',
            unitCost: '20000',
            pieces: 1,
            useBy: '2027-01-04',
          },
        ],
      });
    expect(d.status).toBe(201);
    expect(d.body.notOrdered).toBe(true);
    expect(d.body.secondById).toBeNull();
    expect(d.body.lines[0]).toMatchObject({ pieces: 1, useBy: '2027-01-04', amount: 1350 });
    const alert = await w.prisma.staffAlert.findFirst({
      where: { branchId: v.B, kind: 'STOCK_SECOND_NAME' as any, subjectId: d.body.id },
    });
    expect(alert).toBeTruthy();
    const sameHands = await http()
      .post(`/api/stores/deliveries/${d.body.id}/second-name`)
      .set(v.as(storeKeeper.token));
    const s = await http()
      .post(`/api/stores/deliveries/${d.body.id}/second-name`)
      .set(v.as(supervisor.token));
    expect(s.status).toBe(201);
    expect(s.body.secondById).toBe(supervisor.userId);
    note(
      `unordered delivery: 1 fish and 1,350 g, use by 2027-01-04; marked not ordered, STOCK_SECOND_NAME raised; the taker signing it ${sameHands.status}; the supervisor signs 201`,
    );
  });

  it('refused at the gate with a photo and a reason: no stock row', async () => {
    const doc = await w.prisma.document.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        fileName: 'gate.jpg',
        originalFileName: 'gate.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 10,
        checksum: `gate-${w.run}`,
        storageProvider: 'LOCAL',
        storagePath: `${w.orgId}/gate.jpg`,
        documentType: 'OTHER',
        uploadedById: storeKeeper.userId,
      } as any,
    });
    const rows0 = await w.prisma.stockMovement.count({ where: { branchId: v.B } });
    const noWhy = await http().post('/api/stores/gate-refusals').set(v.as(storeKeeper.token)).send({
      supplierName: 'Fresh fish co',
      what: 'tilapia, soft',
      why: ' ',
      photoDocumentId: doc.id,
    });
    const byChef = await http().post('/api/stores/gate-refusals').set(v.as(chef.token)).send({
      supplierName: 'Fresh fish co',
      what: 'tilapia, soft',
      why: 'smelt off',
      photoDocumentId: doc.id,
    });
    const r = await http().post('/api/stores/gate-refusals').set(v.as(storeKeeper.token)).send({
      supplierName: 'Fresh fish co',
      what: 'tilapia, soft',
      inventoryItemId: fish.id,
      amount: '4000',
      unit: 'g',
      why: 'smelt off',
      photoDocumentId: doc.id,
    });
    expect([noWhy.status, byChef.status, r.status]).toEqual([400, 403, 201]);
    expect(await w.prisma.stockMovement.count({ where: { branchId: v.B } })).toBe(rows0);
    note(
      `gate refusal: no reason 400, chef 403, store keeper 201 with a photo; stock rows before and after equal (${rows0})`,
    );
  });

  it('a delivery counted by half, saved, and taken in later', async () => {
    const c = await http()
      .post('/api/stores/deliveries/counting')
      .set(v.as(storeKeeper.token))
      .send({
        supplierName: 'Lakeside Brewery',
        lines: [{ inventoryItemId: beer.id, amount: '6000', unit: 'ml' }],
      });
    expect(c.status).toBe(201);
    expect(c.body.state).toBe('COUNTING');
    const s = await http()
      .patch(`/api/stores/deliveries/counting/${c.body.id}`)
      .set(v.as(storeKeeper.token))
      .send({ lines: [{ inventoryItemId: beer.id, amount: '12000', unit: 'ml' }] });
    expect(s.status).toBe(200);
    const list = await http().get('/api/stores/deliveries/counting').set(v.as(storeKeeper.token));
    expect(list.body.deliveries.map((d: any) => d.id)).toContain(c.body.id);
    const main = await w.app.get(StockService).mainStore(w.prisma as any, ctx());
    const b0 = await onHand(main.id, beer.id);
    const done = await http()
      .post('/api/deliveries')
      .set(v.as(storeKeeper.token))
      .send({
        draftId: c.body.id,
        supplierName: 'Lakeside Brewery',
        secondPin: supervisorPin,
        lines: [{ inventoryItemId: beer.id, amount: '12000', unit: 'ml', unitCost: '4000' }],
      });
    expect(done.status).toBe(201);
    expect(done.body.id).toBe(c.body.id);
    expect(done.body.state).toBe('TAKEN_IN');
    expect(await onHand(main.id, beer.id)).toBe(b0 + 12000);
    const twice = await http()
      .post('/api/deliveries')
      .set(v.as(storeKeeper.token))
      .send({
        draftId: c.body.id,
        supplierName: 'Lakeside Brewery',
        lines: [{ inventoryItemId: beer.id, amount: '12000', unit: 'ml', unitCost: '4000' }],
      });
    expect(twice.status).toBe(409);
    note(
      `half-counted delivery: saved at 6 L, then 12 L, resumed and taken in as the same row (${c.body.id === done.body.id}); shelf +12,000 ml; taken in twice 409`,
    );
  });
});

describe('requests', () => {
  it('withdrawn by whoever asked before it was given; the rest of a short one said once', async () => {
    const main = await w.app.get(StockService).mainStore(w.prisma as any, ctx());
    const req = await w.prisma.storeRequest.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        fromStoreId: main.id,
        toStoreId: mainBarStore.id,
        requestedById: headBartender.userId,
      } as any,
    });
    const other = await http()
      .post(`/api/stores/requests/${req.id}/withdraw`)
      .set(v.as(bartender.token));
    const r = await http()
      .post(`/api/stores/requests/${req.id}/withdraw`)
      .set(v.as(headBartender.token));
    expect([other.status, r.status]).toEqual([403, 201]);
    expect(r.body.status).toBe('WITHDRAWN');
    const short = await w.prisma.storeRequest.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        fromStoreId: main.id,
        toStoreId: mainBarStore.id,
        requestedById: headBartender.userId,
        status: 'RECEIVED_SHORT',
      } as any,
    });
    const byBar = await http()
      .post(`/api/stores/requests/${short.id}/rest`)
      .set(v.as(headBartender.token))
      .send({ outcome: 'TO_BUY' });
    const rest = await http()
      .post(`/api/stores/requests/${short.id}/rest`)
      .set(v.as(storeKeeper.token))
      .send({ outcome: 'TOMORROW' });
    const again = await http()
      .post(`/api/stores/requests/${short.id}/rest`)
      .set(v.as(storeKeeper.token))
      .send({ outcome: 'NOT_NEEDED' });
    expect([byBar.status, rest.status, again.status]).toEqual([403, 201, 409]);
    note(
      `request withdrawn: another bartender 403, the asker 201 WITHDRAWN; the rest of a short one: bar 403, store "TOMORROW" 201, said again 409`,
    );
  });
});

describe('station to station', () => {
  it('sent from the main bar to the rooftop, signed at both ends; on neither shelf between', async () => {
    const g0 = await onHand(mainBarStore.id, gin.id);
    const r0 = await onHand(rooftopStore.id, gin.id);
    const byWaiter = await http()
      .post('/api/stock/station-moves')
      .set(v.as(waiter.token))
      .send({
        fromStationId: mainBar.id,
        toStationId: rooftop.id,
        lines: [{ inventoryItemId: gin.id, amount: '750', unit: 'ml' }],
      });
    expect(byWaiter.status).toBe(403);
    const s = await http()
      .post('/api/stock/station-moves')
      .set(v.as(bartender.token))
      .send({
        fromStationId: mainBar.id,
        toStationId: rooftop.id,
        lines: [{ inventoryItemId: gin.id, amount: '750', unit: 'ml' }],
      });
    expect(s.status).toBe(201);
    expect(await onHand(mainBarStore.id, gin.id)).toBe(g0 - 750);
    expect(await onHand(rooftopStore.id, gin.id)).toBe(r0);
    const same = await http()
      .post(`/api/stock/station-moves/${s.body.id}/receive`)
      .set(v.as(bartender.token))
      .send({});
    expect(same.status).toBe(403);
    const rc = await http()
      .post(`/api/stock/station-moves/${s.body.id}/receive`)
      .set(v.as(headBartender.token))
      .send({});
    expect(rc.status).toBe(201);
    expect(rc.body.state).toBe('RECEIVED');
    expect(await onHand(rooftopStore.id, gin.id)).toBe(r0 + 750);
    const twice = await http()
      .post(`/api/stock/station-moves/${s.body.id}/receive`)
      .set(v.as(headBartender.token))
      .send({});
    expect(twice.status).toBe(409);
    const k = await http()
      .post('/api/stock/station-moves')
      .set(v.as(bartender.token))
      .send({
        fromStationId: mainBar.id,
        toStationId: kitchen.id,
        lines: [{ inventoryItemId: gin.id, amount: '10', unit: 'ml' }],
      });
    note(
      `station move: waiter 403; 750 ml off the main bar (${g0} → ${g0 - 750}), the rooftop unchanged until signed; the sender signing 403; the head bartender signs, rooftop ${r0} → ${r0 + 750}; twice 409; to a station on another store: ${k.status}`,
    );
  });
});
