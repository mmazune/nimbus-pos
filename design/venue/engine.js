/* What happens when somebody does something. One set of records for the whole venue: every screen on every machine reads these,
   so what is punched on one is on the others. Nothing here draws anything. */
(function (root) {
const D = root.DATA || require('./data.js'), sum = a => a.reduce((x, y) => x + y, 0), LIMIT = 1000000, KEEP = 200000;
let S;
const rng = seed => { let t = Math.imul(seed + 11, 2654435761) >>> 0; return () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
const id = () => ++S.seq, P = i => D.PEOPLE.find(p => p.id === i), item = l => D.M[l.m];
const areaOf = n => D.AREAS.find(a => n >= a.from && n <= a.to), TABLES = Array.from({ length: 60 }, (_, i) => i + 1);

/* a line on a bill */
const line = (name, x = {}) => ({ id: id(), m: D.by[name].id, sv: D.by[name].sv ? 0 : null, q: 1, ch: [], ex: [], note: '', al: [], seat: 0, sent: null, ready: null, served: null, held: false, take: false, void: null, house: null, price: null, ...x });
const one = l => { const m = item(l); return l.price ?? ((m.sv ? m.sv[l.sv][1] : m.p) + sum(l.ex.map(e => (m.ex || []).find(x => x[0] === e)?.[1] || 0))); };
const amt = l => l.void || l.house ? 0 : one(l) * l.q;
const lname = l => l.open || item(l).n, lsub = l => [item(l).sv && !l.open ? item(l).sv[l.sv][0] : '', ...l.ch, ...l.ex, ...(l.lo || []).map(z => `No ${z.toLowerCase()}`), l.offer ? 'Offer' : '', l.seat ? `Guest ${l.seat}` : '', l.take ? 'Takeaway' : '', l.note].filter(Boolean).join(' \u00b7 ');
const lst = l => l.void ? 'void' : l.served ? 'served' : l.ready ? 'ready' : l.sent ? 'making' : l.held ? 'held' : 'new';
const waited = l => S.now - l.sent, usual = l => l.us ?? item(l).m, lateAt = l => usual(l) + D.GR[item(l).made], isLate = l => lst(l) === 'making' && waited(l) >= lateAt(l);
/* everything one person sent to one station in one go has one clock: the slowest dish */
const stamp = o => { const G = {}; o.lines.filter(l => l.sent).forEach(l => { const k = `${l.rnd || l.sent}${item(l).made}${l.again ? l.id : ''}`; (G[k] ||= []).push(l); }); Object.values(G).forEach(L => { const m = Math.max(...L.map(l => item(l).m)); L.forEach(l => { l.us = m; }); }); };
/* what cannot be sent now: finished, or its kitchen is closed, or more than what is left */
const sideOut = l => (item(l).ch || []).some(c => c[0] === 'With') && l.ch.find(c => D.SIDEOF[c] && S.out[D.by[D.SIDEOF[c]].id]);
const blocked = l => !l.open && (!!S.out[l.m] || !!sideOut(l) || (!!S.kshut && item(l).made === 'kitchen') || (S.left && S.left[l.m] != null && l.q > S.left[l.m]));

/* a bill */
const live = o => o.lines.filter(l => !l.void), sentL = o => live(o).filter(l => l.sent), newL = o => live(o).filter(l => lst(l) === 'new'), heldL = o => live(o).filter(l => lst(l) === 'held');
/* a discount is for the dishes that were on the bill when it was asked. What comes later has its full price */
const inD = (o, l) => !o.disc?.on || o.disc.on.includes(l.id), onSum = (o, on) => sum(sentL(o).filter(l => !on || on.includes(l.id)).map(amt));
const per = (o, l) => o.disc ? l && !inD(o, l) ? 1 : o.disc.sum ? 1 - Math.min(1, o.disc.sum / (onSum(o, o.disc.on) || 1)) : 1 - o.disc.pct / 100 : 1, gross = o => sum(sentL(o).map(amt)), off = o => o.disc ? o.disc.sum ? Math.min(o.disc.sum, gross(o)) : Math.round(onSum(o, o.disc.on) * o.disc.pct / 100) : 0, total = o => gross(o) - off(o), fresh = o => sum(newL(o).filter(l => !blocked(l)).map(amt));
const paidOf = o => sum(o.pays.map(p => p.amt)), dep = o => o.dep || 0, due = o => Math.max(0, total(o) - dep(o) - paidOf(o));
const vat = v => Math.round(v * D.VAT / (100 + D.VAT));
const order = x => { const o = { id: id(), kind: 'table', t: [], no: null, name: '', note: '', guests: 0, by: null, at: S.now, lines: [], bill: null, pays: [], disc: null, al: [], dep: 0, booking: null, ...x }; S.orders.push(o); return o; };
const O = i => S.orders.find(o => o.id === i) || S.paid.find(o => o.id === i), at = n => S.orders.find(o => o.t.includes(n) && !o.done);
const label = o => o.kind === 'table' ? (o.t.length > 1 ? `Tables ${o.t.slice(0, -1).join(', ')} and ${o.t[o.t.length - 1]}` : `Table ${o.t[0]}`) : o.kind === 'tab' ? `Tab ${o.tab}` : `Bag ${o.tno}`;
const changed = o => o.bill && o.bill.total !== total(o) - dep(o);

/* where a table stands. Only what somebody recorded: late, ready, the bill is out, or taken. Nothing here is a guess.
   When two are true, late comes before ready, ready before the bill. m is how long it has been like that */
function state(o) {
  if (!o) return null; const L = live(o), r = L.filter(l => lst(l) === 'ready'), mk = L.filter(l => lst(l) === 'making'), lt = mk.filter(l => !l.kept && isLate(l)), nw = newL(o), cook = l => item(l).made === 'kitchen', qs = a => sum(a.map(l => l.q));
  const rm = r.length ? S.now - Math.min(...r.map(l => l.ready)) : 0, x = { late: qs(lt), lm: lt.length ? Math.max(...lt.map(waited)) : 0, lfood: lt.some(cook), ready: qs(r), rm, rfood: r.some(cook), cold: rm > D.COLD, nw: qs(nw), nm: S.now - (o.touch ?? o.at), seated: !sentL(o).length, kept: mk.some(l => l.kept), wait: mk.length ? Math.max(...mk.map(waited)) : 0, since: S.now - o.at };
  if (lt.length) return { ...x, k: 'late', w: x.lfood ? 'Food late' : 'Bar late', m: x.lm };
  if (r.length) return { ...x, k: 'ready', w: x.rfood ? 'Food ready' : 'Bar ready', m: rm };
  if (o.bill && !changed(o)) return { ...x, k: 'bill', w: due(o) === 0 ? o.reopened ? 'Opened again' : 'Nothing to pay' : o.pays.length ? 'Part paid' : 'Bill out', m: S.now - o.bill.at };
  if (o.bill) return { ...x, k: 'bill', w: 'Bill changed', m: S.now - o.bill.at, ch: 1 };
  if (o.kind === 'take') { const bag = sentL(o).length && sentL(o).every(l => l.served); return { ...x, k: 'taken', bag, w: bag ? 'Bagged' : 'Being made', m: x.since }; }
  return { ...x, k: 'taken', w: x.kept ? 'Kept here' : 'Taken', m: x.since };
}
const book = (n, m = 75) => S.books.filter(b => !b.day && (b.t === n || b.t2 === n) && b.st === 'kept' && b.at - S.now < m).sort((a, b) => a.at - b.at)[0];
const toCome = o => sum(o.lines.filter(l => l.sent && !l.served && !l.void && !l.kept).map(l => l.q));
const cleanW = n => { const to = S.moved?.[n]; if (to) return { w: `Moved to ${to}`, moved: to }; const p = S.paid.find(z => z.t.includes(n) && !z.cancelled), q = p ? toCome(p) : 0; return { w: q ? `${q} to come` : 'Paid', p, still: q }; };
function table(n) {
  const o = at(n), seats = D.SEATS(n), j = S.joined[n]; if (j) return { n, seats, k: 'joined', w: `With ${j}`, j }; const cl = S.shutT[n] || S.shutA[areaOf(n).id];
  if (o) return { ...state(o), n, seats, o }; if (S.clean[n] != null) return { n, seats, k: 'clean', ...cleanW(n), m: S.now - S.clean[n] }; if (cl) return { n, seats, k: 'out', w: 'Not in use', why: cl.why };
  const b = book(n); if (b) return { n, seats, k: 'booked', w: 'Booked', b, m: b.at - S.now }; return { n, seats, k: 'free', w: 'Free' };
}
/* a guess at when a table comes free, for the host. It is a guess and says so */
const left = t => ({ clean: 3, bill: 8, free: 0, booked: 0 })[t.k] ?? (t.o ? Math.max(5, (t.o.guests > 4 ? 105 : 80) - (S.now - t.o.at) + (t.k === 'late' ? 15 : 0)) : 0);
/* a table kept for somebody in the next hour and three quarters is not offered to a walk-in */
const open2 = n => table(n).k === 'free' && !book(n, 105);
const pairs = g => { const L = []; TABLES.forEach(n => { const m = n + 1; if (m <= 60 && areaOf(m).id === areaOf(n).id && open2(n) && open2(m) && D.SEATS(n) + D.SEATS(m) >= g) L.push([n, m, D.SEATS(n) + D.SEATS(m)]); }); return L.sort((a, b) => a[2] - b[2]).slice(0, 3); };
/* free now, but somebody has booked it for later tonight */
const fitsTill = g => TABLES.map(n => table(n)).filter(t => t.k === 'free' && t.seats >= g && t.seats <= g + 4).map(t => ({ ...t, till: book(t.n, 105)?.at })).filter(t => t.till && t.till - S.now >= 45).sort((a, b) => b.till - a.till || a.seats - b.seats);
const fits = g => TABLES.map(n => table(n)).filter(t => open2(t.n) && t.seats >= g && t.seats <= g + 4).sort((a, b) => a.seats - b.seats || (a.n < 23) - (b.n < 23) || a.n - b.n);

/* the drawer. A cashier never sees this figure; the supervisor sees it after the count is accepted */
/* every shilling a till took or gave, in one list: bills, tips, old bills, deposits, pay-outs, the safe, refunds */
const flow = T => [...S.paid.concat(S.orders).flatMap(o => o.pays).filter(p => p.till === T.no).map(p => ({ how: p.how, net: p.net, v: p.amt + (p.tip || 0) })), ...T.moves.filter(m => m.k !== 'open').map(m => ({ how: m.how || 'cash', net: m.net, v: -m.amt })), ...S.backs.filter(b => b.till === T.no && b.sent).map(b => ({ how: b.how, net: b.net, v: -b.amt }))];
const held = (T, how, net) => sum(flow(T).filter(x => x.how === how && (!net || x.net === net)).map(x => x.v));
const drawer = T => T.float + T.base + held(T, 'cash');
/* the last four digits of a message or a slip pay for one thing only, whichever network was tapped and wherever they are typed */
const used = (how, ref) => { if (!ref) return null; for (const o of S.paid.concat(S.orders)) for (const p of o.pays) if (p.how === how && p.ref === ref) return { w: `bill ${o.no || label(o)}`, amt: p.amt + (p.tip || 0), at: p.at, net: p.net }; for (const T of S.tills) for (const m of T.moves) if (m.how === how && m.ref === ref) return { w: m.why, amt: Math.abs(m.amt), at: m.at, net: m.net }; return null; };
/* what a supervisor gave away tonight on her own word. Above this the manager answers */
const lim = (k, v) => +String(S.set?.[k] ?? v).replace(/\D/g, '') || v, GIVEN = ['discount', 'house', 'price', 'void'], own = who => sum(S.asks.filter(a => a.st === 'yes' && (a.own ? a.by === who && GIVEN.includes(a.kind) : a.ans === who && ['discount', 'house', 'price'].includes(a.kind))).map(a => a.amt || 0));
/* who may say yes to this: the supervisor up to her limits, the manager above them, and never the one who asks */
const whoAnswers = (by, kind, v = 0) => { const s = D.PEOPLE.find(p => p.role === 'supervisor' && p.in && !p.off); if (kind === 'under' || !s || s.id === by || tillOf(s.id)) return 'esther'; if (kind === 'void' && v > lim('vo', 100000)) return 'esther'; return ['discount', 'house', 'price'].includes(kind) && own(s.id) + v > lim('dis', 50000) ? 'esther' : s.id; };
const tillOf = who => S.tills.find(t => t.who === who && !t.shut);

const soldBy = p => sum(S.paid.concat(S.orders).flatMap(o => o.lines.filter(l => l.sent && l.by === p).map(l => amt(l) * per(o, l)))), load = p => sum(S.orders.filter(o => o.by === p).map(o => o.guests));
/* new guests go to whoever in that part of the house has the fewest */
const whoTakes = n => { const a = areaOf(n).id, L = D.PEOPLE.filter(p => ['waiter', 'bartender'].includes(p.role) && p.in && !p.off && p.area === a); return (L.sort((x, y) => load(x.id) - load(y.id))[0] || { id: 'samuel' }).id; };
const log = (who, w, x = {}) => S.log.push({ at: S.now, who, w, ...x });
const close = (o, by) => { o.done = S.now; o.closedBy = by; o.no ||= S.no++; S.orders.splice(S.orders.indexOf(o), 1); S.paid.unshift(o); o.t.forEach(n => { S.clean[n] = S.now; if (S.moved) delete S.moved[n]; }); Object.keys(S.joined).forEach(k => { if (o.t.includes(S.joined[k])) { S.clean[k] = S.now; delete S.joined[k]; } }); const b = S.books.find(x => x.id === o.booking); if (b) b.st = 'done'; };
const nameOf = i => P(i)?.n || i;
const E = {
  /* one of several: six beers become five and one */
  one(o, lid, q) { const l = o.lines.find(z => z.id === lid); if (!q || q >= l.q) return l; const c = { ...l, id: id(), q, ch: [...l.ch], ex: [...l.ex], al: [...l.al], lo: [...(l.lo || [])] }; l.q -= q; o.lines.splice(o.lines.indexOf(l) + 1, 0, c); if (o.disc?.on?.includes(l.id)) o.disc.on.push(c.id); S.asks.forEach(a => { if (a.on?.includes(l.id)) a.on.push(c.id); }); return c; },
  moveLine(o, lid, n, by, qty) { const l = E.one(o, lid, qty), q = at(n) || E.seat(n, 1, { by, who: by }); o.lines.splice(o.lines.indexOf(l), 1); delete l.from; q.lines.push(l); return q; },
  send(o, who, only) { const L = only || newL(o); S.rnd = (S.rnd || 0) + 1; L.forEach(l => { l.sent = S.now; l.held = false; l.by = who; l.rnd = S.rnd; l.kept = S.net === 'alone'; }); o.touch = null; stamp(o); log(who, `sent ${sum(L.map(l => l.q))} to ${label(o)}`, { o: o.id }); const by = {}; L.forEach(l => { const k = D.SPOT[item(l).made]; by[k] = (by[k] || 0) + l.q; }); return Object.entries(by).map(([k, v]) => `${k} ${v}`).join(', '); },
  collect(o, who) { const L = live(o).filter(l => lst(l) === 'ready'); L.forEach(l => { l.served = S.now; }); log(who, `brought ${sum(L.map(l => l.q))} to ${label(o)}`); return L; },
  print(o, who) { o.no ||= S.no++; o.bill = { v: (o.bill?.v || 0) + 1, total: total(o) - dep(o), at: S.now, by: who }; log(who, `printed the bill for ${label(o)}`); },
  pay(o, p, who) { const T = tillOf(who); if (o.done) return true; p.amt = Math.min(p.amt, due(o)); let rest = p.amt; const sh = (o.split || []).filter(q => !q.paid).sort((a, b) => (b.i === p.part) - (a.i === p.part) || a.i - b.i); for (const q of sh) { if (!rest) break; if (rest >= q.amt) { rest -= q.amt; q.paid = true; Object.entries(q.items || {}).forEach(([l, n]) => { const z = o.lines.find(y => y.id === +l); if (z) z.pq = (z.pq || 0) + n; }); } else { q.amt -= rest; rest = 0; } } o.pays.push({ id: id(), at: S.now, by: who, till: T?.no ?? null, how: 'cash', tip: 0, ...p }); log(who, `took ${p.amt} for ${label(o)}`); if (due(o) === 0) { close(o, who); return true; } return false; },
  tell(to, t, s, x = {}) { S.tells.push({ id: id(), to, t, s, at: S.now, ...x }); },
  ask(x) { const old = S.asks.find(z => z.st === 'wait' && z.kind === x.kind && z.o === x.o && z.l === x.l && z.by === x.by); if (old) return old; const sup = D.PEOPLE.find(p => p.role === 'supervisor' && p.in && !p.off); const a = { id: id(), at: S.now, st: 'wait', ...x }; if (a.kind === 'discount' && a.pct) { /* ten per cent of what was on the bill when it was asked: one sum, whoever looks and whenever */ a.on = sentL(O(a.o)).map(l => l.id); a.first = gross(O(a.o)); Object.defineProperty(a, 'amt', { get: () => a.st === 'wait' ? Math.round(onSum(O(a.o), a.on) * a.pct / 100) : a.fix, set: v => { a.fix = v; }, enumerable: true }); }
    a.to ||= whoAnswers(x.by, a.kind, a.amt || 0); void sup; S.asks.push(a); log(x.by, `asked: ${x.kind}`); return a; },
  answer(a, yes, who, why) { if (a.st !== 'wait') return; const now_ = a.amt; if (a.kind === 'discount' && a.pct) a.fix = now_; a.st = yes ? 'yes' : 'no'; a.ans = who; a.ansAt = S.now; a.ansWhy = why || ''; if (yes) E.do(a, who); else if (a.kind === 'keep') { const b = S.books.find(x => x.id === a.b); b.owe = b.dep; } log(who, `${yes ? 'approved' : 'declined'} ${a.kind}`); },
  do(a, who) { const o = O(a.o); if (a.kind === 'void') { const l = E.one(o, a.l, a.q); l.void = { why: a.why, made: a.made, by: a.by, ok: who, at: S.now }; if (o.bill) o.bill.stale = 1; }
    if (a.kind === 'discount') o.disc = { pct: a.pct, sum: a.sum, why: a.why, by: a.by, ok: who, on: a.on || sentL(o).map(l => l.id) }; if (a.kind === 'take') { o.by = a.by; } if (a.kind === 'house') { const l = E.one(o, a.l, a.q); l.house = { why: a.why, who: a.whom, by: who }; }
    if (a.kind === 'price') { const l = o.lines.find(x => x.id === a.l); l.price = a.val; } if (a.kind === 'open') { const l = { ...line('Kachumbari'), open: a.name, price: a.val }; o.lines.push(l); }
    if (a.kind === 'refund') { (a.L || []).forEach(([l, q]) => { const z = o.lines.find(y => y.id === l); z.back = (z.back || 0) + q; }); S.backs.push({ id: id(), o: a.o, p: a.p, no: o.no, amt: a.amt, how: a.how, net: a.net, at: S.now, by: a.by, ok: who, why: a.why, till: tillOf(a.by)?.no ?? null, sent: a.how === 'cash' }); } if (a.kind === 'unseen') { const p = o.pays.find(x => x.id === a.p) || a.pay; if (a.pay && !o.pays.includes(a.pay)) E.pay(o, { ...a.pay, seen: false, ok: who }, a.by); else if (p) p.ok = who; }
    if (a.kind === 'method') { const p = o.pays.find(x => x.id === a.p); p.was = p.how; p.how = a.val; p.net = a.net; p.ref = null; } if (a.kind === 'later') { E.pay(o, { how: 'later', amt: a.amt, name: a.name, phone: a.phone }, a.by); S.owes.push({ id: `w${id()}`, name: a.name, phone: a.phone, amt: a.amt, at: 'Tonight', no: o.no, by: nameOf(who), when: a.when }); } if (a.kind === 'moveline') { E.moveLine(o, a.l, a.n, a.by, a.q); } if (a.kind === 'join') E.join(o, a.n); if (a.kind === 'same4') E.pay(o, { ...a.pay, seen: true, ok: who }, a.by); if (a.kind === 'walk') { o.walk = { why: a.why, by: a.by, ok: who }; close(o, who); } if (a.kind === 'cancel') { o.cancelled = 1; S.orders.splice(S.orders.indexOf(o), 1); } if (a.kind === 'reopen') E.reopen(o, a, who);
    if (a.kind === 'under') o.letgo = { ok: who, by: a.by, why: a.why, amt: a.amt };
    if (a.kind === 'keep') { const b = S.books.find(x => x.id === a.b); b.kept = b.dep; } },
  /* the money already taken stays on the bill: opening it again never makes a payment disappear */
  reopen(o, a, who) { S.paid.splice(S.paid.indexOf(o), 1); o.done = null; o.reopened = { why: a.why, by: a.by, ok: who, at: S.now }; o.t = o.t.filter(n => !at(n)); o.t.forEach(n => { delete S.clean[n]; }); if (!o.t.length && o.kind === 'table') { o.kind = 'tab'; o.tab = S.tab++; o.note = `Bill ${o.no}, opened again`; } S.orders.push(o);
    if (a.toO) { const q = O(a.toO), sum0 = paidOf(o); q.pays.push(...o.pays); o.pays = []; o.bill = null; log(who, `moved ${sum0} from ${label(o)} to ${label(q)}`); if (due(q) === 0) close(q, a.by); } },
  seat(n, g, x = {}) { delete S.clean[n]; const o = order({ t: [n], guests: g, by: x.by || whoTakes(n), name: x.name || '', booking: x.booking || null, dep: x.dep || 0, seatedBy: x.who }); log(x.who, `seated ${g} at table ${n}`); return o; },
  move(o, n) { const f = o.t.slice(); Object.keys(S.joined).forEach(z => { if (f.includes(+z)) delete S.joined[z]; }); o.base = n; o.parts = {}; o.lines.forEach(l => { delete l.from; }); o.t = [n]; const bk = S.books.find(x => x.id === o.booking); if (bk) { bk.t = n; bk.t2 = null; } f.forEach(k => { if (k !== n) { S.clean[k] = S.now; (S.moved ||= {})[k] = n; } }); },
  join(o, n) { const q = at(n); o.base ??= o.t[0]; o.parts ||= {}; o.parts[n] = q ? { by: q.by, guests: q.guests, name: q.name, dep: q.dep, booking: q.booking, at: q.at, al: q.al } : { by: o.by, guests: 0, at: S.now }; if (q && q !== o) { q.lines.forEach(l => { l.from = n; o.lines.push(l); }); o.guests += q.guests; o.dep += q.dep || 0; o.al = [...new Set([...o.al, ...q.al])]; o.pays.push(...q.pays); S.orders.splice(S.orders.indexOf(q), 1); } delete S.clean[n]; o.t = [...o.t, n].sort((a, b) => a - b); S.joined[n] = o.base; },
  unjoin(o, n) { const L = o.lines.filter(l => l.from === n), w = o.parts[n]; o.lines = o.lines.filter(l => l.from !== n); o.t = o.t.filter(k => k !== n); delete S.joined[n]; delete o.parts[n]; if (!L.length && !w.guests) return null; const q = order({ t: [n], by: w.by, guests: w.guests, name: w.name || '', dep: w.dep || 0, booking: w.booking || null, at: w.at, al: w.al || [] }); q.lines = L; L.forEach(l => { delete l.from; }); o.guests = Math.max(1, o.guests - q.guests); o.dep -= q.dep; return q; },
  /* one minute goes by in the venue */
  minute() { S.now++; const slow = 1.25; S.orders.slice().forEach(o => o.lines.forEach(l => { if (lst(l) === 'making') { const m = item(l), t = Math.round(m.m * (m.made === 'kitchen' ? slow : 1)); if (waited(l) >= t && !l.stuck) l.ready = S.now; if (l.stuck && waited(l) >= l.stuck) l.ready = S.now; } else if (lst(l) === 'ready' && !S.awake.includes(o.by) && S.now - l.ready >= 2) l.served = S.now; }));
    S.offers.forEach(q => { if (!q.done && S.now - q.at >= 2 && !S.awake.includes(q.to)) { q.done = 1; const o = O(q.o); if (o) o.by = q.ask || q.to; if (o && q.ask) E.tell(q.ask, `${label(o)} is yours`, `${P(q.to).n} gave it to you`, { o: o.id }); } }); S.asks.forEach(a => { if (a.st === 'wait' && S.now - a.at >= 3) a.up = true; }); if (S.slowMsg && S.now >= S.slowMsg) S.slowMsg = null; },
};

let PEOPLE0; /* the people as they were when the evening was written */
function seed() {
  PEOPLE0 ||= JSON.stringify(D.PEOPLE); JSON.parse(PEOPLE0).forEach((q, i) => { const p = D.PEOPLE[i]; Object.keys(p).forEach(z => { if (!(z in q)) delete p[z]; }); Object.assign(p, q); });
  S = { now: D.T0 - 200, seq: 0, no: 10412, tab: 207, tno: 115, orders: [], paid: [], clean: {}, joined: {}, shutT: {}, shutA: {}, books: [], wait: [], asks: [], tills: [], backs: [], tells: [], log: [], jobs: [], gone: 0, out: {}, cover: { bar: 'joel', rest: 'samuel', garden: 'aisha' }, net: 'ok', train: false, awake: [], slowMsg: null, offers: [], owes: [{ id: 'w1', name: 'Mr Kasule', phone: '+256 700 000 212', amt: 146000, at: 'Sat 19 Dec', no: 9871, by: 'Esther' }, { id: 'w2', name: 'Peace N.', phone: '+256 700 000 218', amt: 64000, at: 'Tue 22 Dec', no: 10033, by: 'Esther' }], leave: [], reports: [] };
  const T = D.T0, r = rng(26), t = m => T - m, F = D.M.filter(x => x.made === 'kitchen' && x.g !== 'Desserts' && x.n !== 'Lamb chops'), B = D.M.filter(x => x.made === 'bar' && x.pop), L = (n, q, x) => line(n, { q, ...x }), done = (n, q, s, x = {}) => { const m = D.by[n].m; return L(n, q, { sent: t(s), ready: t(Math.max(1, s - m)), served: t(Math.max(0, s - m - 2)), ...x }); };
  S.now = T;
  const offerize = o => { o.lines.forEach(l => { const of_ = !item(l).sv && !l.open && l.price == null && l.sent != null && D.OFFERS.find(z => z.m === item(l).n && l.sent >= z.from && l.sent < z.to); if (of_) { l.price = of_.p + sum(l.ex.map(e => (item(l).ex || []).find(x => x[0] === e)?.[1] || 0)); l.offer = 1; } }); return o; }; S.offerize = offerize;
  const tb = (n, by, g, m, lines, x = {}) => order({ t: [n], by, guests: g, at: t(m), lines, ...x });
  /* Samuel's tables, written by hand because they are the story */
  tb(24, 'samuel', 4, 74, [done('Nile Special', 3, 70), done('Soda', 1, 70, { ch: ['Coke'] }), done('Beef samosas', 2, 68), L('Whole tilapia', 1, { sent: t(31), ch: ['Matooke'], stuck: 44 }), L('Goat ribs platter', 1, { sent: t(31), ch: ['Chips'], stuck: 44 }), L('Chicken wings', 1, { sent: t(31), ch: ['Hot'], ready: null, stuck: 40 })]);
  tb(26, 'samuel', 2, 38, [done('House white', 2, 35, { sv: 0 }), L('Nyama choma platter', 1, { sent: t(24), ready: t(3), ch: ['Chips'] }), L('Caesar salad', 1, { sent: t(24), ready: t(3) })]);
  tb(27, 'samuel', 2, 52, [done('Mojito', 2, 49), done('Garlic prawns', 1, 47), done('Chicken paella', 1, 44), done('Patatas bravas', 1, 47)]);
  const o29 = tb(29, 'samuel', 6, 21, [done('Water', 3, 18, { ch: ['Still'] }), L('Club Pilsener', 2, {}), L('Passion caipirinha', 1, { price: 19000, offer: 1 }), L('Croquettes', 2, {})]); o29.touch = t(4);
  tb(30, 'samuel', 4, 3, [], { name: 'Nakato', seatedBy: 'fatuma' });
  const o31 = tb(31, 'samuel', 4, 96, [done('Bell Lager', 6, 90), done('House burger', 2, 80, { ch: ['Medium', 'Chips'] }), done('Chicken wings', 1, 80, { ch: ['Mild'] }), done('Vegetable paella', 1, 80), done('Churros', 2, 30)]); o31.no = S.no++; offerize(o31); o31.bill = { v: 1, total: total(o31), at: t(6), by: 'samuel' };
  tb(32, 'samuel', 5, 44, [done('Nile Special', 3, 41), done('Guinness', 2, 41), done('Chips masala', 2, 38), done('Nile Special', 3, 17), done('Guinness', 2, 17)]);
  /* everybody else's */
  const fill = (n, by, m, kind) => { const g = Math.max(1, Math.min(D.SEATS(n), 1 + Math.floor(r() * D.SEATS(n) + .6))), ls = [], food = r() < (n < 23 ? .45 : .85); const used = new Set(), pick = L2 => { let i = Math.floor(r() * L2.length); while (used.has(L2[i].n)) i = (i + 1) % L2.length; used.add(L2[i].n); return L2[i]; }; const nd = 1 + Math.floor(r() * 3); for (let k = 0; k < nd; k++) ls.push(done(pick(B).n, 1 + Math.floor(r() * Math.min(g, 3)), m - 3)); if (food) for (let k = 0; k < Math.max(1, Math.round(g * .7)); k++) { const f = pick(F); ls.push(done(f.n, 1, m - 6, { ch: (f.ch || []).map(c => c[1][Math.floor(r() * c[1].length)]) })); } if (m > 45 && r() < .6) ls.push(done(pick(B).n, Math.max(1, Math.min(g - 1, 4)), Math.round(m / 3)));
    ls.forEach(l => { if (item(l).ch && !l.ch.length) l.ch = item(l).ch.map(c => c[1][Math.floor(r() * c[1].length)]); if (item(l).sv) l.sv = 0; });
    if (kind === 'making') { const l = ls[ls.length - 1]; const s = Math.min(m - 2, 4 + Math.floor(r() * 12)); Object.assign(l, { sent: t(s), ready: null, served: null }); } if (kind === 'late') ls.filter(l => item(l).made === 'kitchen').concat(ls).slice(0, 1).forEach(l => Object.assign(l, { sent: t(29), ready: null, served: null, stuck: 40, m: D.by['Pork ribs'].id, ch: ['Chips'], sv: null })); if (kind === 'ready') { const l = ls[ls.length - 1]; Object.assign(l, { sent: t(12), ready: t(1), served: null }); }
    const o = offerize(tb(n, by, g, m, ls)); if (kind === 'bill') { o.no = S.no++; o.bill = { v: 1, total: total(o), at: t(2 + Math.floor(r() * 9)), by }; } return o; };
  [[34, 63, 'eating'], [35, 28, 'making'], [37, 82, 'bill'], [38, 19, 'making'], [40, 47, 'late'], [42, 55, 'eating']].forEach(([n, m, k]) => fill(n, 'patience', m, k));
  [[44, 71, 'eating'], [45, 92, 'bill'], [47, 58, 'eating'], [49, 33, 'making'], [51, 25, 'ready'], [52, 66, 'eating'], [55, 40, 'eating'], [57, 104, 'eating']].forEach(([n, m, k]) => fill(n, 'aisha', m, k));
  [[2, 34, 'eating'], [3, 18, 'making'], [5, 51, 'eating'], [8, 77, 'bill'], [9, 12, 'making'], [11, 45, 'eating'], [14, 39, 'eating'], [16, 29, 'eating'], [17, 61, 'eating'], [19, 8, 'making'], [21, 22, 'eating']].forEach(([n, m, k], i) => fill(n, i % 3 === 2 ? 'stella' : i % 4 === 1 ? 'brian' : 'joel', m, k));
  const o14 = at(14); o14.lines.push(L('Chicken wings', 1, { sent: t(16), ch: ['Hot'], ready: t(2) })); 
  S.clean[33] = t(4); S.clean[46] = t(2);
  [[1, 'joel', 'Red cap, by the speakers', 41, 'eating'], [2, 'joel', 'Two women, high stools', 26, 'making'], [3, 'stella', 'Tall man, white shirt', 63, 'bill'], [4, 'joel', 'Grey jacket, by the door', 15, 'eating'], [6, 'stella', 'Birthday group', 88, 'eating']].forEach(([n, by, note, m, k]) => { const o = fill(1, by, m, k === 'bill' ? 'eating' : k); o.t = []; o.kind = 'tab'; o.tab = 200 + n; o.note = note; if (k === 'bill') { o.no = S.no++; o.bill = { v: 1, total: total(o), at: t(7), by }; } });
  const tk = (no, name, m, lines, x) => order({ kind: 'take', tno: no, name, by: 'mercy', guests: 0, at: t(m), lines, ...x });
  tk(112, 'Brian K.', 26, [L('House burger', 2, { sent: t(26), ready: t(5), served: t(4), ch: ['Medium', 'Chips'] }), L('Chips', 1, { sent: t(26), ready: t(5), served: t(4) })], { want: t(2), phone: '+256 700 000 231' });
  tk(113, 'Rider Denis A.', 14, [L('Chicken wings', 2, { sent: t(14), ch: ['Hot'] }), L('Matooke', 1, { sent: t(14) })], { app: 'Glovo', want: T + 8, ref: 'GL-4471' });
  tk(114, 'Sharon', 5, [L('Vegetable paella', 1, { sent: t(5) }), L('Fruit plate', 1, { sent: t(5) })], { want: T + 25, phone: '+256 700 000 244' });
  /* bookings and the people at the door */
  const bk = (name, g, m, tt, x = {}) => S.books.push({ id: id(), name, g, at: m, t: tt, st: 'kept', phone: `+256 700 000 ${String(300 + S.books.length * 7)}`, note: '', dep: 0, by: 'fatuma', ...x });
  bk('Opio', 2, 1140, 27, { st: 'seated' }); bk('Birungi', 6, 1185, 58, { note: 'By the garden, if we can' }); bk('Nakato', 4, 1200, 30, { st: 'seated', note: 'Anniversary' }); bk('Okot', 4, 1230, 25); bk('Kato', 2, 1245, 41); bk('Achieng', 8, 1260, 53, { dep: 200000, dh: 'momo', dn: 'MTN', min: 1000000, note: 'Birthday, brings a cake' }); bk('Mugisha', 5, 1260, 48); bk('Namara', 3, 1290, 36, { note: 'One guest uses a wheelchair' }); bk('Ainomugisha', 10, 1290, 59, { dep: 300000, dh: 'momo', dn: 'Airtel' }); bk('Lule', 2, 1320, 28); [['Tumusiime', 4, 1140, 25], ['Nansubuga', 6, 1170, 48], ['Were', 2, 1200, 41], ['Akello', 12, 1260, 59]].forEach(([n, g, m, t2]) => bk(n, g, m, t2, { day: 1 })); bk('Mbabazi', 5, 1200, 48, { day: 3, note: 'Staff party of a bank' });
  at(30).booking = S.books[2].id; at(27).booking = S.books[0].id; at(27).name = 'Opio';
  [['Ssali', 3, 4, 10, 244], ['Amongi', 5, 3, 10, 251], ['Tendo', 2, 1, 10, 258]].forEach(([name, g, m, q, ph]) => S.wait.push({ id: id(), name, g, at: t(m), q, phone: `+256 700 000 ${ph}`, st: 'wait' }));
  /* earlier bills, so that Receipts and the tills have something in them */
  const busy = []; for (let i = 0; i < 44; i++) { const m = 402 - i * 9 - Math.floor(r() * 6), n0 = 1 + Math.floor(r() * 60), A0 = areaOf(n0), n = Array.from({ length: 60 }, (_, j) => A0.from + (n0 - A0.from + j) % (A0.to - A0.from + 1)).find(z => !(at(z) && at(z).at < t(m) + 3) && !busy.some(q => q[0] === z && t(m + 48) < q[2] + 2 && t(m) > q[1])) || n0; busy.push([n, t(m + 48), t(m)]); const by = n < 23 ? ['joel', 'stella'][i % 2] : n < 43 ? ['samuel', 'patience'][i % 2] : 'aisha'; if (m < 8) break; const o = fill(n, m > 190 && by !== 'stella' && by !== 'joel' ? ['aisha', 'grace', 'grace'][i % 3] : m > 190 && by === 'stella' ? 'brian' : by, m + 48, 'eating'); o.lines.forEach(l => { if (l.sent && l.sent > t(m + 8)) Object.assign(l, { sent: t(m + 26), ready: t(m + 14), served: t(m + 12) }); if (l.offer) { l.price = null; l.offer = 0; } }); offerize(o); const a = total(o), how = ['momo', 'cash', 'card', 'momo', 'cash'][Math.floor(r() * 5)], till = m > 190 ? 1 : [1, 3, 2][i % 3], who = { 1: 'mercy', 2: 'stella', 3: 'ivan' }[till]; o.no = 10368 + i; o.bill = { v: 1, total: a, at: t(m + 5), by: o.by }; const given = Math.ceil(a / 50000) * 50000; o.pays = [{ id: id(), at: t(m), by: who, till, how, amt: a, tip: how !== 'cash' && r() < .5 ? Math.round(a * .06 / 500) * 500 : 0, net: how === 'momo' ? (r() < .7 ? 'MTN' : 'Airtel') : null, ref: how === 'momo' ? String(1000 + Math.floor(r() * 8999)) : null, seen: how === 'momo' ? true : null, given: how === 'cash' ? given : null }]; o.done = t(m); o.closedBy = who; S.orders.splice(S.orders.indexOf(o), 1); S.paid.unshift(o); }
  /* the two tables that have just been paid have their bill like any other */
  [[33, 4, 'patience'], [46, 2, 'aisha']].forEach(([n, m, by], i) => { const o = S.paid[1 - i], w = i ? 'ivan' : 'mercy'; Object.assign(o, { t: [n], by, done: t(m), closedBy: w }); o.lines.forEach(l => { l.by = by; }); o.bill.at = t(m + 6); o.pays.forEach(p => { p.at = t(m); p.by = w; p.till = i ? 3 : 1; }); });
  const um = S.paid.filter(o => o.pays[0].how === 'momo' && o.pays[0].till === 1)[0]; um.pays[0].seen = false; um.pays[0].ok = 'ruth';
  S.tills = [{ no: 1, who: 'mercy', open: 780, float: KEEP, base: 0, moves: [{ k: 'safe', amt: 600000, at: 1105, why: '', by: 'mercy', w: 'ruth' }, { k: 'out', amt: 25000, at: 1068, why: 'Ice from the shop', by: 'mercy', w: 'ruth' }] }, { no: 2, who: 'stella', open: 1020, float: KEEP, base: 0, bar: 1, moves: [] }, { no: 3, who: 'ivan', open: 1020, float: KEEP, base: 0, moves: [] }];
  /* what waits for an answer */
  const w14 = o14.lines[o14.lines.length - 1]; E.ask({ kind: 'void', by: 'joel', o: o14.id, l: w14.id, why: 'Guest changed their mind', made: true, amt: amt(w14), at: t(2) }); const o47 = at(47); E.ask({ kind: 'discount', by: 'aisha', o: o47.id, pct: 10, why: 'Regular guest', amt: Math.round(gross(o47) * .1), at: t(4) }); const rf = S.paid.find(o => o.pays[0].how === 'cash' && o.pays[0].till === 3), rl = live(rf)[0]; E.ask({ kind: 'refund', by: 'ivan', o: rf.id, amt: amt(rl), what: `${rl.q} ${lname(rl)}`, L: [[rl.id, rl.q]], p: rf.pays[0].id, how: 'cash', why: 'Charged twice', at: t(7) }); S.asks.forEach(a => { a.up = S.now - a.at >= 3; }); S.orders.concat(S.paid).forEach(stamp); S.orders.concat(S.paid).forEach(o => o.lines.forEach(l => { if (l.sent) l.by ||= o.by; }));
  S.offers = [{ id: id(), from: 'aisha', to: 'samuel', o: at(57).id, at: t(1), why: 'Finishing at 21:30' }]; S.log = [];
  return S;
}
root.ENG = { toCome, onSum, inD, sideOut, usual, lateAt, stamp, blocked, get S() { return S; }, set S(v) { S = v; }, seed, E, P, O, at, item, line, one, amt, lname, lsub, lst, waited, isLate, live, sentL, newL, heldL, gross, off, total, fresh, paidOf, dep, due, vat, order, label, changed, state, table, left, fits, book, drawer, tillOf, areaOf, TABLES, LIMIT, KEEP, soldBy, load, whoTakes, pairs, open2, fitsTill, flow, held, used, own, lim, whoAnswers, per, sum, log, close, id };
if (typeof module !== 'undefined') module.exports = root.ENG;
})(typeof window !== 'undefined' ? window : globalThis);
