// Real case "The beef burger costs UGX 5,700".
// The recipe drawn on Manager-Item (design/screens/html/Manager-Item.html): beef mince 150 g,
// a bun, a cheese slice, lettuce 20 g, tomato 30 g, cooking oil 10 ml, frozen chips 180 g, at the
// drawing's prices — UGX 5,700 to make, sold at 28,000: margin 22,300. Sarah the accountant sets
// the costs and reads the margins; she sells nothing. A dearer mince delivery (10 kg at 24,000 a
// kilo onto 10 kg at 18,000) moves the average to 21,000, the burger to 6,150, and puts mince on
// "Cost changed". Fictional cast; figures from the drawing.
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

jest.setTimeout(240000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let accountant: Staff;
let chef: Staff;
let waiter: Staff;
let burger: string;
const inv: Record<string, string> = {};
const http = () => w.http();

// name, recipe unit, kind, cost per display unit (kg, L or piece), recipe amount
const RECIPE = [
  ['Beef mince', 'g', 'WEIGHT', '18000', '150'],
  ['Burger bun', 'piece', 'COUNT', '800', '1'],
  ['Cheese slice', 'piece', 'COUNT', '600', '1'],
  ['Lettuce', 'g', 'WEIGHT', '5000', '20'],
  ['Tomato', 'g', 'WEIGHT', '5000', '30'],
  ['Cooking oil', 'ml', 'VOLUME', '9000', '10'],
  ['Chips, frozen', 'g', 'WEIGHT', '7000', '180'],
] as const;

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Tom');
  accountant = await makeEmployee(w, 'Accountant', 'Sarah');
  chef = await makeEmployee(w, 'Chef', 'Usher');
  waiter = await makeEmployee(w, 'Waiter', 'Viola');
  await ensureShift(w, waiter.token);
  for (const [name, unit, kind] of RECIPE) {
    const c = await http()
      .post('/api/inventory/items')
      .set(w.as(manager.token))
      .send({ name: `${name} ${w.run}`, unit, theoreticalUnitCost: '1' });
    expect(c.status).toBe(201);
    inv[name] = c.body.id;
    await http()
      .patch(`/api/stock/items/${c.body.id}`)
      .set(w.as(manager.token))
      .send({ stockKind: kind });
  }
  await http()
    .post('/api/stock/opening')
    .set(w.as(manager.token))
    .send({ inventoryItemId: inv['Beef mince'], amount: '10', unit: 'kg' });
  burger = (await makeItem(w, 'Beef burger', 28000, 'KITCHEN')).id;
  const r = await http()
    .post(`/api/inventory/recipes/${burger}`)
    .set(w.as(manager.token))
    .send({
      ingredients: RECIPE.map(([name, unit, , , amt]) => ({
        inventoryItemId: inv[name],
        qtyPerUnit: amt,
        unit,
      })),
    });
  expect(r.status).toBeLessThan(300);
  await http()
    .patch(`/api/menu/items/${burger}/sold-as`)
    .set(w.as(manager.token))
    .send({ soldAs: 'RECIPE' });
});
afterAll(async () => w?.app.close());

