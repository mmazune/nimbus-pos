// T16B Done-when 1: the real case, run three times in a row with the test clock, each run its own
// fresh venue. Tapas Downtown, cut-off 05:00. Friday 25, Saturday 26 and Sunday 27 December 2026.
// Fictional cast only; PINs are made here and never written.
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { clock } from '../src/common/clock';
import { StockService } from '../src/modules/stock/stock.service';

jest.setTimeout(900_000);

const FRI = '2026-12-25';
const SAT = '2026-12-26';
const SUN = '2026-12-27';
const K = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+03:00`);
const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');

let w: T2World;
let endsBefore: number | null = null;
const at = (day: string, hhmm: string) => {
  const t = K(day, hhmm);
  clock.set(() => new Date(t.getTime()));
};
const http = () => w.http();
const ok = (r: { status: number; body: any }, want: number[]) => {
  if (!want.includes(r.status)) throw new Error(`${r.status} ${JSON.stringify(r.body)}`);
  return r;
};
const runs: Record<number, string[]> = {};

beforeAll(async () => {
  assertDisposableEventDb();
  w = await bootWorld();
  const s = await w.prisma.orgSettings.findUnique({ where: { orgId: w.orgId } });
  endsBefore = s?.businessDayEndsHour ?? null;
  await w.prisma.orgSettings.upsert({
    where: { orgId: w.orgId },
    update: { businessDayEndsHour: 5 },
    create: { orgId: w.orgId, businessDayEndsHour: 5 } as any,
  });
});
afterAll(async () => {
  clock.reset();
  fs.mkdirSync(PROOF, { recursive: true });
  const out = Object.entries(runs)
    .map(([n, l]) => `## run ${n}\n${l.join('\n')}`)
    .join('\n\n');
  fs.writeFileSync(path.join(PROOF, 'done1_real_case.txt'), out + '\n');
  if (w) {
    await w.prisma.orgSettings.update({
      where: { orgId: w.orgId },
      data: { businessDayEndsHour: endsBefore ?? 5 },
    });
    await w.app.close();
  }
});

