// A small simulated venue. Every figure in the prototype is a sum of these bills, so every figure can open its bills.
// Fictional venue, people and figures. Money is whole UGX; prices include 18% VAT, and VAT is taken out line by line,
// so a total by hour, by section, by item or by payment always adds up to the same number.
(function (root) {
const sum = a => a.reduce((x, y) => x + y, 0);
const VAT = 1.18, ex = v => Math.round(v / VAT), r500 = v => Math.round(v / 500) * 500;
const NOW = 21 * 60 + 42;                                                 // 21:42, minutes from midnight
const HOURS = Array.from({ length: 17 }, (_, i) => 10 + i);               // 10:00 to 02:00
const WD = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'], MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// name, category, made by, price incl. VAT, recipe cost as a share of the ex-VAT price, how often picked: lunch, afternoon, night
const RAW = [
  ['Nile Special 500 ml','Beer','bar',8000,.44,8,9,26],['Club Pilsener 500 ml','Beer','bar',8000,.44,6,7,18],['Bell Lager 500 ml','Beer','bar',7000,.45,4,5,11],['Guinness 500 ml','Beer','bar',10000,.42,2,3,9],['Castle Lite 330 ml','Beer','bar',8000,.43,2,3,7],['Heineken 330 ml','Beer','bar',12000,.41,1,2,5],
  ['Uganda Waragi, tot','Spirits','bar',6000,.2,1,2,12],['Johnnie Walker Black, tot','Spirits','bar',18000,.27,1,1,9],['Jameson, tot','Spirits','bar',16000,.26,1,1,8],['Tanqueray, tot','Spirits','bar',15000,.25,1,1,6],['Captain Morgan, tot','Spirits','bar',10000,.22,0,1,5],['Uganda Waragi 750 ml','Spirits','bar',90000,.31,0,0,.9],['Johnnie Walker Black 750 ml','Spirits','bar',320000,.39,0,0,.42],
  ['Mojito','Cocktails','bar',22000,.21,2,4,12],['Gin and tonic','Cocktails','bar',24000,.22,1,3,9],['Old Fashioned','Cocktails','bar',28000,.24,0,1,5],['Passion caipirinha','Cocktails','bar',25000,.2,1,3,7],['Espresso martini','Cocktails','bar',30000,.23,0,1,4],['Sangria jug','Cocktails','bar',75000,.24,.4,.8,1.3],
  ['House red, glass','Wine','bar',18000,.33,2,2,5],['Pinot grigio, glass','Wine','bar',18000,.34,1,2,3],['Malbec, bottle','Wine','bar',110000,.38,.3,.2,.8],['Prosecco, bottle','Wine','bar',140000,.4,.1,.2,.5],
  ['Soda 300 ml','Soft drinks','bar',4000,.36,14,12,9],['Water 500 ml','Soft drinks','bar',3000,.3,16,11,10],['Fresh passion juice','Soft drinks','bar',10000,.24,8,8,4],['Tonic water','Soft drinks','bar',5000,.38,1,2,5],
  ['Cappuccino','Coffee and tea','coffee',10000,.21,6,10,1.2],['African coffee','Coffee and tea','coffee',9000,.2,5,9,1],['Espresso','Coffee and tea','coffee',7000,.18,3,4,.8],['Espresso tonic','Coffee and tea','coffee',14000,.25,.3,.5,.1],
  ['Churros','Desserts','coffee',18000,.28,1.5,3,1.6],['Chocolate cake','Desserts','coffee',20000,.31,1.6,3,1.4],['Crema catalana','Desserts','coffee',19000,.27,1,1.4,.9],
  ['Goat ribs platter','Grills','kitchen',55000,.41,4,2,6],['Chicken wings, 12','Grills','kitchen',38000,.38,5,4,8],['Nyama choma platter','Grills','kitchen',48000,.42,4,2,5],['Pork ribs','Grills','kitchen',45000,.4,3,1.4,3.6],['Tilapia, whole grilled','Grills','kitchen',45000,.39,4,1.4,2.4],['Beef fillet skewers','Grills','kitchen',42000,.41,2,1,2],['Lamb chops','Grills','kitchen',65000,.43,1,.4,1],
  ['Patatas bravas','Tapas','kitchen',18000,.26,4,5,7],['Beef samosas','Tapas','kitchen',12000,.29,4,6,5],['Croquettes','Tapas','kitchen',20000,.3,3,3,4],['Meatballs','Tapas','kitchen',26000,.33,2.4,2,2.8],['Calamari','Tapas','kitchen',35000,.37,2,1.4,2.2],['Garlic prawns','Tapas','kitchen',45000,.44,1.2,.7,1.4],['Tomato bread','Tapas','kitchen',12000,.22,2.4,3,3],['Chorizo in wine','Tapas','kitchen',30000,.36,1.2,1,1.6],['Mushroom toast','Tapas','kitchen',19000,.27,1,.9,.8],['Grilled halloumi','Tapas','kitchen',26000,.4,.7,.6,.5],['Stuffed peppers','Tapas','kitchen',22000,.31,.4,.4,.3],['Fish tacos','Tapas','kitchen',32000,.42,.8,.6,.6],['Beetroot carpaccio','Tapas','kitchen',28000,.24,.3,.2,.2],
  ['House burger','Mains','kitchen',32000,.36,5,3,3],['Chicken paella','Mains','kitchen',38000,.35,3,1.2,1.6],['Veg paella','Mains','kitchen',30000,.31,.6,.4,.3],['Chips masala','Mains','kitchen',15000,.27,5,5,5],['Rolex, chef\u2019s','Mains','kitchen',14000,.3,5,5,2],['Caesar salad','Mains','kitchen',28000,.29,2.2,1,.7],
];
const ITEMS = RAW.map(([name, cat, made, price, cost, a, b, c], i) => ({ i, name, cat, made, price, cost, w: [a, b, c], drink: made === 'bar' || cat === 'Coffee and tea' }));
const CATS = [...new Set(ITEMS.map(x => x.cat))];
const MADE = { bar: 'Bar', kitchen: 'Kitchen', coffee: 'Coffee bar' }, SOLD = { bar: 'Bar', restaurant: 'Restaurant', garden: 'Garden' }, PAY = { momo: 'Mobile money', cash: 'Cash', card: 'Card' };
const drinks = ITEMS.filter(x => x.drink), food = ITEMS.filter(x => !x.drink);
const rng = seed => { let t = Math.imul(seed + 11, 2654435761) >>> 0; return () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
const cum = (list, p) => { let t = 0; return list.map(x => (t += x.w[p])); };
const CD = [0, 1, 2].map(p => cum(drinks, p)), CF = [0, 1, 2].map(p => cum(food, p));
const pick = (r, list, c) => { const v = r() * c[c.length - 1]; let lo = 0, hi = c.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < v) lo = m + 1; else hi = m; } return list[lo]; };

const SHAPE = {
  Mon: [1.4,2.6,8.6,12.4,8.4,4.2,3.8,6.0,10.2,13.6,13.0,9.6,4.6,1.6,0,0,0], Tue: [1.1,2.0,7.0,10.8,9.4,5.2,4.4,6.8,11.0,14.0,13.4,9.4,4.2,1.3,0,0,0],
  Wed: [1.0,2.1,6.6,10.4,8.2,4.6,4.6,7.4,11.2,13.8,13.6,10.2,4.8,1.5,0,0,0], Thu: [0.9,1.8,6.0,9.6,7.6,4.2,4.0,6.6,10.4,13.4,14.2,11.8,6.4,2.4,0.7,0,0],
  Fri: [0.5,1.0,3.4,5.6,4.2,2.2,2.4,4.2,6.8,9.6,11.8,12.6,12.4,10.6,7.6,4.0,1.6], Sat: [0.6,1.1,3.1,5.1,4.1,2.5,2.3,3.3,5.5,8.2,10.9,12.6,13.3,12.5,10.0,6.8,3.3],
  Sun: [2.0,4.0,10.0,15.5,14.5,9.5,7.0,7.5,9.5,9.0,6.5,3.5,1.5,0,0,0,0],
};
const TODAY_HOURS = [118000,196000,634000,1104000,1149000,788000,804000,948000,1380000,2485000,3437000,3150000]; // Boxing Day: slow lunch, strong evening
const SIZE = [ // day totals to aim at, Sat 31 Oct to Fri 25 Dec 2026
  23480000,12960000,6310000,8240000,8620000,13840000,20350000, 27240000,11020000,7460000,7180000,10390000,11210000,23860000,
  24150000,13570000,7810000,8690000,9020000,14120000,21090000, 26630000,10840000,6420000,7350000,10180000,11630000,22470000,
  26240000,12130000,7020000,7910000,9630000,12410000,22870000, 27930000,13380000,7310000,8560000,9940000,12880000,23790000,
  26580000,12640000,7105000,7480000,8913000,13205000,21950000, 27610000,13120000,7612000,8934000,12409000,21836000,18643000,
];
const TODAY = 56;
const wob = (d, h) => 1 + (((d * 37 + h * 91 + d * h * 13 + 7) % 23) - 11) / 100;
const DAYS = Array.from({ length: 57 }, (_, i) => { const t = new Date(Date.UTC(2026, 9, 31 + i)), wd = WD[i % 7]; return { i, wd, d: t.getUTCDate(), mon: MON[t.getUTCMonth()], label: `${wd} ${t.getUTCDate()} ${MON[t.getUTCMonth()]}`, short: `${t.getUTCDate()} ${MON[t.getUTCMonth()]}`, flag: i === 55 ? 'Christmas Day' : i === 56 ? 'Boxing Day' : null }; });
const targets = i => i === TODAY ? TODAY_HOURS : (() => { const s = SHAPE[DAYS[i].wd], t = sum(s); return s.map((w, h) => w ? SIZE[i] * w / t * wob(i, h + 1) : 0); })();
const WAITERS = ['Grace', 'Samuel', 'Aisha', 'Patience', 'Joel'], BARS = ['Brian', 'Stella'];
const AREAS = [['bar', 'Bar', 22], ['restaurant', 'Restaurant', 20], ['garden', 'Garden', 18]];
const FIRST = 52306; const starts = []; let nextNo = FIRST;
const cache = {};
function build(i) {
  const r = rng(i * 977 + 5), T = targets(i), out = [];
  for (let h = 0; h < 17; h++) {
    const want = T[h] || 0; if (!want) continue; let got = 0; const hr = HOURS[h], p = hr < 15 ? 0 : hr < 18 ? 1 : 2;
    while (got < want * (1 - .012)) {
      const room = want - got, last = i === TODAY && hr === 21 ? 42 : 60, min = hr * 60 + Math.floor(r() * last);
      const covers = room < 40000 ? 1 : 1 + Math.floor(Math.pow(r(), 1.9) * 7), area = AREAS[(v => v < (p === 2 ? .46 : .22) ? 0 : v < .74 ? 1 : 2)(r())];
      const lines = new Map(), add = (it, q) => lines.set(it.i, (lines.get(it.i) || 0) + q);
      const nd = Math.max(1, Math.round(covers * (p === 2 ? 1.15 + r() * 1.7 : .7 + r() * .8))), nf = Math.round(covers * (area[0] === 'bar' ? .15 + r() * .5 : .5 + r() * .55));
      for (let k = 0; k < nd;) { const it = pick(r, drinks, CD[p]); const q = it.price > 60000 ? 1 : Math.min(nd - k, 1 + Math.floor(r() * 2.6)); add(it, q); k += q; }
      for (let k = 0; k < nf; k++) add(pick(r, food, CF[p]), 1);
      const disc = r() < (i === TODAY && hr >= 18 ? .2 : .035) ? .1 : 0;
      let L = [...lines].map(([id, q]) => { const gross = ITEMS[id].price * q, incl = disc ? r500(gross * (1 - disc)) : gross; return { id, q, gross, incl, net: ex(incl) }; });
      let net = sum(L.map(l => l.net)); if (net > room * 1.35 && got > 0) { L = [L.reduce((a, b) => (Math.abs(b.net - room) < Math.abs(a.net - room) ? b : a))]; net = L[0].net; }
      const incl = sum(L.map(l => l.incl)), stay = Math.round((area[0] === 'bar' ? 14 : 30) + r() * (area[0] === 'bar' ? 38 : 48));
      const v = r(), pay = incl > 260000 ? (v < .5 ? 'card' : v < .9 ? 'momo' : 'cash') : v < .47 ? 'momo' : v < .82 ? 'cash' : 'card';
      const table = 1 + Math.floor(r() * area[2]) + (area[0] === 'restaurant' ? 22 : area[0] === 'garden' ? 42 : 0);
      const waiter = area[0] === 'bar' ? BARS[Math.floor(r() * 2)] : WAITERS[Math.floor(r() * 5)], till = area[0] === 'bar' ? 2 : r() < .62 ? 1 : 3;
      const vd = r() < (i === TODAY && hr >= 19 && waiter === 'Joel' ? .42 : .009) ? pick(r, p === 2 ? drinks : food, p === 2 ? CD[p] : CF[p]) : null;
      const bill = { day: i, h, min, covers, area: area[0], where: r() < .18 && area[0] === 'bar' ? 'Tab, Bar' : `Table ${table}, ${area[1]}`, waiter, till, lines: L, incl, net, disc: sum(L.map(l => l.gross - l.incl)), pay, close: min + stay,
        voided: vd && { id: vd.i, q: 1, incl: vd.price, at: min + Math.max(4, stay - 5) } };
      bill.open = i === TODAY && bill.close > NOW; if (bill.open) { bill.pay = null; if (bill.voided && bill.voided.at > NOW) bill.voided = null; }
      out.push(bill); got += net;
    }
  }
  out.sort((a, b) => a.min - b.min); return out;
}
// bill numbers run in one sequence across the days
let counted = null; const counts = () => counted || (counted = DAYS.map(d => (cache[d.i] = build(d.i)).length), DAYS.forEach(d => { starts[d.i] = nextNo; nextNo += counted[d.i]; cache[d.i].forEach((b, k) => { b.no = starts[d.i] + k; }); }), counted);
const day = i => { counts(); return cache[i]; };

const blank = () => ({ net: 0, incl: 0, bills: 0, covers: 0, cost: 0, disc: 0, hours: Array(17).fill(0), hCov: Array(17).fill(0), hBills: Array(17).fill(0), made: { bar: 0, kitchen: 0, coffee: 0 }, madeCost: { bar: 0, kitchen: 0, coffee: 0 }, madeH: { bar: Array(17).fill(0), kitchen: Array(17).fill(0), coffee: Array(17).fill(0) }, sold: { bar: 0, restaurant: 0, garden: 0 }, soldCov: { bar: 0, restaurant: 0, garden: 0 }, qty: ITEMS.map(() => 0), itemNet: ITEMS.map(() => 0), pay: { momo: 0, cash: 0, card: 0, open: 0 }, payN: { momo: 0, cash: 0, card: 0, open: 0 }, voids: 0, voidN: 0, discN: 0 });
const aggs = {};
// one day's figures; cut = count only what had been sold by 21:42, and what was still open then
function dayAgg(i, cut) {
  const key = i + (cut ? 'c' : ''); if (aggs[key]) return aggs[key]; const A = blank();
  for (const b of day(i)) {
    if (cut && b.min >= NOW) continue;
    A.net += b.net; A.incl += b.incl; A.bills++; A.covers += b.covers; A.disc += b.disc; if (b.disc) A.discN++; A.hours[b.h] += b.net; A.hCov[b.h] += b.covers; A.hBills[b.h]++; A.sold[b.area] += b.net; A.soldCov[b.area] += b.covers;
    const st = b.open || cut && b.close > NOW ? 'open' : b.pay; A.pay[st] += b.incl; A.payN[st]++;
    if (b.voided && !(cut && b.voided.at > NOW)) { A.voids += b.voided.incl; A.voidN++; }
    for (const l of b.lines) { const it = ITEMS[l.id], c = Math.round(l.net * it.cost); A.qty[l.id] += l.q; A.itemNet[l.id] += l.net; A.made[it.made] += l.net; A.madeH[it.made][b.h] += l.net; A.madeCost[it.made] += c; A.cost += c; }
  }
  return aggs[key] = A;
}
const addTo = (A, B, k = 1) => { for (const f in B) { if (typeof B[f] === 'number') A[f] += B[f] * k; else if (Array.isArray(B[f])) B[f].forEach((v, j) => { A[f][j] += v * k; }); else addTo(A[f], B[f], k); } return A; };
// the figures for a set of days. cuts: days counted only to 21:42. mean: the average day instead of the total
const agg = (ids, { cuts = [], mean = false } = {}) => { const A = blank(); ids.forEach(i => addTo(A, dayAgg(i, cuts.includes(i)), mean ? 1 / ids.length : 1)); return A; };
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
const clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const api = { sum, ex, r500, NOW, HOURS, DAYS, TODAY, ITEMS, CATS, MADE, SOLD, PAY, day, dayAgg, agg, span, clock, SHAPE, rng, find: no => { counts(); for (const d of DAYS) { const k = no - starts[d.i]; if (k >= 0 && k < cache[d.i].length) return cache[d.i][k]; } return null; } };
if (typeof module !== 'undefined') module.exports = api; root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
