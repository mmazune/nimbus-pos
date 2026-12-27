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
  ['Goat ribs platter','Grills','kitchen',55000,.41,4,2,6],['Chicken wings','Grills','kitchen',38000,.38,5,4,8],['Nyama choma platter','Grills','kitchen',48000,.42,4,2,5],['Pork ribs','Grills','kitchen',45000,.4,3,1.4,3.6],['Tilapia, whole grilled','Grills','kitchen',45000,.39,4,1.4,2.4],['Beef fillet skewers','Grills','kitchen',42000,.41,2,1,2],['Lamb chops','Grills','kitchen',65000,.43,1,.4,1],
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
      bill.p0 = pay; out.push(bill); got += net;
    }
  }
  if (i === TODAY) { const late = out.filter(b => b.h === 11), m2 = late.map(b => b.min).filter(m => m > NOW - 14), tiny = late.filter(b => b.incl < 110000).sort((a, b) => b.covers - a.covers || a.incl - b.incl).slice(0, m2.length), move = (b, m) => { const s = b.close - b.min; b.min = m; b.close = m + s; b.open = b.close > NOW; b.pay = b.open ? null : b.p0; if (b.voided && b.voided.at > NOW) b.voided = null; };
    const from = tiny.filter(b => b.min <= NOW - 14), to = late.filter(b => b.min > NOW - 14 && !tiny.includes(b)); from.forEach((b, k) => { const o = to[k], m = b.min; move(b, o.min); move(o, m); }); }
  out.sort((a, b) => a.min - b.min); return out;
}
// bill numbers run in one sequence across the days
let counted = null; const counts = () => counted || (counted = DAYS.map(d => (cache[d.i] = build(d.i)).length), DAYS.forEach(d => { starts[d.i] = nextNo; nextNo += counted[d.i]; cache[d.i].forEach((b, k) => { b.no = starts[d.i] + k; }); }), counted);
const day = i => { counts(); return cache[i]; };

