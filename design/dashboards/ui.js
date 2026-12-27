const { sum, ITEMS, CATS, HOURS, DAYS, TODAY, agg, dayAgg, span, day, clock, MADE, SOLD, PAY, NOW, SHAPE, ex } = SIM, { G, C, SOON } = DATA;
const S = { screen: 'home', size: 'fit', range: 'today', vs: 'usual', split: 'made', sec: 'bar', it: 'most', ht: 'now', gt: 'now', ge: 0, sales: 28, sd: null, cell: null, st: 'day', menu: 'food', gr: 'week', gm: 'total', on: [0, 1, 2], cm: 'coll', cs: 12, ct: 'now', twin: {}, done: {}, paid: {}, called: {}, stack: [], more: {}, q: '' };
let M = 'lap'; // phone, mid (a side panel or a tablet) or lap (a laptop). Each has its own order, sizes and charts
const by = (phone, mid, lap) => M === 'phone' ? phone : M === 'mid' ? mid : lap;
const $ = (q, r = document) => r.querySelector(q), ic = (n, s = '') => `<svg class="ic ${s}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`, go = () => ic('right', 's');
const act = (a, ...args) => `data-act="${a}"${args.length ? ` data-arg='${esc(JSON.stringify(args)).replace(/'/g, '&#39;')}'` : ''}`;
const tri = d => `<svg class="tri" viewBox="0 0 10 10" aria-hidden="true"><path d="${d > 0 ? 'M5 1 9.6 9H.4z' : 'M5 9 .4 1h9.2z'}"/></svg>`;
// a change: arrow, sign and words carry it; colour only says whether it is good
function chg(a, b, { up = true, kind = 'pct', amt = false, chip = false, unit = '' } = {}) {
  if (!b && kind === 'pct') return '<span class="eq">No comparison yet</span>'; const d = a - b, x = kind === 'pts' ? Math.round(d * 1000) / 10 : kind === 'abs' ? Math.round(d) : Math.round(d / b * 1000) / 10, dir = Math.sign(x), t = kind === 'pts' ? fmt.pts(x) : kind === 'abs' ? (x ? `${x > 0 ? '+' : MINUS}${fmt.n(abs(x))}${unit}` : 'The same') : fmt.pct(x);
  return `<span class="${chip ? 'cc ' : ''}${dir > 0 ? 'up' : dir < 0 ? 'dn' : 'eq'}${dir && up !== null ? ((dir > 0) === up ? ' good' : ' bad') : ''}">${dir ? tri(dir) : ''}${t}${amt && dir ? ` · ${d > 0 ? '+' : ''}${fmt.ugc(d)}` : ''}</span>`;
}
const seg = (name, val, opts, label, cls = '') => `<div class="seg ${cls}" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button ${act('set', name, v)} aria-pressed="${v === val}">${t}</button>`).join('')}</div>`;
const sel = (name, val, opts, label) => `<label class="sel"><span class="sr">${label}</span><select data-chg="${name}">${opts.map(([v, t]) => `<option value="${v}"${v === val ? ' selected' : ''}>${t}</option>`).join('')}</select>${ic('down', 's')}</label>`;
const money = (v, cls = 'mid') => `<p class="${cls}"><small>UGX</small>${v}</p>`;
const row = (ti, va, de, a, cls = '') => a ? `<button class="row ${cls}" ${a}><span class="ti">${ti}</span><span class="va">${va}</span>${go()}<span class="de">${de}</span></button>` : `<div class="row flat ${cls}"><span class="ti">${ti}</span><span class="va">${va}</span><span class="de">${de}</span></div>`;
// a bar lying down. w and b are shares of the longest one: the bright tip is more than usual, the hatched end is short of it
const bar = (w, b, cls = '', col = '') => { const W = Math.max(.8, Math.min(100, w)), B = b == null ? null : Math.min(100, b), f = x => x.toFixed(1), part = B != null && B > 0 && abs(W - B) >= B * .05, i = (x, k = '') => `<i style="${k}${x}${col ? `;background:${col}` : ''}"></i>`; if (!part) return `<span class="bar ${cls}">${i(`width:${f(W)}%`)}</span>`; // under 5% of a difference is "about the same", and drawn as nothing
  return W > B ? `<span class="bar c ${cls}">${i(`width:calc(min(${f(B)}%, ${f(W)}% - 10px) - 1px)`)}<b style="left:calc(min(${f(B)}%, ${f(W)}% - 10px) + 1px);width:max(9px, ${f(W - B)}% - 1px)"></b></span>` : `<span class="bar c ${cls}">${i(`width:calc(min(${f(W)}%, ${f(B)}% - 10px) - 1px)`)}<u style="left:calc(min(${f(W)}%, ${f(B)}% - 10px) + 1px);width:max(9px, ${f(B - W)}% - 1px)"></u></span>`; };
const mrow = (n, v, w, { base, share, c = '', a, grey, col, stack } = {}) => `<${a ? 'button' : 'div'} class="mrow${stack ? ' mst' : ''}${share ? '' : c ? ' no' : ' bare'}" ${a || ''}><span class="n1">${n}</span>${bar(w, base, grey ? 'g' : '', col)}<span class="v1">${v}</span>${share ? `<span class="s1">${share}</span>` : ''}${c ? `<span class="c1">${c}</span>` : ''}${a ? go() : ''}</${a ? 'button' : 'div'}>`;
const pill = (t, tone = '') => `<span class="pill ${tone === 'neutral' ? '' : tone}">${t}</span>`;
const keys = a => `<div class="keys">${a.map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join('')}</div>`;
const twinBtn = id => `<button class="tw" ${act('twin', id)} aria-pressed="${!!S.twin[id]}" aria-label="${S.twin[id] ? 'View as chart' : 'View as table'}" title="${S.twin[id] ? 'View as chart' : 'View as table'}">${ic(S.twin[id] ? 'chart' : 'table', 's')}</button>`;
const plot = (id, spec) => S.twin[id] ? table(id, spec) : chart(id, spec);
const kv = rows => `<dl class="kv">${rows.map(([k, v, t]) => `<dt class="${t ? 'tt' : ''}">${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
// a card and how many columns it takes: on a phone (of 2), in a side panel (of 6) and on a laptop (of 12)
const card = ([p, m, l], inner, { cls = '', id = '' } = {}) => `<section class="card ${cls}" style="grid-column:span ${by(p, m, l)}"${id ? ` id="${id}"` : ''}>${inner}</section>`;
const FULL = [2, 6, 12];
const head = (h, small, right = '') => `<div class="ch"><h2>${h}${small ? `<small>${small}</small>` : ''}</h2>${right}</div>`;
const tile = ([p, m, l], label, value, line, a, pic = '', cap = '') => `<button class="card tile" style="grid-column:span ${by(p, m, l)}" ${a}><span class="lab">${label}${go()}</span>${value}<span class="chline">${line}</span>${pic}${cap ? `<span class="cap">${cap}</span>` : ''}</button>`;
const per = (n, one, many) => `${fmt.n(n)}${NB}${n === 1 ? one : many || one + 's'}`;
const hh = h => clock(HOURS[h] * 60), LONGDAY = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const best = a => a.reduce((b, v, i) => (v != null && (b < 0 || v > a[b]) ? i : b), -1);
const page = (when, title, ctl, body) => `<div class="ph"><div class="t"><p class="when">${when}</p><h1>${title}</h1></div>${ctl ? `<div class="ctl">${ctl}</div>` : ''}</div>${body}`;
const live = t => `<i></i><span>${t}</span>`;
const billRow = b => row(`Bill ${b.no}`, fmt.ugx(b.incl), `${b.where.replace(/, .*/, '')} · ${DAYS[b.day].label}${b.min >= 1440 ? ' night' : ''}, ${clock(b.min)} · ${b.open ? 'Still open' : PAY[b.pay]}`, act('open', 'bill', b.no));
// one figure as countable blocks: each block is worth the same, so length can be read and counted
const units = (v, each, cls = '') => { const n = Math.floor(v / each), r = v / each - n; return `<span class="units ${cls}">${'<i></i>'.repeat(n)}${r > .12 ? `<i style="width:${(6 * r).toFixed(1)}px"></i>` : ''}</span>`; };
const MK = k => 'mk-' + k, TONE = m => m === 'kitchen' ? 'food' : ''; // blue is drinks, gold is food
// the second half of a headline: the first thing that is wrong, and a way into it
const bad1 = (L, open) => { const a = L.find(x => !S.done[x.id] || waiting(S.done[x.id])), w = a && S.done[a.id]; return a ? ` <button${w ? '' : ' class="bad"'} ${open(a)}>${w ? a.w : a.h || a.t}.${go()}</button>` : ''; };
const waiting = m => /asked/.test(m || ''); // the owner has asked somebody: it is off his list, but not solved
// a hundred squares for a whole; the largest remainders get the last ones, so it is always exactly a hundred
const waffle = L => { const T = sum(L.map(x => x[1])), n = L.map(x => Math.floor(x[1] / T * 100)), o = L.map((x, i) => [x[1] / T * 100 - n[i], i]).sort((a, b) => b[0] - a[0]); for (let z = 0; sum(n) < 100; z++) n[o[z][1]]++; return `<div class="waf" aria-hidden="true">${L.map((x, i) => `<i class="k-${x[0]}"></i>`.repeat(n[i])).join('')}</div>`; };
const wayfind = L => `<div class="seg switch lapnav" role="group" aria-label="Parts of this page">${L.map(([id, t], i) => `<button ${act('goto', id)} aria-pressed="${i === 0}" data-way="${id}">${t}</button>`).join('')}</div>`;
