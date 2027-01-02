// T16B part 3 (V3-44), Done-when 5: a dish's whole life by routes, each step by the right role and
// refused to each wrong one; rewritten, reweighed and repriced while selling, and a bill opened
// before each change does not move. Fictional cast only.
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';
import { photoKind, asBoughtBase } from '../src/modules/dishes/dishes.service';
import { insideHours } from '../src/modules/dishes/send-rules';

jest.setTimeout(300_000);

const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');
let w: T2World;
let v: Venue;
const P_: Record<string, P> = {};
const seen: string[] = [];
const note = (s: string) => seen.push(s);
const http = () => w.http();
const ROLES = [
  'Owner',
  'Manager',
  'Accountant',
  'Supervisor',
  'Cashier',
  'Waiter',
  'Chef',
  'Head Chef',
  'Store Manager',
  'Bartender',
];
let dish: string;
let tilapia: any, rice: any;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16B dishes');
  const names: Record<string, string> = {
    Owner: 'Esther',
    Manager: 'Ruth',
    Accountant: 'Irene',
    Supervisor: 'Grace',
    Cashier: 'Mercy',
    Waiter: 'Amina',
    Chef: 'Brian',
    'Head Chef': 'Sarah',
    'Store Manager': 'Peter',
    Bartender: 'Tom',
  };
  for (const r of ROLES) P_[r] = await v.person(r, names[r]);
  await openShifts(w, v, [P_.Waiter]);
  tilapia = await w.prisma.inventoryItem.create({
    data: {
      orgId: w.orgId,
      branchId: v.B,
      name: `Tilapia ${w.run}`,
      unit: 'g',
      stockKind: 'WEIGHT',
      costPerBase: 12,
      allergens: ['fish'],
      pieceWord: 'fish',
    } as any,
  });
  rice = await w.prisma.inventoryItem.create({
    data: {
      orgId: w.orgId,
      branchId: v.B,
      name: `Rice D ${w.run}`,
      unit: 'g',
      stockKind: 'WEIGHT',
      costPerBase: 4,
    } as any,
  });
});
afterAll(async () => {
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(path.join(PROOF, 'part3_dish_life.txt'), seen.join('\n') + '\n');
  await w?.app.close();
});

const as = (r: string) => v.as(P_[r].token);
/** Each role not in `may` is refused the act (403). */
async function onlyFor(may: string[], act: (role: string) => Promise<{ status: number }>) {
  const refused: string[] = [];
  for (const r of ROLES.filter((x) => !may.includes(x))) {
    const s = (await act(r)).status;
    expect([r, s]).toEqual([r, 403]);
    refused.push(r);
  }
  return refused;
}
const recipe = [
  { inventoryItemId: '', amount: '810', unit: 'g', weightWord: 'CLEANED', yieldPercent: '60' },
  { inventoryItemId: '', amount: '200', unit: 'g' },
];
const lines = () => [
  { ...recipe[0], inventoryItemId: tilapia.id },
  { ...recipe[1], inventoryItemId: rice.id },
];