const blank = () => ({ net: 0, incl: 0, bills: 0, covers: 0, cost: 0, disc: 0, hours: Array(17).fill(0), hCov: Array(17).fill(0), hBills: Array(17).fill(0), made: { bar: 0, kitchen: 0, coffee: 0 }, madeCost: { bar: 0, kitchen: 0, coffee: 0 }, madeH: { bar: Array(17).fill(0), kitchen: Array(17).fill(0), coffee: Array(17).fill(0) }, sold: { bar: 0, restaurant: 0, garden: 0 }, soldH: { bar: Array(17).fill(0), restaurant: Array(17).fill(0), garden: Array(17).fill(0) }, soldCov: { bar: 0, restaurant: 0, garden: 0 }, qty: ITEMS.map(() => 0), itemNet: ITEMS.map(() => 0), itemCost: ITEMS.map(() => 0), pay: { momo: 0, cash: 0, card: 0, open: 0 }, payN: { momo: 0, cash: 0, card: 0, open: 0 }, voids: 0, voidN: 0, discN: 0 });
const aggs = {};
// one day's figures; cut = count only what had been sold by 21:42, and what was still open then
function dayAgg(i, cut) {
  const key = i + (cut ? 'c' : ''); if (aggs[key]) return aggs[key]; const A = blank();
  for (const b of day(i)) {
    if (cut && b.min >= NOW) continue;
    A.net += b.net; A.incl += b.incl; A.bills++; A.covers += b.covers; A.disc += b.disc; if (b.disc) A.discN++; A.hours[b.h] += b.net; A.hCov[b.h] += b.covers; A.hBills[b.h]++; A.sold[b.area] += b.net; A.soldH[b.area][b.h] += b.net; A.soldCov[b.area] += b.covers;
    const st = b.open || cut && b.close > NOW ? 'open' : b.pay; A.pay[st] += b.incl; A.payN[st]++;
    if (b.voided && !(cut && b.voided.at > NOW)) { A.voids += b.voided.incl; A.voidN++; }
    for (const l of b.lines) { const it = ITEMS[l.id], c = Math.round(ex(l.gross) * it.cost); A.itemCost[l.id] += c; A.qty[l.id] += l.q; A.itemNet[l.id] += l.net; A.made[it.made] += l.net; A.madeH[it.made][b.h] += l.net; A.madeCost[it.made] += c; A.cost += c; }
  }
  return aggs[key] = A;
}
const addTo = (A, B, k = 1) => { for (const f in B) { if (typeof B[f] === 'number') A[f] += B[f] * k; else if (Array.isArray(B[f])) B[f].forEach((v, j) => { A[f][j] += v * k; }); else addTo(A[f], B[f], k); } return A; };
// the figures for a set of days. cuts: days counted only to 21:42. mean: the average day instead of the total
const agg = (ids, { cuts = [], mean = false } = {}) => { const A = blank(); ids.forEach(i => addTo(A, dayAgg(i, cuts.includes(i)), mean ? 1 / ids.length : 1)); return A; };
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
const clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/* ---------- more that a venue records: tables, kitchen minutes, wages, the shelf, clean nights ---------- */
const tableOf = b => { const m = /^Table (\d+)/.exec(b.where); return m ? +m[1] : 0; };
const FLOOR = [['bar', 'Bar', 1, 22], ['restaurant', 'Restaurant', 23, 20], ['garden', 'Garden', 43, 18]];
const SEATS = 228;
// minutes from "sent" to "ready" for the food on a bill; no food, no minutes. Busy hours are slower
const LOAD = [0, 0, 2, 4, 3, 1, 0, 0, 2, 4, 6, 8, 7, 4, 2, 1, 0];
const prep = b => { if (b.prep !== undefined) return b.prep; const f = sum(b.lines.filter(l => ITEMS[l.id].made === 'kitchen').map(l => l.q)); if (!f) return (b.prep = null); const r = rng(b.no * 31 + 7), load = LOAD[b.h] * (b.day === TODAY ? 1.1 : .85); return (b.prep = Math.round(7 + Math.min(9, f * 1.3) + load + r() * 7 + (r() < .08 ? 9 : 0))); };
const mid = (a, q = .5) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null; };
const speed = (ids, h = null) => ids.flatMap(i => day(i)).filter(b => (h == null || b.h === h) && !(b.day === TODAY && b.min + (prep(b) || 0) > NOW)).map(prep).filter(x => x != null);
// guests in the room, every 15 minutes from 10:00
const room = i => Array.from({ length: 68 }, (_, k) => { const m = 600 + k * 15; return i === TODAY && m > NOW ? null : sum(day(i).filter(b => b.min <= m && b.close > m).map(b => b.covers)); });
const roomNow = i => sum(day(i).filter(b => b.min <= NOW && b.close > NOW).map(b => b.covers));
// wages from the rota: role, people on a normal day and on a busy one, from, to, UGX an hour
const ROTA = [['Kitchen', 5, 7, 10, 18, 5200], ['Kitchen, late', 5, 8, 17, 26, 5200], ['Waiters', 4, 5, 10, 18, 4200], ['Waiters, late', 5, 7, 17, 27, 4200], ['Bar', 2, 3, 10, 18, 4800], ['Bar, late', 3, 5, 17, 27, 4800], ['Cashiers', 2, 3, 10, 27, 4600], ['Cleaning and guards', 4, 5, 9, 27, 3000]];
const busy = i => ['Fri', 'Sat'].includes(DAYS[i].wd) || i === 54;
const wageRows = (i, cut) => ROTA.map(([role, a, b, from, to, rate]) => { const n = busy(i) ? b : a, end = cut ? Math.min(to, NOW / 60) : to, hrs = Math.max(0, end - from); return { role, n, hrs, pay: Math.round(n * hrs * rate) }; });
const wages = (i, cut) => sum(wageRows(i, cut || i === TODAY).map(r => r.pay));
// a night is clean when every till is right to within UGX 5,000 and every mobile-money payment is matched
const BROKE = { 8: ['Till 1 was over by UGX 22,000', 22000], 19: ['One mobile-money payment was never matched', 41000], 33: ['Till 3 was short by UGX 28,000', 28000], 43: ['One mobile-money payment was never matched', 64000], 55: ['Till 2 was short by UGX 45,000', 45000] };
const night = i => BROKE[i] ? { i, ok: false, why: BROKE[i][0], v: BROKE[i][1] } : { i, ok: true, diff: [0, 500, -1000, 0, 2000, -500, 0, 1500, -3000, 0][(i * 7) % 10] };
const runs = () => { let best = 0, cur = 0, last = 0; for (let i = 0; i < TODAY; i++) { if (night(i).ok) { cur++; best = Math.max(best, cur); } else { if (cur) last = cur; cur = 0; } } return { cur, last: cur || last, best }; };
// the shelf: what is left now, what a full shelf holds, and how it is counted. Spirits are poured in 25 ml tots, 30 to a bottle
const SHELF = [{ id: 0, left: 12, par: 144, u: 'bottles', store: '264 in the main store' }, { id: 1, left: 46, par: 120, u: 'bottles', store: '192 in the main store' }, { id: 3, left: 31, par: 72, u: 'bottles', store: '48 in the main store' }, { id: 6, left: 4.3, par: 10, u: 'bottles', per: 30, store: '18 in the main store' }, { id: 7, left: 1.4, par: 6, u: 'bottles', per: 30, store: '9 in the main store' }, { id: 26, left: 58, par: 96, u: 'bottles', store: '144 in the main store' }, { id: 38, left: 4, par: 24, u: 'portions', store: 'None. Order from the lake by 10:00' }, { id: 34, left: 9, par: 30, u: 'portions', store: '21 in the cold room' }, { id: 35, left: 22, par: 40, u: 'portions', store: '30 in the cold room' }, { id: 39, left: 16, par: 30, u: 'portions', store: '12 in the cold room' }];
const shelf = () => SHELF.map(s => { const pace = sum(day(TODAY).filter(b => b.min >= 1200).flatMap(b => b.lines).filter(l => l.id === s.id).map(l => l.q)) / 1.7, unit = s.left * (s.per || 1), mins = pace ? unit / pace * 60 : 1e4; return { ...s, name: ITEMS[s.id].name, made: ITEMS[s.id].made, pace, mins, out: mins < 60 * 5.2 ? NOW + mins : null, sold: dayAgg(TODAY).qty[s.id] }; }).sort((a, b) => a.mins - b.mins);
// where tonight will land: today so far, carried on the way each of the last four Saturdays went from 21:42 to closing
const land = () => { const now = dayAgg(TODAY).net, each = [28, 35, 42, 49].map(i => ({ i, by: dayAgg(i, true).net, end: dayAgg(i).net, v: Math.round(now * dayAgg(i).net / dayAgg(i, true).net) })); const v = each.map(e => e.v); return { now, each, lo: Math.min(...v), hi: Math.max(...v), mid: Math.round(sum(v) / 4) }; };
// where the week will land: so far, the rest of tonight, and an ordinary Sunday
const landWeek = () => { const now = agg(span(51, 56)).net, tonight = land().mid - dayAgg(TODAY).net, ds = DAYS.filter(d => d.wd === 'Sun' && d.i < TODAY && !d.flag).slice(-4), sun = Math.round(sum(ds.map(d => dayAgg(d.i).net)) / ds.length); return { now, tonight, sun, n: ds.length, mid: now + tonight + sun }; };
const TARGET = { today: 28000000, week: 108000000 };
const api = { tableOf, FLOOR, SEATS, prep, mid, speed, room, roomNow, wages, wageRows, night, runs, shelf, land, landWeek, TARGET, busy, sum, ex, r500, NOW, HOURS, DAYS, TODAY, ITEMS, CATS, MADE, SOLD, PAY, day, dayAgg, agg, span, clock, SHAPE, rng, find: no => { counts(); for (const d of DAYS) { const k = no - starts[d.i]; if (k >= 0 && k < cache[d.i].length) return cache[d.i][k]; } return null; } };
if (typeof module !== 'undefined') module.exports = api; root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
