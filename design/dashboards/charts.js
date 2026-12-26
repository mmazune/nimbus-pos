// Charts that draw into the width they are given, and draw again when it changes. A label is measured before it is placed,
// and left out if it would touch the edge, another label or the line. Nothing here has a fixed width.
const NB = '\u00A0', MINUS = '\u2212';
const nf = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }), cf = new Intl.NumberFormat('en-UG', { notation: 'compact', maximumFractionDigits: 1 });
const abs = Math.abs, r1 = v => Math.round(v * 10) / 10;
const fmt = {
  n: v => (v < 0 ? MINUS : '') + nf.format(abs(Math.round(v))), c: v => (v < 0 ? MINUS : '') + cf.format(abs(Math.round(v))),
  ugx: v => (v < 0 ? MINUS : '') + 'UGX' + NB + nf.format(abs(Math.round(v))), ugc: v => (v < 0 ? MINUS : '') + 'UGX' + NB + cf.format(abs(Math.round(v))),
  pct: (v, d = 1) => { const x = Math.round(v * 10 ** d) / 10 ** d; return x === 0 ? '0%' : (x > 0 ? '+' : MINUS) + abs(x).toFixed(d) + '%'; },
  pts: v => { const x = Math.round(v * 10) / 10; return x === 0 ? '0' + NB + 'pts' : (x > 0 ? '+' : MINUS) + abs(x).toFixed(1) + NB + 'pts'; }, sh: v => Math.round(v) + '%',
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mctx = document.createElement('canvas').getContext('2d');
const tw = (t, size = 12, weight = 400) => { mctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`; return mctx.measureText(t).width; };
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = t => 1 - Math.pow(1 - t, 3);
function axis(max, n) { const raw = max / n || 1, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 3, 4, 5, 10].map(m => m * p).find(s => s >= raw * .999); const top = Math.max(step, Math.ceil(max / step - .02) * step); return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) }; }
const CH = { spec: {}, prev: {}, live: new Map() };
// put a chart in a page: returns the holder, and draws once the holder is on the screen
function chart(id, spec) { CH.spec[id] = spec; return `<div class="plot${spec.grow ? ' grow' : ''}" data-ch="${id}" style="min-height:${spec.min || 80}px"></div>`; }
function table(id, spec) { const t = spec.table(), hide = t.hide || [], cl = i => ` class="${i ? 'num' : ''}${hide.includes(i) ? ' p2' : ''}"`; return `<div class="twin${t.tight ? ' tight' : ''}"><table class="t"><thead><tr>${t.head.map((h, i) => `<th${cl(i)} scope="col">${h}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr${r.tot ? ' class="tot"' : ''}>${(r.c || r).map((c, i) => `<td${cl(i)}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
const ro = new ResizeObserver(es => { for (const e of es) { const c = CH.live.get(e.target); if (!c) continue; const w = Math.floor(e.contentRect.width), h = c.s.grow ? Math.floor(e.contentRect.height) : 0; if (w > 0 && (w !== c.w || h !== c.eh)) { c.w = w; c.eh = h; c.draw(1); } } });
function mountCharts(scope) {
  for (const [el] of CH.live) if (!el.isConnected) { ro.unobserve(el); CH.live.delete(el); }
  scope.querySelectorAll('[data-ch]').forEach(el => { if (!CH.live.has(el)) { const c = new Chart(el, el.dataset.ch, CH.spec[el.dataset.ch]); CH.live.set(el, c); ro.observe(el); } });
}
class Chart {
  constructor(el, id, s) {
    this.el = el; this.id = id; this.s = s; this.at = -1; this.w = Math.floor(el.clientWidth);
    el.innerHTML = `<div class="cv"></div><div class="tip" role="status" hidden></div>`; this.cv = el.firstChild; this.tip = el.lastChild;
    if (s.pick || s.read) { el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', s.name + '. Use the arrow keys to read each point.'); this.wire(); }
    if (this.w > 0) this.enter();
  }
  html() { this.cv.innerHTML = this.s.render(this.w); }
  enter() { if (this.s.kind === 'html') return this.draw(1); // old picture to new picture in a quarter of a second; a first picture is uncovered from the left
    const p = CH.prev[this.id], s = this.s, same = p && p.cur && s.cur && p.cur.length === s.cur.length && p.kind === s.kind; this.from = same ? p : null;
    const first = !p; CH.prev[this.id] = { kind: s.kind, cur: s.cur && [...s.cur], base: s.base && [...s.base] };
    if (still.matches || (!same && !first)) { this.draw(1); return; }
    const t0 = performance.now(), step = t => { if (!this.el.isConnected) return; const k = Math.max(0, Math.min(1, (t - t0) / 260)); this.draw(ease(k), first); if (k < 1) requestAnimationFrame(step); else { this.from = null; this.draw(1); } }; this.draw(first ? 0.001 : 0, first); requestAnimationFrame(step);
  }
  // a chart that may grow takes the spare height of its card, up to 420; its own height never pushes the card
  tall() { const h = this.s.h(this.w); if (!this.s.grow) return h; this.el.style.minHeight = h + 'px'; return Math.max(h, Math.min(420, this.el.clientHeight)); }
  mix(key, k) { const a = this.s[key]; if (!a) return null; const f = this.from && this.from[key]; return a.map((v, i) => v == null ? null : f && f[i] != null ? f[i] + (v - f[i]) * k : v); }
  draw(k, first) { this.k = k; this.first = first && k < 1; this[this.s.kind](k); if (this.at >= 0 && k === 1) this.show(this.at); }
  svg(H, inner) { const clip = this.first ? `<clipPath id="cl-${this.id}"><rect width="${this.w * this.k}" height="${H}"/></clipPath>` : ''; this.H = H; this.cv.innerHTML = `<svg width="${this.w}" height="${H}" viewBox="0 0 ${this.w} ${H}" role="img" aria-label="${esc(this.s.name)}">${clip}${inner}</svg>`; }
  // put a word beside a point, trying each side in turn
  place(text, x, y, sides, taken, pts, { size = 12, weight = 600, cls = 'lb', box }) {
    const w = tw(text, size, weight) + 2, h = size + 4;
    for (const s of sides) {
      const L = s === 'r' ? x + 10 : s === 'l' ? x - 10 - w : s === 'tl' || s === 'bl' ? x - w + 4 : s === 'tr' || s === 'br' ? x - 4 : x - w / 2, T = s === 'r' || s === 'l' ? y - h / 2 : s[0] === 'b' ? y + 10 : y - 10 - h;
      const R = { l: L, t: T, r: L + w, b: T + h }; if (R.l < box.l || R.r > box.r || R.t < box.t || R.b > box.b) continue;
      if (taken.some(o => R.l < o.r + 6 && R.r > o.l - 6 && R.t < o.b + 2 && R.b > o.t - 2)) continue;
      if (pts.some(q => q[0] > R.l - 3 && q[0] < R.r + 3 && q[1] > R.t - 2 && q[1] < R.b + 2)) continue;
      taken.push(R); return `<text class="${cls}" x="${r1(L + 1)}" y="${r1(T + size)}" style="font-size:${size}px;font-weight:${weight}">${esc(text)}</text>`;
    } return '';
  }
  frame(max, H, foot = 24) {
    const s = this.s, A = axis(max, H < 150 ? 2 : H < 200 ? 3 : 4), yl = A.ticks.map(v => v ? (s.yf || fmt.c)(v) : '0'), ml = Math.ceil(Math.max(...yl.map(t => tw(t, 12)))) + 10, top = s.top ?? 14;
    const y = v => H - foot - (H - foot - top) * v / A.top, x0 = ml, x1 = this.w - 2;
    const grid = A.ticks.map((v, i) => `<line class="${v ? 'gl' : 'bl'}" x1="${x0}" x2="${x1}" y1="${Math.round(y(v)) + .5}" y2="${Math.round(y(v)) + .5}"/><text class="ax" x="${ml - 8}" y="${r1(y(v) + 4)}" text-anchor="end">${yl[i]}</text>`).join('');
    return { y, x0, x1, top, grid, base: H - foot, H };
  }
  xlabels(xs, labels, H, x0, x1) { // as many as fit, always the first; never two that touch
    const wide = Math.max(...labels.map(l => tw(l, 12))) + 14, gap = xs.length > 1 ? xs[1] - xs[0] : 99, opts = this.s.every || [1, 2, 4, 7, 14], ev = opts.find(e => e * gap >= wide * 1.35) || opts[opts.length - 1];
    return labels.map((l, i) => { if (i % ev) return ''; const w = tw(l, 12), x = Math.max(x0 - 6 + w / 2, Math.min(x1 - w / 2, xs[i])); return `<text class="ax${i === this.at ? ' on' : ''}" x="${r1(x)}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>`; }).join('');
  }
  lines(k) {
    const s = this.s, H = this.tall(), cur = this.mix('cur', k), base = this.mix('base', k) || [], max = Math.max(...s.cur.filter(v => v != null), ...(s.base || []).filter(v => v != null), 1) * 1.04;
    const F = this.frame(max, H), n = Math.max(cur.length, base.length), pad = 8, X = i => F.x0 + pad + (F.x1 - F.x0 - pad * 2) * (n > 1 ? i / (n - 1) : .5), xs = Array.from({ length: n }, (_, i) => X(i)); this.xs = xs; this.F = F;
    const path = P => P.map((p, i) => (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1])).join(''), pts = a => a.map((v, i) => v == null ? null : [X(i), F.y(v)]).filter(Boolean);
    const open = s.open ?? -1, solid = cur.map((v, i) => i === open ? null : v), C = pts(solid), B = pts(base); this.C = cur.map((v, i) => v == null ? null : F.y(v)); this.B = base.map(v => v == null ? null : F.y(v));
    const dense = []; for (const P of [C, B]) for (let i = 1; i < P.length; i++) for (let j = 0; j <= 8; j++) dense.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * j / 8, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * j / 8]);
    const box = { l: F.x0, r: F.x1, t: 0, b: F.base - 2 }, taken = []; let lab = '';
    if (!this.first && open >= 0) { const q = [X(open), F.y(cur[open])]; dense.push(q); lab += this.place(s.openText, q[0], q[1], ['br', 'r', 'b', 'tr', 't', 'l'], taken, dense, { cls: 'lb', box }); }
    if (!this.first) for (const m of s.marks || []) { const v = (m.base ? base : cur)[m.i]; if (v == null) continue; const word = this.place(m.text, X(m.i), F.y(v), m.sides || ['t', 'tr', 'tl', 'r', 'l', 'b'], taken, dense, { cls: m.base ? 'lb q' : 'lb', weight: m.base ? 400 : 600, box }); if (word) lab += `<circle class="${m.base ? 'dot-b' : 'dot'}" cx="${r1(X(m.i))}" cy="${r1(F.y(v))}" r="4.5"/>${word}`; }
    const g = this.first ? ` clip-path="url(#cl-${this.id})"` : '';
    this.svg(H, `${F.grid}${this.xlabels(xs, s.x, H, F.x0, F.x1)}${s.area && C.length > 1 ? `<path class="ar"${g} d="${path(C)}L${r1(C.at(-1)[0])} ${F.base}L${r1(C[0][0])} ${F.base}z"/>` : ''}${B.length ? `<path class="ln-b" d="${path(B)}"/>` : ''}<path class="ln"${g} d="${path(C)}"/>${open >= 0 ? `<line class="jump" x1="${r1(C.at(-1)[0])}" y1="${r1(C.at(-1)[1])}" x2="${r1(X(open))}" y2="${r1(F.y(cur[open]))}"/><circle class="dot-o" cx="${r1(X(open))}" cy="${r1(F.y(cur[open]))}" r="4.5"/>` : ''}${lab}<g class="hv"></g>`);
  }
  step(k) {
    const s = this.s, H = this.tall(), cur = this.mix('cur', k), F = this.frame(Math.max(...s.cur) * 1.05, H), n = cur.length, bw = (F.x1 - F.x0) / n, xs = cur.map((_, i) => F.x0 + bw * (i + .5)); this.xs = xs; this.F = F; this.C = cur.map(F.y); this.B = [];
    let d = `M${r1(F.x0)} ${r1(F.y(cur[0]))}`; const dense = []; cur.forEach((v, i) => { const X = F.x0 + bw * i; if (i) d += `V${r1(F.y(v))}`; d += `H${r1(X + bw)}`; for (let j = 0; j <= 10; j++) dense.push([X + bw * j / 10, F.y(v)]); if (i) for (let j = 0; j <= 4; j++) dense.push([X, F.y(cur[i - 1]) + (F.y(v) - F.y(cur[i - 1])) * j / 4]); });
    const box = { l: F.x0 + 2, r: F.x1, t: 0, b: F.base - 2 }, taken = []; let lab = `<circle class="dot" cx="${r1(F.x1 - 3)}" cy="${r1(F.y(cur[n - 1]))}" r="4.5"/>`;
    if (!this.first) for (const m of s.marks || []) { const x = F.x0 + bw * m.i, w = tw(m.text, 12, 400), yy = F.y(cur[m.i]) + 18, R = { l: x + 8, r: x + 10 + w, t: yy - 12, b: yy + 4 }; if (R.r > box.r || R.b > box.b || taken.some(o => R.l < o.r + 6 && R.r > o.l - 6 && R.t < o.b + 2 && R.b > o.t - 2) || dense.some(q => q[0] > R.l - 2 && q[0] < R.r + 2 && q[1] > R.t && q[1] < R.b)) continue; taken.push(R); lab += `<text class="lb q" x="${r1(x + 8)}" y="${r1(yy)}" style="font-size:12px">${esc(m.text)}</text>`; }
    const g = this.first ? ` clip-path="url(#cl-${this.id})"` : ''; this.svg(H, `${F.grid}${this.xlabels(xs, s.x, H, F.x0, F.x1)}<path class="ar"${g} d="${d}V${F.base}H${r1(F.x0)}z"/><path class="ln"${g} d="${d}"/>${lab}<g class="hv"></g>`);
  }
  cols(k) {
    const s = this.s, H = this.tall(), cur = this.mix('cur', k), base = this.mix('base', k), max = s.max || Math.max(...s.cur, ...(s.base || [0])) * 1.08, F = this.frame(max, H), n = cur.length, band = (F.x1 - F.x0) / n, two = base ? 2 : 1, bw = Math.max(4, Math.min(24, (band - 6) / two - 1.5)), xs = cur.map((_, i) => F.x0 + band * (i + .5)); this.xs = xs; this.F = F; this.band = band;
    const g = this.first ? this.k : 1, col = (x, v, cls, hollow) => { const h = Math.max(0, (F.base - F.y(v)) * g), y = F.base - h, r = Math.min(4, h, bw / 2); if (h < 1) return ''; const i = hollow ? 1 : 0, W = bw - i * 2; return `<path class="${hollow ? 'f-o' : cls}" d="M${r1(x + i)} ${F.base}V${r1(y + r + i)}a${r1(r)} ${r1(r)} 0 0 1 ${r1(r)} ${r1(-r)}h${r1(W - 2 * r)}a${r1(r)} ${r1(r)} 0 0 1 ${r1(r)} ${r1(r)}V${F.base}${hollow ? '' : 'z'}"/>`; };
    let out = ''; cur.forEach((v, i) => { const m = xs[i]; if (base) out += col(m - bw - 1, base[i], 'fb') + col(m + 1, v, 'f1', (s.openAt || []).includes(i)); else out += col(m - bw / 2, v, 'f1', (s.openAt || []).includes(i)); });
    if (!this.first && s.best != null) { const i = s.best, t = (s.yf || fmt.c)(s.cur[i]), w = tw(t, 12, 600), x = Math.min(F.x1 - w / 2, Math.max(F.x0 + w / 2, xs[i] + (base ? bw / 2 + 1 : 0))); out += `<text class="lb" x="${r1(x)}" y="${r1(F.y(cur[i]) - 6)}" text-anchor="middle" style="font-size:12px;font-weight:600">${t}</text>`; }
    this.svg(H, `<g class="hv"></g>${F.grid}${out}${this.xlabels(xs, s.x, H, F.x0, F.x1)}`);
  }
  dots() {
    const s = this.s, H = s.h(this.w), P = s.pts, F = this.frame(Math.max(...P.map(p => p.y)) * 1.08, H, 40), A = axis(Math.max(...P.map(p => p.x)) * 1.05, this.w < 420 ? 3 : 4), X = v => F.x0 + 6 + (F.x1 - F.x0 - 12) * v / A.top; this.F = F;
    const q = P.map(p => [X(p.x), F.y(p.y)]); this.q = q; const mx = X(s.mx), my = F.y(s.my), box = { l: F.x0 + 2, r: F.x1, t: 0, b: F.base - 2 }, taken = []; const near = []; q.forEach(a => { for (const [dx, dy] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) near.push([a[0] + dx, a[1] + dy]); });
    const corner = [['tl', F.x0 + 6, F.top + 12, s.quad[0]], ['tr', F.x1 - 2, F.top + 12, s.quad[1]], ['bl', F.x0 + 6, F.base - 8, s.quad[2]], ['br', F.x1 - 2, F.base - 8, s.quad[3]]].map(([a, x, y, t]) => { const w = tw(t, 12, 600), L = a[1] === 'l' ? x : x - w; taken.push({ l: L, r: L + w, t: y - 11, b: y + 3 }); return `<text class="lb q" x="${r1(L)}" y="${r1(y)}" style="font-size:12px;font-weight:600">${t}</text>`; }).join('');
    const names = [...P.keys()].sort((a, b) => P[b].x * P[b].y - P[a].x * P[a].y).slice(0, this.w < 420 ? 3 : 6).map(i => this.place(P[i].name, q[i][0], q[i][1], ['r', 'l', 't', 'b'], taken, near.filter((_, j) => Math.floor(j / 5) !== i), { box })).join('');
    this.svg(H, `${F.grid}<line class="ref" x1="${r1(mx)}" x2="${r1(mx)}" y1="${F.top}" y2="${F.base}"/><line class="ref" x1="${F.x0}" x2="${F.x1}" y1="${r1(my)}" y2="${r1(my)}"/>${corner}${A.ticks.map(v => { const t = fmt.n(v), w = tw(t, 12) / 2; return `<text class="ax" x="${r1(Math.min(F.x1 - w, Math.max(F.x0 + w - 4, X(v))))}" y="${F.base + 17}" text-anchor="middle">${t}</text>`; }).join('')}<text class="ax" x="${F.x1}" y="${H - 5}" text-anchor="end">${s.xname}</text>${q.map(a => `<circle class="dot" cx="${r1(a[0])}" cy="${r1(a[1])}" r="5"/>`).join('')}${names}<g class="hv"></g>`);
  }
  near(e) { const r = this.cv.getBoundingClientRect(), sc = this.w / r.width, x = (e.clientX - r.left) * sc, y = (e.clientY - r.top) * sc; if (this.s.kind === 'dots') { let b = -1, bd = 34 ** 2; this.q.forEach((q, i) => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; b = i; } }); return b; } let b = 0; this.xs.forEach((v, i) => { if (abs(v - x) < abs(this.xs[b] - x)) b = i; }); return b; }
  wire() {
    const el = this.el; let shown = -1;
    el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') this.show(this.near(e)); });
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.hide(); });
    el.addEventListener('pointerdown', e => { shown = this.at; if (e.pointerType !== 'mouse') this.show(this.near(e)); });
    el.addEventListener('click', e => { const i = this.near(e); if (i < 0) return; if (this.s.pick && (e.pointerType === 'mouse' || shown === i)) { this.hide(); this.s.pick(i, el); } });
    el.addEventListener('blur', () => this.hide());
    el.addEventListener('keydown', e => { const n = this.s.kind === 'dots' ? this.s.pts.length : this.xs.length, d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); this.show(((this.at < 0 ? (d > 0 ? -1 : n) : this.at) + d + n) % n); } else if (e.key === 'Enter' && this.at >= 0 && this.s.pick) { const i = this.at; this.hide(); this.s.pick(i, el); } });
  }
  show(i) {
    if (i < 0) return this.hide(); this.at = i; const s = this.s, hv = this.cv.querySelector('.hv'), F = this.F; if (!hv) return; let x, y;
    if (s.kind === 'dots') { [x, y] = this.q[i]; hv.innerHTML = `<circle class="ring" cx="${r1(x)}" cy="${r1(y)}" r="9"/>`; }
    else { x = this.xs[i]; y = F.top; hv.innerHTML = s.kind === 'cols' ? `<rect class="bandh" x="${r1(x - this.band / 2)}" y="${F.top - 6}" width="${r1(this.band)}" height="${F.base - F.top + 6}" rx="6"/>` : `<line class="xh" x1="${Math.round(x) + .5}" x2="${Math.round(x) + .5}" y1="${F.top}" y2="${F.base}"/>${this.B[i] != null ? `<circle class="dot-b" cx="${r1(x)}" cy="${r1(this.B[i])}" r="5"/>` : ''}${this.C[i] != null ? `<circle class="dot" cx="${r1(x)}" cy="${r1(this.C[i])}" r="5"/>` : ''}`; }
    const t = s.read(i); this.tip.innerHTML = `<b>${t.title}</b>${t.rows.map(([c, l, v]) => `<span class="tr"><i class="${c}"></i><span>${l}</span><em>${v}</em></span>`).join('')}${t.foot ? `<span class="tf">${t.foot}</span>` : ''}`; this.tip.hidden = false;
    const W = this.tip.offsetWidth, HH = this.tip.offsetHeight, right = x + 14 + W <= this.w; let L = right ? x + 14 : x - 14 - W; L = Math.max(0, Math.min(this.w - W, L)); const T = Math.max(0, Math.min((this.H || 0) - HH, s.kind === 'dots' ? y - HH / 2 : y)); this.tip.style.transform = `translate(${Math.round(L)}px,${Math.round(T)}px)`;
  }
  hide() { this.at = -1; this.tip.hidden = true; const hv = this.cv.querySelector('.hv'); if (hv) hv.innerHTML = ''; }
}
function spark(vals, { w = 96, h = 28 } = {}) { const v = vals.filter(x => x != null), mx = Math.max(...v), mn = Math.min(...v), n = vals.length, P = vals.map((x, i) => x == null ? null : [3 + (w - 8) * i / (n - 1), h - 4 - (h - 8) * (mx === mn ? .5 : (x - mn) / (mx - mn))]).filter(Boolean); return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="ln-b" d="${P.map((p, i) => (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1])).join('')}"/><circle class="dot" cx="${r1(P.at(-1)[0])}" cy="${r1(P.at(-1)[1])}" r="3"/></svg>`; }