describe('The beef burger costs UGX 5,700', () => {
  it('before any cost is set: no cost and no margin, and every ingredient is on "No cost yet"', async () => {
    const c = await http().get(`/api/cost/items/${burger}`).set(w.as(accountant.token));
    expect(c.status).toBe(200);
    expect([c.body.servings[0].cost, c.body.servings[0].margin]).toEqual([null, null]);
    const n = await http().get('/api/cost/no-cost').set(w.as(accountant.token));
    const ids = n.body.data.map((x: any) => x.inventoryItemId);
    for (const [name] of RECIPE) expect(ids).toContain(inv[name]);
    expect(n.body.data.find((x: any) => x.inventoryItemId === inv['Beef mince']).dishes).toEqual([
      expect.objectContaining({ id: burger }),
    ]);
  });

  it("Sarah sets the drawing's prices: the burger costs 5,700 and earns 22,300", async () => {
    for (const [name, , , cost] of RECIPE) {
      const p = await http()
        .put(`/api/stock/items/${inv[name]}/cost`)
        .set(w.as(accountant.token))
        .send({ unitCost: cost });
      expect(p.status).toBe(200);
    }
    const c = await http().get(`/api/cost/items/${burger}`).set(w.as(accountant.token));
    const s = c.body.servings[0];
    // T16A part 4: the margin is on the price without VAT. 28,000 holds 18 % VAT, so the
    // price without it is 28,000 x 100 / 118 = 23,728.81 and the margin 18,028.81 (75.98 %).
    expect([s.price, s.vatPct, s.priceWithoutVat, s.cost, s.margin, s.marginPercent]).toEqual([
      '28000.00',
      '18.00',
      '23728.81',
      '5700.00',
      '18028.81',
      '75.98',
    ]);
    const mince = s.rows.find((x: any) => x.inventoryItemId === inv['Beef mince']);
    expect([mince.amount, mince.value]).toEqual([150, '2700.00']);
    const n = await http().get('/api/cost/no-cost').set(w.as(accountant.token));
    expect(n.body.data.map((x: any) => x.inventoryItemId)).not.toContain(inv['Beef mince']);
    const all = await http().get('/api/cost/items').set(w.as(manager.token));
    expect(all.body.data.find((x: any) => x.menuItemId === burger).cost).toBe('5700.00');
  });

  it('a dearer mince delivery: average 21,000 a kilo, the burger 6,150, mince on "Cost changed"', async () => {
    const d = await http()
      .post('/api/deliveries')
      .set(w.as(manager.token))
      .send({
        supplierName: 'Fictional Meats Ltd',
        lines: [
          { inventoryItemId: inv['Beef mince'], amount: '10', unit: 'kg', unitCost: '24000' },
        ],
      });
    expect(d.status).toBe(201);
    expect(d.body.lines[0]).toMatchObject({ costChanged: true });
    const c = await http().get(`/api/cost/items/${burger}`).set(w.as(accountant.token));
    // On the price without VAT (T16A part 4): 23,728.81 - 6,150.
    expect([c.body.servings[0].cost, c.body.servings[0].margin]).toEqual(['6150.00', '17578.81']);
    const ch = await http().get('/api/cost-changes').set(w.as(accountant.token));
    expect(ch.body.data.map((x: any) => x.inventoryItemId)).toContain(inv['Beef mince']);
    const mine = await http().get('/api/alerts/mine').set(w.as(accountant.token));
    expect(
      mine.body.data.some(
        (a: any) => a.kind === 'COST_CHANGED' && a.subjectId === inv['Beef mince'],
      ),
    ).toBe(true);
  });

  it('Sarah sees costs and stock and sells nothing; the chef and the waiter see no cost', async () => {
    expect((await http().get('/api/stock/levels').set(w.as(accountant.token))).status).toBe(200);
    expect((await http().get('/api/cost/items').set(w.as(accountant.token))).status).toBe(200);
    const t = await makeTable(w, 'T9C');
    const sell = await http()
      .post('/api/pos/orders')
      .set(w.as(accountant.token))
      .send({ serviceType: 'DINE_IN', tableId: t.id });
    expect(sell.status).toBe(403);
    for (const s of [chef, waiter]) {
      expect((await http().get('/api/cost/items').set(w.as(s.token))).status).toBe(403);
      expect((await http().get(`/api/cost/items/${burger}`).set(w.as(s.token))).status).toBe(403);
    }
  });

  it("setting mince's cost again answers the COST_CHANGED alert", async () => {
    await http()
      .put(`/api/stock/items/${inv['Beef mince']}/cost`)
      .set(w.as(accountant.token))
      .send({ unitCost: '21000' });
    const open = await w.prisma.staffAlert.count({
      where: { kind: 'COST_CHANGED', subjectId: inv['Beef mince'], state: 'OPEN' },
    });
    expect(open).toBe(0);
  });
});