describe.each([1, 2, 3])('T16B Done-when 1: the real case, run %i', (run) => {
  let v: Venue;
  const log: string[] = [];
  const say = (s: string) => log.push(`${clock.now().toISOString()}  ${s}`);
  let manager: P,
    ruth: P,
    supervisor: P,
    samuel: P,
    mercy: P,
    irene: P,
    okello: P,
    dembe: P,
    judith: P,
    ronald: P,
    amina: P;
  let pinOfRuth: string, pinOfGrace: string;

  beforeAll(async () => {
    at(FRI, '16:00');
    v = await freshVenue(w, `T16B real ${run}`);
    await w.prisma.branch.update({
      where: { id: v.B },
      data: { name: `Tapas Downtown (T16B ${w.run} ${run})` },
    });
    manager = await v.person('Manager', 'Moses');
    ruth = await v.person('Manager', 'Ruth');
    supervisor = await v.person('Supervisor', 'Grace');
    samuel = await v.person('Waiter', 'Samuel');
    amina = await v.person('Waiter', 'Amina');
    mercy = await v.person('Cashier', 'Mercy');
    irene = await v.person('Accountant', 'Irene');
    okello = await v.person('Chef', 'Okello');
    dembe = await v.person('Head Chef', 'Dembe');
    judith = await v.person('Store Manager', 'Judith');
    ronald = await v.person('Stock Manager', 'Ronald');
    pinOfRuth = await v.pinFor(ruth, manager);
    pinOfGrace = await v.pinFor(supervisor, manager);
  });
  afterAll(() => {
    runs[run] = log;
  });

  const shiftOpen = async (p: P) =>
    ok(await http().post('/api/shifts/open').set(v.as(p.token)).send({}), [200, 201, 409]).body;
  const pay = (p: P, orderId: string, amount: string) =>
    http()
      .post(`/api/pos/orders/${orderId}/close`)
      .set(v.as(p.token))
      .send({ payments: [{ method: 'CASH', amount }] });

  it('the night lets go; the bill a forced close left is today’s money', async () => {
    // Friday: Table 9 is left open when the manager forces the close.
    at(FRI, '17:00');
    await shiftOpen(amina);
    await shiftOpen(mercy);
    const goat = await v.item('Goat platter', 48000);
    at(FRI, '22:00');
    const t9 = await orderWith(w, v, amina, (await v.table('T9')).id, [[goat.id, 1]]);
    at(SAT, '04:55');
    ok(
      await http()
        .post(`/api/days/${FRI}/close`)
        .set(v.as(manager.token))
        .send({ how: 'FORCED', secondPin: pinOfGrace, why: 'Table 9 walked away from the bar' }),
      [200],
    );
    say('Friday forced closed with Table 9 open');

    // Saturday ran late and nobody closed it.
    await w.prisma.session.updateMany({
      where: { userId: irene.userId },
      data: { createdAt: K(FRI, '18:00') },
    });
    at(SAT, '17:00');
    await shiftOpen(samuel);
    await shiftOpen(mercy);
    const mercyTill = ok(
      await http()
        .post('/api/tills/open')
        .set(v.as(mercy.token))
        .send({ tillCode: `T16B-R-${w.run}-${run}`, openingFloat: 50000 }),
      [200, 201],
    ).body;
    const olives = await v.item('Olives', 12000);
    const tapas = await v.item('Tapas for the table', 64000);
    at(SAT, '21:00');
    const sat = await orderWith(w, v, samuel, (await v.table('S1')).id, [[olives.id, 1]]);
    ok(await pay(mercy, sat.orderId, '12000.00'), [200]);
    const satBefore = await w.prisma.payment.aggregate({
      where: { branchId: v.B, tradingDay: SAT },
      _sum: { amount: true },
    });

    at(SUN, '11:10');
    await w.prisma.session.updateMany({
      where: { userId: irene.userId },
      data: { lastActivityAt: K(SUN, '11:09') },
    });
    const sun = await orderWith(w, v, samuel, (await v.table('S2')).id, [[tapas.id, 1]]);
    ok(await pay(mercy, sun.orderId, '64000.00'), [200]);
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: sun.orderId } });
    const p = await w.prisma.payment.findFirstOrThrow({ where: { orderId: sun.orderId } });
    const paper = ok(
      await http()
        .post('/api/handed-in')
        .set(v.as(irene.token))
        .send({ form: 'IN', answers: { kind: 'SUPPLIER', what: "The gas supplier's paper" } }),
      [201],
    ).body;
    expect([o.tradingDay, p.tradingDay, paper.businessDay ?? paper.day]).toEqual([SUN, SUN, SUN]);
    say(`Sunday 11:10: Samuel's 64,000 order, Mercy's cash and Irene's paper all stand on ${SUN}`);
    const satDay = ok(await http().get(`/api/days/${SAT}`).set(v.as(manager.token)), [200]).body;
    const left = (satDay.left as { kind: string; personId: string | null }[]).map(
      (l) =>
        `${l.kind}:${l.personId === samuel.userId ? 'Samuel' : l.personId === mercy.userId ? 'Mercy' : '?'}`,
    );
    expect(left).toEqual(expect.arrayContaining(['ON_SHIFT:Samuel', 'TILL_NOT_COUNTED:Mercy']));
    const satAfter = await w.prisma.payment.aggregate({
      where: { branchId: v.B, tradingDay: SAT },
      _sum: { amount: true },
    });
    expect(String(satAfter._sum.amount)).toBe(String(satBefore._sum.amount));
    const till = ok(
      await http().get(`/api/tills/${mercyTill.id}/summary`).set(v.as(manager.token)),
      [200],
    ).body;
    expect(till.fromOtherDays).toEqual([{ day: SUN, cash: '64000.00' }]);
    say(
      `Saturday's list: ${left.join(', ')}; Saturday's money ${satAfter._sum.amount} before and after`,
    );

    // Table 9's guest comes back with 48,000: the cashier takes it at once; it is today's.
    const r = await pay(mercy, t9.orderId, '48000.00');
    expect(r.status).toBe(200);
    const p9 = await w.prisma.payment.findFirstOrThrow({ where: { orderId: t9.orderId } });
    expect(p9.tradingDay).toBe(SUN);
    say(`Table 9's 48,000 taken at once by Mercy: day ${p9.tradingDay}`);
  });

  let grill: any,
    hot: any,
    kitchenStore: any,
    goatInv: any,
    riceInv: any,
    onionInv: any,
    nutsInv: any,
    tilapiaInv: any,
    pilau: string;

  it('the stations are the venue’s own; the grill and the hot kitchen share the kitchen’s store', async () => {
    at(SUN, '11:30');
    kitchenStore = await w.prisma.store.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        name: `Kitchen store ${w.run} ${run}`,
        kind: 'POINT',
      } as any,
    });
    const st = ok(await http().get('/api/stations').set(v.as(manager.token)), [200]).body.stations;
    const by = (code: string) => st.find((s: any) => s.code === code);
    hot = ok(
      await http()
        .patch(`/api/stations/${by('KITCHEN').id}`)
        .set(v.as(manager.token))
        .send({ name: 'Hot kitchen', storeId: kitchenStore.id }),
      [200],
    ).body;
    ok(
      await http()
        .patch(`/api/stations/${by('BAR').id}`)
        .set(v.as(manager.token))
        .send({ name: 'Main bar' }),
      [200],
    );
    grill = ok(
      await http()
        .post('/api/stations')
        .set(v.as(manager.token))
        .send({ name: 'Grill', kind: 'FOOD', storeId: kitchenStore.id, lateMinutes: 5 }),
      [201],
    ).body;
    ok(
      await http()
        .post('/api/stations')
        .set(v.as(manager.token))
        .send({ name: 'Garden bar', kind: 'DRINKS' }),
      [201],
    );
    const names = ok(
      await http().get('/api/stations').set(v.as(samuel.token)),
      [200],
    ).body.stations.map((s: any) => s.name);
    expect(names).toEqual(
      expect.arrayContaining(['Grill', 'Hot kitchen', 'Cold kitchen', 'Main bar', 'Garden bar']),
    );
    say(`stations: ${names.join(', ')}`);
    const inv = (name: string, costPerBase: number, extra: Record<string, unknown> = {}) =>
      w.prisma.inventoryItem.create({
        data: {
          orgId: w.orgId,
          branchId: v.B,
          name: `${name} ${w.run} ${run}`,
          unit: 'g',
          stockKind: 'WEIGHT',
          costPerBase,
          ...extra,
        } as any,
      });
    goatInv = await inv('Goat', 30);
    riceInv = await inv('Rice', 5);
    onionInv = await inv('Onion', 4);
    nutsInv = await inv('Ground nuts', 12, { allergens: ['nuts'] });
    tilapiaInv = await inv('Tilapia', 20, { pieceWord: 'fish' });
    const put = (storeId: string, inventoryItemId: string, amount: number) =>
      w.app
        .get(StockService)
        .move(
          w.prisma as any,
          { organizationId: w.orgId, branchId: v.B },
          { storeId, inventoryItemId, amount, type: 'OPENING', refType: 'T16B real case' },
        );
    for (const i of [goatInv, riceInv, onionInv, nutsInv]) await put(kitchenStore.id, i.id, 20000);
    await put(kitchenStore.id, tilapiaInv.id, 5400);
  });

  it('Okello writes Goat pilau; Dembe sends it back once; Judith weighs one plate; Irene prices it; Samuel sells two', async () => {
    at(SUN, '11:40');
    const dir = path.resolve(process.cwd(), 'uploads', w.orgId);
    fs.mkdirSync(dir, { recursive: true });
    const file = `t16b-pilau-${w.run}-${run}.png`;
    fs.writeFileSync(
      path.join(dir, file),
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
    );
    const photo = await w.prisma.document.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        fileName: file,
        originalFileName: file,
        mimeType: 'image/png',
        fileSizeBytes: 12,
        checksum: `${file}`,
        storageProvider: 'LOCAL',
        storagePath: path.join(w.orgId, file),
        documentType: 'OTHER',
        uploadedById: okello.userId,
      } as any,
    });
    const recipe = (rice: string) => [
      {
        inventoryItemId: goatInv.id,
        amount: '150',
        unit: 'g',
        weightWord: 'CLEANED',
        yieldPercent: '83.33',
      },
      { inventoryItemId: riceInv.id, amount: rice, unit: 'g', weightWord: 'AS_BOUGHT' },
      { inventoryItemId: onionInv.id, amount: '40', unit: 'g', weightWord: 'AS_BOUGHT' },
      { inventoryItemId: nutsInv.id, amount: '20', unit: 'g', weightWord: 'AS_BOUGHT' },
    ];
    const byWaiter = await http()
      .post('/api/dishes')
      .set(v.as(samuel.token))
      .send({ name: `Goat pilau ${w.run} ${run}`, categoryId: v.catId });
    expect(byWaiter.status).toBe(403);
    const wr = ok(
      await http()
        .post('/api/dishes')
        .set(v.as(okello.token))
        .send({
          name: `Goat pilau ${w.run} ${run}`,
          kitchenName: 'Pilau',
          categoryId: v.catId,
          stationId: grill.id,
          usualMinutes: 18,
          sellHours: { from: '12:00', to: '16:00' },
          photoDocumentId: photo.id,
          recipe: recipe('300'),
        }),
      [201],
    ).body;
    pilau = wr.id;
    expect(wr.allergies.fromIngredients).toEqual(['nuts']);
    expect(wr.versions[0].lines[0].asBoughtBase).toBe(180);
    const off = await http()
      .post(`/api/dishes/${pilau}/allergies`)
      .set(v.as(okello.token))
      .send({ allergen: 'nuts', remove: true });
    expect(off.status).toBe(403);
    say(
      `Okello writes "Goat pilau" (kitchen name Pilau, the grill, 18 min, 12:00-16:00, a photo): carries nuts from the ground nuts; taking it off ${off.status} ${off.body.code}; goat 150 g cleaned = ${wr.versions[0].lines[0].asBoughtBase} g as bought`,
    );

    ok(await http().post(`/api/dishes/${pilau}/ready`).set(v.as(okello.token)).send({}), [201]);
    const back = ok(
      await http()
        .post(`/api/dishes/${pilau}/look`)
        .set(v.as(dembe.token))
        .send({ yes: false, why: 'Too much rice' }),
      [201],
    ).body;
    expect(back.state).toBe('BEING_WRITTEN');
    ok(
      await http()
        .post(`/api/dishes/${pilau}/recipe`)
        .set(v.as(okello.token))
        .send({ lines: recipe('220'), words: 'Less rice' }),
      [201],
    );
    ok(await http().post(`/api/dishes/${pilau}/ready`).set(v.as(okello.token)).send({}), [201]);
    const yes = ok(
      await http().post(`/api/dishes/${pilau}/look`).set(v.as(dembe.token)).send({ yes: true }),
      [201],
    ).body;
    expect(yes.state).toBe('TO_WEIGH');
    say('Dembe sends it back once ("Too much rice"), passes version 2');

    const wd = ok(
      await http()
        .post(`/api/dishes/${pilau}/weigh`)
        .set(v.as(judith.token))
        .send({
          parts: [
            { inventoryItemId: goatInv.id, grams: 192 },
            { inventoryItemId: riceInv.id, grams: 220 },
            { inventoryItemId: onionInv.id, grams: 40 },
            { inventoryItemId: nutsInv.id, grams: 20 },
          ],
          words: 'One plate on the scale',
        }),
      [201],
    ).body;
    expect(wd.state).toBe('WAITS_FOR_A_PRICE');
    const d = ok(await http().get(`/api/dishes/${pilau}`).set(v.as(manager.token)), [200]).body;
    const live = d.versions.find((x: any) => x.no === 2);
    const shelf: Record<string, number> = {
      [goatInv.id]: 30,
      [riceInv.id]: 5,
      [onionInv.id]: 4,
      [nutsInv.id]: 12,
    };
    const lineByLine = live.lines.map((l: any) => shelf[l.inventoryItemId] * l.asBoughtBase);
    const sum = lineByLine.reduce((a: number, b: number) => a + b, 0);
    expect(d.cost.amount).toBe(sum.toFixed(2));
    say(
      `Judith weighs one plate: goat 192 g, 12 g over the 180 written; cost line by line ${lineByLine.join(' + ')} = ${d.cost.amount}`,
    );

    // Before Irene's price no waiter sees it or sells it.
    at(SUN, '12:59');
    await shiftOpen(samuel);
    const menu = ok(await http().get('/api/menu/catalog').set(v.as(samuel.token)), [200]).body;
    expect(JSON.stringify(menu)).not.toContain(`Goat pilau ${w.run} ${run}`);
    const o = ok(
      await http()
        .post('/api/pos/orders')
        .set(v.as(samuel.token))
        .send({ serviceType: 'DINE_IN', tableId: (await v.table('P1')).id }),
      [201],
    ).body;
    const early = await http()
      .post(`/api/pos/orders/${o.id}/items`)
      .set(v.as(samuel.token))
      .send({ menuItemId: pilau, quantity: 2 });
    expect(early.status).toBeGreaterThanOrEqual(400);
    ok(
      await http()
        .post(`/api/dishes/${pilau}/prices`)
        .set(v.as(irene.token))
        .send({ amount: '32000' }),
      [201],
    );
    say(
      `before the price: not on the waiter's menu, adding it ${early.status}; Irene prices it 32,000 from today`,
    );

    at(SUN, '13:00');
    const seen = ok(await http().get(`/api/dishes/${pilau}`).set(v.as(samuel.token)), [200]).body;
    expect(seen.allergies.all).toContain('nuts');
    const add = ok(
      await http()
        .post(`/api/pos/orders/${o.id}/items`)
        .set(v.as(samuel.token))
        .send({ menuItemId: pilau, quantity: 2, notes: 'no onions', allergy: 'nuts' }),
      [201],
    ).body;
    expect(Number(add.price)).toBe(32000);
    ok(
      await http().post(`/api/pos/orders/${o.id}/send`).set(v.as(samuel.token)).send({}),
      [200, 201],
    );
    const lane = ok(
      await http().get(`/api/stations/${grill.id}/tickets`).set(v.as(okello.token)),
      [200],
    ).body;
    const t = lane.tickets.find((x: any) => x.orderId === o.id);
    expect(t.lines[0]).toMatchObject({
      kitchenName: 'Pilau',
      note: 'no onions',
      allergy: 'nuts',
      quantity: 2,
    });
    ok(
      await http()
        .post(`/api/kds/tickets/${t.id}/lines/${t.lines[0].lineId}/allergy-read`)
        .set(v.as(okello.token)),
      [201],
    );
    const sold = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: add.id } });
    expect((sold as any).recipeVersionId).toBeTruthy();
    say(
      `13:00 Samuel reads "nuts", sells two "no onions" at 32,000; the grill's ticket reads Pilau ×2, "no onions", allergy nuts; Okello ticks that he read it`,
    );

    // 14:00 the grill closes: its tickets go to the hot kitchen with "from the grill".
    at(SUN, '14:00');
    const c = ok(
      await http()
        .post(`/api/stations/${grill.id}/close`)
        .set(v.as(manager.token))
        .send({ sendToId: hot.id, why: 'Charcoal finished' }),
      [201],
    ).body;
    const hotLane = ok(
      await http().get(`/api/stations/${hot.id}/tickets`).set(v.as(okello.token)),
      [200],
    ).body;
    const moved = hotLane.tickets.find((x: any) => x.orderId === o.id);
    expect(moved.movedFrom.words).toBe('from the grill');
    say(
      `14:00 the grill closes: ${c.moved} ticket(s) to the hot kitchen, "${moved.movedFrom.words}"`,
    );
  });

  it('two plates thrown away at the grill; staff food for 11 once; a tilapia as one fish and 1,350 g', async () => {
    at(SUN, '15:00');
    const main = await w.app
      .get(StockService)
      .mainStore(w.prisma as any, { organizationId: w.orgId, branchId: v.B });
    const lvl = async (storeId: string, id: string) =>
      (await w.prisma.storeLevel.findFirst({ where: { storeId, inventoryItemId: id } }))?.onHand ??
      0;
    const k0 = await lvl(kitchenStore.id, goatInv.id);
    const m0 = await lvl(main.id, goatInv.id);
    const out = ok(
      await http().post('/api/stock/take-out').set(v.as(okello.token)).send({
        inventoryItemId: goatInv.id,
        amount: '360',
        unit: 'g',
        reason: 'BURNT_DROPPED_OR_BROKEN',
        stationId: grill.id,
        note: 'two plates dropped',
      }),
      [201],
    ).body;
    expect([await lvl(kitchenStore.id, goatInv.id), await lvl(main.id, goatInv.id)]).toEqual([
      k0 - 360,
      m0,
    ]);
    const staff = ok(
      await http().post('/api/stock/take-out').set(v.as(okello.token)).send({
        inventoryItemId: riceInv.id,
        amount: '2200',
        unit: 'g',
        reason: 'STAFF_MEAL',
        forWhom: '11 people',
        stationId: hot.id,
      }),
      [201],
    ).body;
    const staffRows = await w.prisma.stockMovement.count({
      where: { branchId: v.B, type: 'STAFF_MEAL' },
    });
    expect(staffRows).toBe(1);
    const fish = ok(
      await http().post('/api/stock/take-out').set(v.as(okello.token)).send({
        inventoryItemId: tilapiaInv.id,
        amount: '1.35',
        unit: 'kg',
        pieces: 1,
        reason: 'SPOILED_OR_EXPIRED',
        stationId: grill.id,
      }),
      [201],
    ).body;
    expect([fish.amount, fish.pieces]).toEqual([-1350, 1]);
    say(
      `two plates at the grill: ${out.amount} g off the kitchen's store, the main store unchanged; staff food for 11 people: one row (${staff.amount} g); a tilapia: ${fish.pieces} fish and ${-fish.amount} g`,
    );
  });

  it('a brewery truck brings 6 crates nobody ordered: Ronald and Ruth sign; four crates of empties go back', async () => {
    at(SUN, '16:30');
    const lager = await w.prisma.inventoryItem.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        name: `Lager ${w.run} ${run}`,
        unit: 'piece',
        stockKind: 'COUNT',
        costPerBase: 3,
      } as any,
    });
    const d = ok(
      await http()
        .post('/api/deliveries')
        .set(v.as(ronald.token))
        .send({
          supplierName: 'Lakeside Brewery',
          secondPin: pinOfRuth,
          lines: [{ inventoryItemId: lager.id, amount: '150', unit: 'piece', unitCost: '3200' }],
        }),
      [201],
    ).body;
    expect([d.notOrdered, d.receivedById, d.secondById]).toEqual([
      true,
      ronald.userId,
      ruth.userId,
    ]);
    const k = ok(
      await http().post('/api/crates/kinds').set(v.as(ronald.token)).send({
        supplierName: 'Lakeside Brewery',
        name: 'Lager crate',
        piecesInCrate: 25,
        depositPerCrate: '20000',
      }),
      [201],
    ).body;
    ok(
      await http()
        .post('/api/crates/moves')
        .set(v.as(ronald.token))
        .send({ crateKindId: k.id, kind: 'CAME_FULL', crates: 6, deliveryId: d.id }),
      [201],
    );
    ok(
      await http()
        .post('/api/crates/moves')
        .set(v.as(ronald.token))
        .send({ crateKindId: k.id, kind: 'EMPTIES_IN', crates: 4 }),
      [201],
    );
    ok(
      await http()
        .post('/api/crates/moves')
        .set(v.as(ronald.token))
        .send({ crateKindId: k.id, kind: 'WENT_BACK', crates: 4 }),
      [201],
    );
    const book = ok(
      await http().get('/api/crates').set(v.as(manager.token)),
      [200],
    ).body.kinds.find((x: any) => x.id === k.id);
    expect([book.cratesHere, book.emptiesHere, book.depositHeld]).toEqual([2, 0, '40000.00']);
    say(
      `6 crates nobody ordered: taken in by Ronald, second name Ruth; 4 empties back; the book: ${book.cratesHere} crates here, deposit ${book.depositHeld}`,
    );
  });
});
