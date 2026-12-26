// The group (three branches) and Nimbus's own console. Tapas Downtown's figures are its own bills, summed.
(function (root) {
const S = root.SIM || require('./sim.js'); const { sum, ex, r500 } = S; const real = v => ex(r500(v * 1.18));
const wk = [51, 52, 53, 54, 55, 56], lw = [44, 45, 46, 47, 48, 49]; const dn = i => S.dayAgg(i), dc = i => S.dayAgg(i, true);
const G = { name: 'Tapas Group', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], dates: ['21 Dec', '22 Dec', '23 Dec', '24 Dec', '25 Dec', '26 Dec'], branches: [
  { id: 0, name: 'Tapas Downtown', short: 'Downtown', seats: 228, since: 'Open since 2019', closed: 5, seen: '21:42', stock: 61284500, sales: wk.map(i => dn(i).net), last: lw.map(i => i === 49 ? dc(i).net : dn(i).net), cov: wk.map(i => dn(i).covers), lastCov: lw.map(i => i === 49 ? dc(i).covers : dn(i).covers), manager: 'Daniel' },
  { id: 1, name: 'Tapas Kololo', short: 'Kololo', seats: 140, since: 'Open since 2022', closed: 5, seen: '21:41', stock: 44918000, sales: [5204300,5867900,8120600,13972400,11318500,9846200].map(real), last: [4980200,5310700,6204800,8930500,14420300,9105400].map(real), cov: [141,158,221,372,302,251], lastCov: [131,140,163,232,368,236], manager: 'Ruth' },
  { id: 2, name: 'Tapas Entebbe Road', short: 'Entebbe Road', seats: 96, since: 'Opened 14 Mar 2026', closed: 4, seen: '21:38', stock: 31706500, isNew: true, notClosed: 'Fri 25 Dec', sales: [2918700,3204500,4386900,6912300,5240800,3472600].map(real), last: [2610400,2847900,3120500,4408200,6830100,3391700].map(real), cov: [104,118,158,251,189,128], lastCov: [96,104,115,161,248,124], manager: 'Peter' }],
  transfers: [
    { from: 'Downtown', to: 'Entebbe Road', what: '14 cases Nile Special, 6 bottles gin', value: 2184000, state: 'Overdue', tone: 'amber', due: '19:20', steps: [['15:05', 'Peter at Entebbe Road asked'], ['15:22', 'Daniel at Downtown agreed'], ['16:20', 'Counted out by Joseph, driver Musa left'], ['19:20', 'Was due. Nobody has received it yet']] },
    { from: 'Kololo', to: 'Downtown', what: '45 kg goat ribs, 30 kg beef fillet', value: 1460000, state: 'On the road', tone: 'neutral', due: '22:25', steps: [['20:10', 'Daniel at Downtown asked'], ['20:18', 'Ruth at Kololo agreed'], ['20:55', 'Counted out by Irene, driver Musa left'], ['22:25', 'Due at Downtown']] },
    { from: 'Downtown', to: 'Kololo', what: '8 bottles Johnnie Walker Black', value: 1216000, state: 'On the road', tone: 'neutral', due: '22:40', steps: [['20:41', 'Ruth at Kololo asked'], ['20:50', 'Daniel at Downtown agreed'], ['21:10', 'Counted out by Joseph, driver Okello left'], ['22:40', 'Due at Kololo']] }] };
G.transit = sum(G.transfers.map(t => t.value));
const PAY = [1.05,1,.97,.95,1.06,1.02,.96,.95,1.03,1.07,1.01,1.02];
const weeks = (end, growth, seed, from = 0) => { const r = S.rng(seed + 300); return Array.from({ length: 12 }, (_, i) => { const n = (r() + r() - 1) * .07; return i < from ? null : Math.round(end / (1 + growth * (11 - i) / 11) * PAY[i] / PAY[11] * (i === 11 ? 1 : 1 + n) / 1000) * 1000; }); };
const own = Array.from({ length: 7 }, (_, k) => S.agg(S.span(2 + 7 * k, 8 + 7 * k)).net); const [gd, gk, ge] = G.branches;
const C = { months: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], weeks: ['28 Sep','5 Oct','12 Oct','19 Oct','26 Oct','2 Nov','9 Nov','16 Nov','23 Nov','30 Nov','7 Dec','14 Dec'],
  late: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], venues: [
  { name: 'Tapas Downtown', biz: 'Tapas Group', plan: 450000, live: -1, week: sum(gd.sales), last: sum(gd.last), sub: 'Trading since 10:00', dev: 9, spark: [...weeks(own[0], .05, 1).slice(0, 5), ...own] },
  { name: 'Tapas Kololo', biz: 'Tapas Group', plan: 400000, live: -1, week: sum(gk.sales), last: sum(gk.last), sub: 'Trading since 10:00', dev: 7, spark: weeks(70900000, .14, 8) },
  { name: 'Tapas Entebbe Road', biz: 'Tapas Group', plan: 350000, live: 2, on: '16 Mar', week: sum(ge.sales), last: sum(ge.last), sub: 'Trading since 10:00', dev: 5, spark: weeks(33700000, .31, 9) },
  { name: 'Kiira Lounge', biz: 'Kiira Lounge', plan: 450000, live: 4, on: '4 May', week: real(64218400), last: real(58862000), sub: 'Trading since 12:00', dev: 8, owes: [27000, 'Tax certificate due', 'neutral', '6% withholding tax'], spark: weeks(89400000, .12, 2) },
  { name: 'Acacia Rooftop', biz: 'Acacia Rooftop', plan: 400000, live: 6, on: '6 Jul', week: real(58907100), last: real(48523100), sub: 'Trading since 11:00', dev: 7, off: ['Bar till 2', '21:07', 35], spark: weeks(74800000, .42, 5) },
  { name: 'Harbour Grill', biz: 'Harbour Grill', plan: 350000, live: 7, on: '10 Aug', week: real(41336800), last: real(42969600), sub: 'Trading since 11:00', dev: 6, off: ['Kitchen printer', '20:51', 51], owes: [413000, '4 days overdue', 'amber', 'Reminded 24 Dec'], spark: weeks(66100000, -.05, 3) },
  { name: 'Nile Terrace', biz: 'Nile Terrace', plan: 400000, live: 11, on: '7 Dec', week: real(33480200), last: real(29733700), sub: 'Trading since 10:00', dev: 6, spark: weeks(46300000, .2, 7, 10) },
  { name: 'The Copper Pot', biz: 'The Copper Pot', plan: 350000, live: 1, on: '9 Feb', week: real(24115900), last: real(27157500), sub: 'Trading since 10:00', dev: 4, owes: [413000, '16 days overdue', 'red', 'Restricted since 24 Dec'], spark: weeks(41900000, -.24, 4) },
  { name: 'Lake View Bistro', biz: 'Lake View Bistro', plan: 300000, live: 9, on: '5 Oct', week: real(18642300), last: real(19832200), sub: 'Closed today, Boxing Day', shut: true, dev: 0, spark: weeks(30600000, -.08, 6, 1) }] };
C.venues.forEach((v, i) => { v.id = i; v.no = 'NDS-12' + String(41 + i); });
C.mrr = C.months.map((_, m) => sum(C.venues.filter(v => v.live <= m).map(v => v.plan)));
C.liveN = C.months.map((_, m) => C.venues.filter(v => v.live <= m).length);
C.weekly = C.weeks.map((_, w) => sum(C.venues.map(v => v.spark[w] || 0)));
C.billed = C.mrr.map(v => Math.round(v * 1.18));
const api = { G, C }; if (typeof module !== 'undefined') module.exports = api; root.DATA = api;
})(typeof window !== 'undefined' ? window : globalThis);