describe('the rules under it', () => {
  it('said cleaned, an amount is what is left of what was bought; a photo is judged by its first bytes', () => {
    expect(asBoughtBase('810', 'g', 'CLEANED', '60', 'WEIGHT')).toBe(1350);
    expect(asBoughtBase('1.35', 'kg', 'AS_BOUGHT', null, 'WEIGHT')).toBe(1350);
    expect(() => asBoughtBase('810', 'g', 'COOKED', null, 'WEIGHT')).toThrow();
    expect(photoKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('JPEG');
    expect(photoKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('PNG');
    expect(photoKind(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1'))).toBe('WEBP');
    expect(photoKind(Buffer.from('GIF89a......', 'latin1'))).toBeNull();
    expect(photoKind(Buffer.from('%PDF-1.7....', 'latin1'))).toBeNull();
  });
});

describe("a dish's life", () => {
  it('written by the chef (name, kitchen name, station, minutes, recipe); nobody else on the floor writes', async () => {
    const body = (name: string) => ({
      name: `${name} ${w.run}`,
      kitchenName: 'TILAPIA G',
      categoryId: v.catId,
      usualMinutes: 20,
      recipe: lines(),
      allergensAdded: ['mustard'],
    });
    const refused = await onlyFor(['Owner', 'Manager', 'Chef', 'Head Chef', 'Bartender'], (r) =>
      http()
        .post('/api/dishes')
        .set(as(r))
        .send(body(`No ${r}`)),
    );
    note(`write: refused to ${refused.join(', ')}`);
    const r = await http().post('/api/dishes').set(as('Chef')).send(body('Grilled tilapia'));
    expect(r.status).toBe(201);
    dish = r.body.id;
    note(
      `Brian (chef) writes it: ${r.body.state}; tilapia 810 g cleaned at 60 % = ${r.body.versions[0].lines[0].asBoughtBase} g as bought; allergies ${r.body.allergies.all.join(', ')}`,
    );
    expect(r.body.state).toBe('BEING_WRITTEN');
    expect(r.body.onTheMenu).toBe(false);
    expect(r.body.versions[0].lines[0].asBoughtBase).toBe(1350);
    expect(r.body.allergies.fromIngredients).toEqual(['fish']);
    expect(r.body.allergies.all).toEqual(['fish', 'mustard']);
    // Waiting for a price is in no till answer: the menu the floor reads does not list it.
    const menu = await http().get('/api/menu/catalog').set(as('Waiter'));
    expect(menu.status).toBe(200);
    expect(JSON.stringify(menu.body)).not.toContain(r.body.name);
  });

  it('a photo over 400 KB, or not a picture, is refused', async () => {
    const dir = path.resolve(process.cwd(), 'uploads', w.orgId);
    fs.mkdirSync(dir, { recursive: true });
    const mk = async (file: string, bytes: Buffer, size: number) => {
      fs.writeFileSync(path.join(dir, file), bytes);
      return w.prisma.document.create({
        data: {
          orgId: w.orgId,
          branchId: v.B,
          fileName: file,
          originalFileName: file,
          mimeType: 'image/png',
          fileSizeBytes: size,
          checksum: `${file}-${w.run}`,
          storageProvider: 'LOCAL',
          storagePath: path.join(w.orgId, file),
          documentType: 'OTHER',
          uploadedById: P_.Chef.userId,
        } as any,
      });
    };
    const big = await mk(
      `t16b-big-${w.run}.png`,
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      500 * 1024,
    );
    const fake = await mk(`t16b-fake-${w.run}.png`, Buffer.from('%PDF-1.7 not a picture'), 2000);
    const good = await mk(
      `t16b-good-${w.run}.png`,
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
      2000,
    );
    const send = (docId: string) =>
      http()
        .post('/api/dishes')
        .set(as('Chef'))
        .send({
          name: `Photo ${docId.slice(-4)} ${w.run}`,
          categoryId: v.catId,
          photoDocumentId: docId,
        });
    const a = await send(big.id);
    const b = await send(fake.id);
    const c = await send(good.id);
    note(
      `photo 500 KB: ${a.status} ${a.body.code}; a PDF named .png: ${b.status} ${b.body.code}; a PNG: ${c.status}`,
    );
    expect([a.status, a.body.code]).toEqual([400, 'PHOTO_SIZE']);
    expect([b.status, b.body.code]).toEqual([400, 'PHOTO_KIND']);
    expect(c.status).toBe(201);
  });

  it('the head chef looks (there is one here): sends it back once with a reason, then passes the next version', async () => {
    const rd = await http().post(`/api/dishes/${dish}/ready`).set(as('Chef')).send({});
    expect(rd.body.state).toBe('HEAD_CHEF_LOOKS');
    const alert = await w.prisma.staffAlert.findFirst({
      where: { branchId: v.B, kind: 'DISH_TO_LOOK' as any, subjectId: dish },
    });
    expect(alert).not.toBeNull();
    const refused = await onlyFor(['Owner', 'Manager', 'Head Chef'], (r) =>
      http().post(`/api/dishes/${dish}/look`).set(as(r)).send({ yes: true }),
    );
    note(`look: refused to ${refused.join(', ')}`);
    const noWhy = await http()
      .post(`/api/dishes/${dish}/look`)
      .set(as('Head Chef'))
      .send({ yes: false });
    expect([noWhy.status, noWhy.body.code]).toEqual([400, 'WHY']);
    const back = await http()
      .post(`/api/dishes/${dish}/look`)
      .set(as('Head Chef'))
      .send({ yes: false, why: 'Too much rice for the plate' });
    note(
      `Sarah (head chef) sends it back: ${back.body.state}, "${back.body.versions[0].sentBackWhy}"`,
    );
    expect(back.body.state).toBe('BEING_WRITTEN');
    expect(back.body.versions[0].state).toBe('SENT_BACK');
    const v2 = await http()
      .post(`/api/dishes/${dish}/recipe`)
      .set(as('Chef'))
      .send({ lines: [lines()[0], { ...lines()[1], amount: '150' }], words: 'Less rice' });
    expect(v2.status).toBe(201);
    expect(v2.body.versions.map((x: any) => x.state)).toEqual(['SENT_BACK', 'WRITTEN']);
    await http().post(`/api/dishes/${dish}/ready`).set(as('Chef')).send({});
    const yes = await http()
      .post(`/api/dishes/${dish}/look`)
      .set(as('Head Chef'))
      .send({ yes: true });
    note(`version 2 passes: ${yes.body.state}`);
    expect(yes.body.state).toBe('TO_WEIGH');
  });

  it('weighed once before its first price, by the store or the office, never by its writer', async () => {
    const early = await http()
      .post(`/api/dishes/${dish}/prices`)
      .set(as('Accountant'))
      .send({ amount: '25000' });
    expect([early.status, early.body.code]).toEqual([409, 'NOT_WEIGHED']);
    const parts = [
      { inventoryItemId: tilapia.id, grams: 1300 },
      { inventoryItemId: rice.id, grams: 160 },
    ];
    const refused = await onlyFor(['Owner', 'Manager', 'Accountant', 'Store Manager'], (r) =>
      http().post(`/api/dishes/${dish}/weigh`).set(as(r)).send({ parts }),
    );
    note(`weigh: refused to ${refused.join(', ')}`);
    const wd = await http()
      .post(`/api/dishes/${dish}/weigh`)
      .set(as('Store Manager'))
      .send({ parts, words: 'One plate on the scale' });
    note(
      `Peter (store) weighs one plate: ${wd.body.state}, off the recipe by ${wd.body.weighings[0].offByPercent} %`,
    );
    expect(wd.body.state).toBe('WAITS_FOR_A_PRICE');
    expect(wd.body.weighed).toBe(true);
  });

  let billA: string, lineA: string;
  it('priced by the accountant from today: on the menu at once; the price on the button is the price on the line', async () => {
    const refused = await onlyFor(['Owner', 'Manager', 'Accountant'], (r) =>
      http().post(`/api/dishes/${dish}/prices`).set(as(r)).send({ amount: '25000' }),
    );
    note(`price: refused to ${refused.join(', ')}`);
    const p = await http()
      .post(`/api/dishes/${dish}/prices`)
      .set(as('Accountant'))
      .send({ amount: '25000', words: 'Opening price' });
    expect([p.status, p.body.state]).toEqual([201, 'LIVE']);
    const d = await http().get(`/api/dishes/${dish}`).set(as('Manager'));
    note(
      `Irene (accountant) prices it 25,000 from ${p.body.from}: ${d.body.state}, cost ${d.body.cost.amount}`,
    );
    expect(d.body.state).toBe('ON_THE_MENU');
    expect(d.body.price).toBe('25000.00');
    expect(d.body.versions.find((x: any) => x.no === 2).state).toBe('LIVE');
    // Bill A opened on 25,000.
    const o = await http()
      .post('/api/pos/orders')
      .set(as('Waiter'))
      .send({ serviceType: 'DINE_IN', tableId: (await v.table('D1')).id });
    billA = o.body.id;
    const l = await http()
      .post(`/api/pos/orders/${billA}/items`)
      .set(as('Waiter'))
      .send({ menuItemId: dish, quantity: 1 });
    expect(l.status).toBe(201);
    lineA = l.body.id;
    expect(Number(l.body.price)).toBe(25000);
  });

  it('repriced while selling: 12 % goes at once, 43 % waits for the owner (not the manager, not its setter); bill A keeps 25,000', async () => {
    const up = await http()
      .post(`/api/dishes/${dish}/prices`)
      .set(as('Accountant'))
      .send({ amount: '28000' });
    expect(up.body.state).toBe('LIVE');
    const big = await http()
      .post(`/api/dishes/${dish}/prices`)
      .set(as('Accountant'))
      .send({ amount: '40000' });
    note(
      `28,000 (+12 %): ${up.body.state}; 40,000 (+${big.body.movePercent} %): ${big.body.state}`,
    );
    expect(big.body.state).toBe('WAITS_FOR_YES');
    expect(
      await w.prisma.staffAlert.count({
        where: { branchId: v.B, kind: 'PRICE_WAITS_FOR_OWNER' as any, subjectId: big.body.id },
      }),
    ).toBe(1);
    const mgr = await http()
      .post(`/api/dishes/prices/${big.body.id}/answer`)
      .set(as('Manager'))
      .send({ yes: true });
    const own = await http()
      .post(`/api/dishes/prices/${big.body.id}/answer`)
      .set(as('Accountant'))
      .send({ yes: true });
    expect([mgr.status, mgr.body.code]).toEqual([403, 'OWNERS_YES']);
    expect([own.status, own.body.code]).toEqual([403, 'OWN_YES']);
    const ow = await http()
      .post(`/api/dishes/prices/${big.body.id}/answer`)
      .set(as('Owner'))
      .send({ yes: false, why: 'Too steep' });
    note(
      `the manager answers: ${mgr.status} ${mgr.body.code}; its setter: ${own.status} ${own.body.code}; Esther (owner) refuses: ${ow.body.state}`,
    );
    expect(ow.body.state).toBe('REFUSED');
    const line = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: lineA } });
    expect(line.price.toFixed(2)).toBe('25000.00');
    const o2 = await http()
      .post('/api/pos/orders')
      .set(as('Waiter'))
      .send({ serviceType: 'DINE_IN', tableId: (await v.table('D2')).id });
    const l2 = await http()
      .post(`/api/pos/orders/${o2.body.id}/items`)
      .set(as('Waiter'))
      .send({ menuItemId: dish, quantity: 1 });
    note(
      `bill A's line stays ${line.price.toFixed(0)}; a new bill's line is ${Number(l2.body.price)}`,
    );
    expect(Number(l2.body.price)).toBe(28000);
  });

  it('a price for a later day starts then and can be taken back before; one that started cannot', async () => {
    const later = await http()
      .post(`/api/dishes/${dish}/prices`)
      .set(as('Accountant'))
      .send({ amount: '29000', fromDay: '2099-01-01' });
    expect(later.body.state).toBe('STARTING');
    const tb = await http()
      .post(`/api/dishes/prices/${later.body.id}/take-back`)
      .set(as('Accountant'))
      .send({});
    expect(tb.body.state).toBe('TAKEN_BACK');
    const live = await w.prisma.menuItemPrice.findFirstOrThrow({
      where: { menuItemId: dish, state: 'LIVE' },
    });
    const no = await http()
      .post(`/api/dishes/prices/${live.id}/take-back`)
      .set(as('Accountant'))
      .send({});
    note(
      `a price from 2099-01-01 taken back: ${tb.body.state}; the live one: ${no.status} ${no.body.code}`,
    );
    expect([no.status, no.body.code]).toEqual([409, 'STARTED']);
    const old = await w.prisma.menuItemPrice.findMany({
      where: { menuItemId: dish },
      orderBy: { createdAt: 'asc' },
    });
    note(`prices kept: ${old.map((p) => `${p.amount.toFixed(0)} ${p.state}`).join(', ')}`);
    expect(old[0].state).toBe('ENDED');
  });

  it('rewritten while selling: the new cost goes to the manager; a line sent before keeps its version', async () => {
    const sent = await http().post(`/api/pos/orders/${billA}/send`).set(as('Waiter')).send({});
    expect(sent.status).toBeLessThan(300);
    const v2 = await w.prisma.recipeVersion.findFirstOrThrow({
      where: { menuItemId: dish, versionNo: 2 },
    });
    expect(
      (await w.prisma.orderItem.findUniqueOrThrow({ where: { id: lineA } })).recipeVersionId,
    ).toBe(v2.id);
    const rw = await http()
      .post(`/api/dishes/${dish}/recipe`)
      .set(as('Chef'))
      .send({ lines: [{ ...lines()[0], amount: '900' }, lines()[1]], words: 'A bigger fish' });
    const v3 = rw.body.versions.find((x: any) => x.no === 3);
    note(
      `Brian rewrites it while it sells: version 3 ${v3.state}, cost ${v3.costBefore} to ${v3.costThen}`,
    );
    expect(v3.state).toBe('WAITS_FOR_MANAGER');
    expect(Number(v3.costThen)).toBeGreaterThan(Number(v3.costBefore));
    expect(
      await w.prisma.staffAlert.count({
        where: { branchId: v.B, kind: 'RECIPE_COST_CHANGED' as any, subjectId: dish },
      }),
    ).toBe(1);
    const refused = await onlyFor(['Owner', 'Manager'], (r) =>
      http().post(`/api/dishes/recipes/${v3.id}/answer`).set(as(r)).send({ yes: true }),
    );
    note(`accept the cost: refused to ${refused.join(', ')}`);
    const yes = await http()
      .post(`/api/dishes/recipes/${v3.id}/answer`)
      .set(as('Manager'))
      .send({ yes: true });
    expect(yes.body.versions.map((x: any) => x.state)).toEqual(['SENT_BACK', 'REPLACED', 'LIVE']);
    expect(
      (await w.prisma.orderItem.findUniqueOrThrow({ where: { id: lineA } })).recipeVersionId,
    ).toBe(v2.id);
    const rows = await w.prisma.recipeIngredient.findMany({ where: { menuItemId: dish } });
    expect(rows.find((x) => x.inventoryItemId === tilapia.id)?.amountBase).toBe(1500);
  });

  it('reweighed while selling: the weighing is kept, the dish stays on the menu', async () => {
    const wd = await http()
      .post(`/api/dishes/${dish}/weigh`)
      .set(as('Store Manager'))
      .send({ parts: [{ inventoryItemId: tilapia.id, grams: 1480 }] });
    note(`weighed again while it sells: ${wd.body.state}, ${wd.body.weighings.length} weighings`);
    expect(wd.body.state).toBe('ON_THE_MENU');
    expect(wd.body.weighings).toHaveLength(2);
    const byWriter = await http()
      .post(`/api/dishes/${dish}/weigh`)
      .set(as('Chef'))
      .send({ parts: [{ inventoryItemId: tilapia.id, grams: 1 }] });
    expect(byWriter.status).toBe(403);
  });

  it('a one-night price is the manager’s', async () => {
    const acc = await http()
      .post(`/api/dishes/${dish}/prices`)
      .set(as('Accountant'))
      .send({ amount: '20000', tonight: true });
    const m = await http()
      .post(`/api/dishes/${dish}/prices`)
      .set(as('Manager'))
      .send({ amount: '22000', tonight: true });
    note(
      `one night: accountant ${acc.status}; manager ${m.body.state} ${m.body.kind} until ${m.body.until}`,
    );
    expect(acc.status).toBe(403);
    expect([m.body.state, m.body.kind]).toEqual(['LIVE', 'TONIGHT']);
  });

  it('allergies from ingredients are never taken off; a cook adds one', async () => {
    const off = await http()
      .post(`/api/dishes/${dish}/allergies`)
      .set(as('Chef'))
      .send({ allergen: 'fish', remove: true });
    expect([off.status, off.body.code]).toEqual([403, 'FROM_INGREDIENT']);
    const add = await http()
      .post(`/api/dishes/${dish}/allergies`)
      .set(as('Chef'))
      .send({ allergen: 'Sesame' });
    expect(add.body.allergies.all).toEqual(['fish', 'mustard', 'sesame']);
  });

  it('rests until a day (off the menu, cannot be added), comes back, is retired', async () => {
    const refused = await onlyFor(['Owner', 'Manager', 'Head Chef'], (r) =>
      http().post(`/api/dishes/${dish}/rest`).set(as(r)).send({}),
    );
    note(`rest: refused to ${refused.join(', ')}`);
    const r = await http()
      .post(`/api/dishes/${dish}/rest`)
      .set(as('Head Chef'))
      .send({ untilDay: '2099-01-01', words: 'No tilapia at the market' });
    expect([r.body.state, r.body.onTheMenu, r.body.restsUntil]).toEqual([
      'RESTING',
      false,
      '2099-01-01',
    ]);
    const o = await http()
      .post('/api/pos/orders')
      .set(as('Waiter'))
      .send({ serviceType: 'DINE_IN', tableId: (await v.table('D3')).id });
    const add = await http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(as('Waiter'))
      .send({ menuItemId: dish, quantity: 1 });
    expect([add.status, add.body.code]).toEqual([409, 'MENU_ITEM_UNAVAILABLE']);
    const b = await http().post(`/api/dishes/${dish}/back`).set(as('Head Chef')).send({});
    expect(b.body.state).toBe('ON_THE_MENU');
    const life = b.body.life.map((m: any) => m.to);
    note(
      `its life: ${life.join(' > ')}; every step with who and when: ${b.body.life.every((m: any) => m.at && (m.byId || m.to === 'ON_THE_MENU'))}`,
    );
    expect(life).toEqual([
      'BEING_WRITTEN',
      'HEAD_CHEF_LOOKS',
      'BEING_WRITTEN',
      'HEAD_CHEF_LOOKS',
      'TO_WEIGH',
      'WAITS_FOR_A_PRICE',
      'ON_THE_MENU',
      'RESTING',
      'ON_THE_MENU',
    ]);
    expect(b.body.life[2].words).toBe('Too much rice for the plate');
    const gone = await http()
      .post(`/api/dishes/${dish}/retire`)
      .set(as('Manager'))
      .send({ words: 'Off the new menu' });
    expect([gone.body.state, gone.body.onTheMenu]).toEqual(['RETIRED', false]);
    expect(await w.prisma.menuItem.count({ where: { id: dish } })).toBe(1);
  });

  it('a dish with no recipe sells, its cost "not known"; outside its hours it is not sent and the answer says when', async () => {
    const now = new Date();
    const k = new Date(now.getTime() + 3 * 3600_000 + 2 * 3600_000);
    const hh = (d: Date) => `${String(d.getUTCHours()).padStart(2, '0')}:00`;
    const from = hh(k);
    const to = hh(new Date(k.getTime() + 3600_000));
    expect(insideHours({ from, to }, now)).toBe(false);
    const wr = await http()
      .post('/api/dishes')
      .set(as('Chef'))
      .send({ name: `Breakfast katogo ${w.run}`, categoryId: v.catId, sellHours: { from, to } });
    const id = wr.body.id;
    await http().post(`/api/dishes/${id}/ready`).set(as('Chef')).send({});
    await http().post(`/api/dishes/${id}/look`).set(as('Head Chef')).send({ yes: true });
    await http()
      .post(`/api/dishes/${id}/weigh`)
      .set(as('Store Manager'))
      .send({ parts: [{ inventoryItemId: rice.id, grams: 400 }] });
    const p = await http()
      .post(`/api/dishes/${id}/prices`)
      .set(as('Accountant'))
      .send({ amount: '9000' });
    expect(p.body.state).toBe('LIVE');
    const d = await http().get(`/api/dishes/${id}`).set(as('Manager'));
    expect([d.body.state, d.body.cost.known, d.body.cost.words]).toEqual([
      'ON_THE_MENU',
      false,
      'Cost not known: no recipe yet',
    ]);
    const o = await http()
      .post('/api/pos/orders')
      .set(as('Waiter'))
      .send({ serviceType: 'DINE_IN', tableId: (await v.table('D4')).id });
    await http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(as('Waiter'))
      .send({ menuItemId: id, quantity: 1 });
    const s = await http().post(`/api/pos/orders/${o.body.id}/send`).set(as('Waiter')).send({});
    note(
      `no recipe: on the menu, cost "${d.body.cost.words}"; sent outside ${from}-${to}: ${s.status} ${s.body.code}: ${s.body.message}`,
    );
    expect([s.status, s.body.code]).toEqual([409, 'OUTSIDE_HOURS']);
    expect(s.body.message).toContain(`${from} to ${to}`);
  });

  it('the dishes of before are on the menu, not weighed, and listed so', async () => {
    const old = await v.item('Chapati', 1500);
    const r = await http().get('/api/dishes/not-weighed').set(as('Store Manager'));
    expect(r.status).toBe(200);
    expect(r.body.words).toBe('Priced, not weighed');
    expect(r.body.dishes.map((d: any) => d.id)).toContain(old.id);
  });
});
