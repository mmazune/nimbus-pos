/* Charts that draw into the width they are given, and draw again when it changes (the accepted dashboards' own, brought over whole).
   A label is measured before it is placed, and left out if it would touch the edge, another label or the line.
     CHART.chart(id, spec)   HTML of a chart; SHELL mounts it after the page is drawn. spec.kind: bars, duo, lanes, area, range, swarm, dots, html
       bars  { name, cur: [], base: [] (usual: a bright tip above it, hatched below), now: i (orange), x: labels, every: [1, 2, 4], h, best, labels: 'key' | 'all' | 'none', grow, dark, lead, read(i), pick(i, d), table() }
     CHART.table(id, spec)   the same figures as a table (spec.table() gives { head, rows })
     CHART.fmt               n 12,000 · c 1.2M · ugx UGX 12,000 · ugc UGX 1.2M · pct +4.1% · pts · sh 41% (minus is a true minus)
   Colours: this moment is orange and nothing else is; hatched is short of the usual; pale is still to come. */
const CHART = (() => {
const sum = a => a.reduce((x, y) => x + y, 0), clock = m => PAST.clock(m), best = a => a.reduce((b, v, i) => (v != null && (b < 0 || v > a[b]) ? i : b), -1);
const NB = '\u00A0', MINUS = '\u2212';
const nf = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }), cf = new Intl.NumberFormat('en-UG', { notation: 'compact', maximumFractionDigits: 1 });
const cf0 = new Intl.NumberFormat('en-UG', { notation: 'compact', maximumFractionDigits: 0 }), short = v => { const u = v >= 1e9 ? v / 1e9 : v >= 1e6 ? v / 1e6 : v >= 1e3 ? v / 1e3 : v; return (u >= 99.95 ? cf0 : cf).format(v); };
const abs = Math.abs, r1 = v => Math.round(v * 10) / 10;
const fmt = {
  n: v => (v < 0 ? MINUS : '') + nf.format(abs(Math.round(v))), c: v => (v < 0 ? MINUS : '') + short(abs(Math.round(v))),
  ugx: v => (v < 0 ? MINUS : '') + 'UGX' + NB + nf.format(abs(Math.round(v))), ugc: v => (v < 0 ? MINUS : '') + 'UGX' + NB + short(abs(Math.round(v))),
  pct: (v, d = 1) => { const x = Math.round(v * 10 ** d) / 10 ** d; return x === 0 ? '0%' : (x > 0 ? '+' : MINUS) + abs(x).toFixed(d) + '%'; },
  pts: v => { const x = Math.round(v * 10) / 10; return x === 0 ? '0' + NB + 'pts' : (x > 0 ? '+' : MINUS) + abs(x).toFixed(1) + NB + 'pts'; }, sh: v => Math.round(v) + '%',
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mctx = document.createElement('canvas').getContext('2d');
const tw = (t, size = 12, weight = 400) => { mctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`; return mctx.measureText(t).width; };
const twn = (t, w = 600) => tw(t.replace(/1/g, '0'), 12, w); // figures of even width: a 1 takes the room of a 0
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = t => 1 - Math.pow(1 - t, 3);
function axis(max, n) { const raw = max / n || 1, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 3, 4, 5, 10].map(m => m * p).find(s => s >= raw * .999); const top = Math.max(step, Math.ceil(max / step - .02) * step); return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) }; }
const CH = { spec: {}, prev: {}, live: new Map() };
let uid = 0, M = 'lap', dev = 0;
// put a chart in a page: returns the holder, and draws once the holder is on the screen
const mark = s => { let t = 7; for (const v of JSON.stringify([s.cur, s.base, s.pts && s.pts.length, s.sel, s.now, s.lanes && s.lanes.map(l => l.cur)]) || '') t = (t * 31 + v.charCodeAt(0)) | 0; return (t >>> 0).toString(36); };
function chart(id, spec) { id = `${dev}.${id}`; CH.spec[id] = spec; return `<div class="plot${spec.grow ? ' grow' : ''}${spec.mini ? ' mini' : ''}" data-ch="${id}" data-sig="${mark(spec)}" style="min-height:${spec.min || (typeof spec.h === 'number' ? spec.h : 40)}px"></div>`; }
function table(id, spec) { const t0 = spec.table(), t = { ...t0, rows: [...t0.rows.filter(r => r.tot), ...t0.rows.filter(r => !r.tot)] }, hide = t.hide || [], cl = i => ` class="${i ? 'num' : ''}${hide.includes(i) ? ' p2' : ''}"`; return `<div class="twin${t.tight ? ' tight' : ''}"><table class="t"><thead><tr>${t.head.map((h, i) => `<th${cl(i)} scope="col">${h}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr${r.tot ? ' class="tot"' : ''}>${(r.c || r).map((c, i) => `<td${cl(i)}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>${t.rows.length > 14 && M !== 'phone' ? `<p class="moret">${t.rows.length - (t.rows.some(r => r.tot) ? 1 : 0)} rows. Scroll for the rest</p>` : ''}</div>`; }
const ro = new ResizeObserver(es => { for (const e of es) { const c = CH.live.get(e.target); if (!c) continue; const w = Math.floor(e.contentRect.width), h = c.s.grow ? Math.floor(e.contentRect.height) : 0; if (w > 0 && (w !== c.w || h !== c.eh)) { c.w = w; c.eh = h; c.draw(1); } } });
function mountCharts(scope) {
  for (const [el] of CH.live) if (!el.isConnected) { ro.unobserve(el); CH.live.delete(el); }
  scope.querySelectorAll('[data-ch]').forEach(el => { if (!CH.live.has(el)) { const c = new Chart(el, el.dataset.ch, CH.spec[el.dataset.ch]); CH.live.set(el, c); ro.observe(el); } });
}
// a bar with soft corners at the top and small ones at the foot
const slab = (x, y, w, h, rt, rb) => { if (h < .4 || w < .4) return ''; const t = Math.min(rt, w / 2, h), b = Math.min(rb, w / 2, Math.max(0, h - t)); return `M${r1(x)} ${r1(y + t)}q0 ${r1(-t)} ${r1(t)} ${r1(-t)}h${r1(w - 2 * t)}q${r1(t)} 0 ${r1(t)} ${r1(t)}v${r1(h - t - b)}q0 ${r1(b)} ${r1(-b)} ${r1(b)}h${r1(-(w - 2 * b))}q${r1(-b)} 0 ${r1(-b)} ${r1(-b)}z`; };
class Chart {
  constructor(el, id, s) {
    this.el = el; this.id = id; this.s = s; this.u = ++uid; this.at = -1; this.w = Math.floor(el.clientWidth);
    el.innerHTML = '<div class="cv"></div><div class="tip" role="status" hidden></div>'; this.cv = el.firstChild; this.tip = el.lastChild;
    if (s.pick || s.read) { el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', s.name + '. Use the arrow keys to read each point.'); this.wire(); }
    if (this.w > 0) this.enter();
  }
  html() { this.cv.innerHTML = this.s.render(this.w); }
  enter() { // the first picture grows once, left to right; a change of period slides from the old values to the new ones
    if (this.s.kind === 'html') return this.draw(1);
    const p = CH.prev[this.id], s = this.s, same = p && p.cur && s.cur && p.cur.length === s.cur.length && p.kind === s.kind; this.from = same ? p : null;
    const first = !p; CH.prev[this.id] = { kind: s.kind, cur: s.cur && [...s.cur], base: s.base && [...s.base] };
    if (still.matches || (!same && !first)) { this.draw(1); return; }
    const T = first ? 280 : 240, t0 = performance.now(), step = t => { if (!this.el.isConnected) return; const k = Math.max(0, Math.min(1, (t - t0) / T)); this.draw(k, first); if (k < 1) requestAnimationFrame(step); else { this.from = null; this.draw(1); } }; this.draw(first ? .001 : 0, first); requestAnimationFrame(step);
  }
  tall() { const h = typeof this.s.h === 'function' ? this.s.h(this.w) : this.s.h; if (!this.s.grow) return h; this.el.style.minHeight = h + 'px'; return Math.max(h, Math.min(this.s.most || 420, this.el.clientHeight)); }
  mix(key, k) { const a = this.s[key]; if (!a) return null; const f = this.from && this.from[key]; return a.map((v, i) => v == null ? null : f && f[i] != null ? f[i] + (v - f[i]) * ease(k) : v); }
  grow(i, n) { return this.first ? ease(Math.max(0, Math.min(1, this.k * 1.7 - .7 * i / n))) : 1; }
  draw(k, first) { this.k = k; this.first = first && k < 1; this[this.s.kind](k); if (this.at >= 0 && k === 1) this.show(this.at); }
  svg(H, inner) { this.H = H; const d = this.s.dark; this.cv.innerHTML = `<svg class="${d ? 'dk' : ''} ${this.s.tone || ''}" width="${this.w}" height="${H}" viewBox="0 0 ${this.w} ${H}" role="img" aria-label="${esc(this.s.name)}"><defs><pattern id="h${this.u}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hb" width="5" height="5"/><rect class="hl" width="1.6" height="5"/></pattern></defs>${inner}</svg>`; }
  place(text, x, y, sides, taken, pts, { size = 12, weight = 600, cls = 'lb', box }) { // a word beside a point, trying each side in turn
    const w = tw(text, size, weight) + 2, h = size + 4;
    for (const s of sides) {
      const L = s === 'r' ? x + 10 : s === 'l' ? x - 10 - w : s === 'tl' || s === 'bl' ? x - w + 4 : s === 'tr' || s === 'br' ? x - 4 : x - w / 2, T = s === 'r' || s === 'l' ? y - h / 2 : s[0] === 'b' ? y + 10 : y - 10 - h;
      const R = { l: L, t: T, r: L + w, b: T + h }; if (R.l < box.l || R.r > box.r || R.t < box.t || R.b > box.b) continue;
      if (taken.some(o => R.l < o.r + 6 && R.r > o.l - 6 && R.t < o.b + 2 && R.b > o.t - 2)) continue;
      if (pts.some(q => q[0] > R.l - 3 && q[0] < R.r + 3 && q[1] > R.t - 2 && q[1] < R.b + 2)) continue;
      taken.push(R); return `<text class="${cls}" x="${r1(L + 1)}" y="${r1(T + size)}" style="font-size:${size}px;font-weight:${weight}">${esc(text)}</text>`;
    } return '';
  }
  xlabels(xs, labels, H, on = [], tone = '') { // the finest even step at which no two labels touch; a label that must show pushes its neighbour out
    const box = (i, must) => { const w = twn(labels[i], must ? 600 : 400) + 1, x = Math.max(w / 2, Math.min(this.w - w / 2, xs[i])); return [x - w / 2, x + w / 2, x]; }, touch = (a, b) => a[0] < b[1] + 11 && a[1] > b[0] - 11, must = on.filter(i => i >= 0), opts = [...(this.s.every || [1, 2, 4, 7, 14])];
    const fits = e => { let last = null; for (let i = 0; i < labels.length; i += e) { const b = box(i); if (last && touch(b, last)) return false; last = b; } return true; }; while (!fits(opts[0]) && opts.length > 1) opts.shift(); let ev = opts[0]; while (!fits(ev) && ev < labels.length) ev *= 2;
    const M0 = must.map(i => [i, box(i, true)]), T = (i, b, m) => `<text class="ax${m ? i === this.s.sel ? ' sl' : tone || ' on' : ''}" x="${r1(b[2])}" y="${H - 5}" text-anchor="middle">${esc(labels[i])}</text>`;
    return M0.map(([i, b]) => T(i, b, true)).join('') + labels.map((_, i) => { if (i % ev || must.includes(i)) return ''; const b = box(i); return M0.some(([, m]) => touch(b, m)) ? '' : T(i, b); }).join('');
  }
  /* Bars. With a comparison: solid up to the smaller of the two; the bright tip is what is more than usual; the hatched
     part is what is short of it. now: the bar still being filled. A bar with no value yet shows only what is usual there. */
  bars(k) {
    const s = this.s, w = this.w, H = this.tall(), cur = this.mix('cur', k), base = s.base ? this.mix('base', k) : null, n = cur.length, G = s.group || 0, gg = G ? (w < 500 ? 5 : 16) : 0, ng = G ? Math.ceil(n / G) - 1 : 0, slot = (w - gg * ng) / n;
    const bw = Math.max(2, Math.min(s.wide || 54, slot - (slot > 36 ? 9 : slot > 18 ? 5 : slot > 9 ? 3 : 1.5))), foot = s.x ? (s.sub ? 40 : 23) : 0, lab = s.labels === 'none' ? 0 : 20, xs = cur.map((_, i) => slot * (i + .5) + (G ? Math.floor(i / G) * gg : 0)), max = s.max || Math.max(0, ...s.cur.filter(v => v != null), ...(s.base || []).filter(v => v != null)) || 1;
    const base0 = H - foot, y = v => base0 - (base0 - lab) * Math.max(0, v) / max, rt = Math.min(9, bw * .3), rb = Math.min(3, bw * .15), hatch = `url(#h${this.u})`; this.xs = xs; this.slot = slot; this.tops = []; const now = Array.isArray(s.now) ? s.now : [s.now ?? -1];
    const bar = (i) => { const g = this.grow(i, n), c = cur[i] == null ? null : cur[i] * g, b = base && base[i] != null ? base[i] * g : null, x = xs[i] - bw / 2, isNow = now.includes(i); this.tops[i] = y(Math.max(c || 0, b || 0)); const p = (a, z, cls, t, f, fill) => { const Y = y(z), h = y(a) - Y, d = slab(x, Y, bw, h, t, f); return d ? `<path class="${cls}"${fill ? ` fill="${fill}"` : ''} d="${d}"/>` : ''; };
      if (s.stack && c != null) { let a = 0; const st = s.stack(i).map(v => v * g), tot = sum(st); let o = st.map((v, j) => { if (!v) return ''; const z = a + v, last = j === st.length - 1, kl = s.brick ? s.brick(i, j) : `s${j}`, q = p(a + (a ? max / (base0 - lab) * 1.5 : 0), z, kl === 'stax' ? 'gh' : kl, last ? rt : 1.5, j ? 1.5 : rb, kl === 'stax' ? hatch : ''); a = z; return q; }).join(''); return o; }
      const main = isNow ? 'nw' : s.hi != null && !base ? (i === s.hi ? 'mn' : 'tn') : 'mn', px = max / (base0 - lab);
      if (c == null) return b ? p(0, b, 'ft', rt, rb) : ''; if (b == null || !b) return p(0, c, main, rt, rb);
      const part = Math.abs(cur[i] - base[i]) >= base[i] * .05, least = 5 * px, top = Math.max(b, c), low = Math.min(b, c), cut = Math.max(0, Math.min(low, top - least)), gp = (cut / px > 6 ? 1.5 : 1) * px; if (!part || top / px < 7) return p(0, c, main, rt, rb);
      return c < b ? p(0, Math.min(c, cut), main, 1.5, rb) + p(Math.min(c, cut) + gp, b, 'gh', rt, 1.5, hatch) : p(0, cut, main, 1.5, rb) + p(cut + gp, c, isNow ? 'nw2' : 'ex', rt, 1.5); };
    let out = ''; for (let i = 0; i < n; i++) out += `<g class="b${s.sel >= 0 && i !== s.sel ? ' off' : ''}" data-i="${i}">${bar(i)}</g>`;
    if (lab && !this.first) { const F = s.yf || fmt.c, want = s.labels === 'all' ? cur.map((_, i) => i) : [...now, s.best ?? -1, ...(s.also || [])].filter(i => i >= 0), taken = [], fit = s.labels === 'all' && cur.every((v, i) => v == null || twn(F(v)) <= slot - 2), list = fit ? want : [...new Set([...now, s.best ?? -1, ...(s.also || [])])].filter(i => i >= 0 && cur[i] != null); for (const i of list) { if (cur[i] == null) continue; const t = F((s.lv || s.cur)[i]), tW = twn(t), x = Math.max(tW / 2 + 1, Math.min(w - tW / 2 - 1, xs[i])), under = base && base[i] > cur[i] * 1.05, inH = under && tW <= bw - 2 && base0 - y(cur[i]) > 20, yy = inH ? y(cur[i]) + 15 : y(under ? base[i] : cur[i]) - 6; if (taken.some(o => x - tW / 2 < o[1] + 4 && x + tW / 2 > o[0] - 4)) continue; const lo = Math.max(0, i - 2), hi = Math.min(n - 1, i + 2); let hit = false; for (let j = lo; j <= hi; j++) if (!inH && j !== i && xs[j] + bw / 2 > x - tW / 2 - 1 && xs[j] - bw / 2 < x + tW / 2 + 1 && this.tops[j] < yy + 2) hit = true; if (hit) continue; taken.push([x - tW / 2, x + tW / 2]); out += `<text class="vl${now.includes(i) ? ' nw' : i === s.best ? ' bs' : ''}${inH ? ' in' : ''}" x="${r1(x)}" y="${r1(yy)}" text-anchor="middle">${t}</text>`; } }
    this.svg(H, out + (s.x ? this.xlabels(xs, s.x, s.sub ? H - 17 : H, [...now, s.sel ?? -1].filter(i => i >= 0)) : '') + (s.sub ? s.sub.map((t, i) => twn(t) <= slot - 2 ? `<text class="sb ${t[0] === '+' ? 'g' : t[0] === MINUS ? 'r' : ''}" x="${r1(xs[i])}" y="${H - 5}" text-anchor="middle">${t}</text>` : '').join('') : ''));
  }
  /* Two things in one bar, so the day's total can be read, with one tip for the whole day: bright above, hatched below */
  duo(k) {
    const s = this.s, w = this.w, H = this.tall(), n = s.cur.length, G = s.group || 0, gg = G && n > G ? (w < 500 ? 6 : 16) : 0, ng = gg ? Math.ceil(n / G) - 1 : 0, slot = (w - gg * ng) / n, bw = Math.max(3, Math.min(54, slot - (slot > 36 ? 9 : slot > 18 ? 5 : 3))), foot = 23, top = 20, xs = s.cur.map((_, i) => slot * (i + .5) + (gg ? Math.floor(i / G) * gg : 0)), max = Math.max(...s.cur, ...s.base), y0 = H - foot, u = (y0 - top) / max, rt = Math.min(9, bw * .3); this.xs = xs; this.slot = slot; let out = '';
    for (let i = 0; i < n; i++) { const g = this.grow(i, n), x = xs[i] - bw / 2, V = s.cur[i] * u * g, W = s.base[i] * u * g, part = abs(s.cur[i] - s.base[i]) >= s.base[i] * .05 && Math.max(V, W) > 9, hi = Math.max(V, W), lo = part ? Math.max(1, Math.min(V, W, hi - 5)) : V, d1 = s.down[i] * u * g, piece = (a, z, c, end, fill) => z - a < .5 ? '' : `<path class="${c}"${fill ? ` fill="${fill}"` : ''} d="${slab(x, y0 - z, bw, z - a, end ? rt : 1.5, a ? 1.5 : 3)}"/>`; const a1 = Math.min(d1, lo);
      out += `<g class="b${s.sel >= 0 && i !== s.sel ? ' off' : ''}" data-i="${i}">${piece(0, a1, s.cls[1], lo <= d1 && !part)}${piece(a1 + 1.5, lo, s.cls[0], !part)}${part ? piece(lo + 1.5, hi, V > W ? 'ex' : 'gh', 1, V > W ? '' : `url(#h${this.u})`) : ''}</g>`; }
    if (!this.first) { const put = []; for (const [i, t] of s.marks) { const W = twn(t) + 2, x = Math.max(W / 2, Math.min(w - W / 2, xs[i])), y = y0 - Math.max(s.cur[i], s.base[i]) * u - 6; if (put.some(o => x - W / 2 < o[1] + 8 && x + W / 2 > o[0] - 8 && abs(o[2] - y) < 16) || xs.some((q, j) => j !== i && q + bw / 2 > x - W / 2 && q - bw / 2 < x + W / 2 && y0 - Math.max(s.cur[j], s.base[j]) * u < y + 3)) continue; put.push([x - W / 2, x + W / 2, y]); out += `<text class="vl bs" x="${r1(x)}" y="${r1(y)}" text-anchor="middle">${t}</text>`; } }
    this.svg(H, out + this.xlabels(xs, s.x, H, [s.sel >= 0 ? s.sel : s.on ?? -1].filter(i => i >= 0), s.sel >= 0 ? '' : ' nm'));
  }
  /* Bricks: a line for each venue from the month it joined, a brick a month. The staircase is the growth, and every step has a name */
  bricks(k) {
    const s = this.s, w = this.w, H = this.tall(), R = s.rows, m = s.x.length, wide = w > 560, gut = wide ? 132 : 82, end = wide ? 58 : 0, foot = 40, gy = wide ? 4 : 2.5, un = (H - foot - gy * R.length) / sum(R.map(r => r.w)), slot = (w - gut - end) / m, gap = wide ? 4 : 2; this.xs = s.x.map((_, i) => gut + slot * (i + .5)); this.slot = slot; const g = this.first ? ease(this.k) : 1;
    const tops = []; R.reduce((y, r, j) => (tops[j] = y, y + r.w * un + gy), 0);
    const g0 = s.x.map((_, i) => `<g class="b" data-i="${i}">${R.map((r, j) => { const c = r.cells[i]; if (!c || i / m > g) return ''; const x = gut + slot * i + gap / 2, y = tops[j], bh = r.w * un; return `<rect class="${c === 'stax' ? 'gh' : c}"${c === 'stax' ? ` fill="url(#h${this.u})"` : ''} x="${r1(x)}" y="${r1(y)}" width="${r1(slot - gap)}" height="${r1(bh)}" rx="${wide ? 6 : 3.5}"/>`; }).join('')}</g>`).join('');
    const names = R.map((r, j) => { let t = wide ? r.n : r.s, y = tops[j] + r.w * un / 2 + 4; return `<text class="rn${r.bad ? ' bad' : ''}" x="0" y="${r1(y)}">${esc(t)}</text>${end ? `<text class="ax" x="${w}" y="${r1(y)}" text-anchor="end">${r.v}</text>` : ''}`; }).join('');
    const ev = [1, 2, 3, 4].find(e => slot * e > Math.max(...s.tot.map(t => twn(t))) + 6) || 4; this.svg(H, g0 + names + s.x.map((t, i) => (m - 1 - i) % ev ? '' : `<text class="ax" x="${r1(Math.min(w - end - twn(t, 400) / 2, this.xs[i]))}" y="${H - 21}" text-anchor="middle">${t}</text><text class="vl${i === m - 1 ? ' bs' : ''}" x="${r1(Math.min(w - end - twn(s.tot[i]) / 2, this.xs[i]))}" y="${H - 5}" text-anchor="middle">${s.tot[i]}</text>`).join(''));
  }
  /* Lanes: each branch is a silhouette through the same hours, all on one scale, so a bigger house looks bigger */
  lanes(k) {
    const s = this.s, w = this.w, H = this.tall(), L = s.lanes, n = L[0].cur.length, g = this.first ? ease(this.k) : 1, foot = s.ticks.some(t => t.sub) ? 40 : 23, gut = w > 620 ? 118 : 0, lh = gut ? 0 : 19, gap = gut ? 12 : 7, lastOf = l => l.cur.reduce((a, v, i) => v != null ? i : a, 0), mx = L.map(l => Math.max(...l.cur.map((v, i) => Math.max(v ?? 0, l.ghost && i >= lastOf(l) ? l.ghost[i] || 0 : 0)))), unit = (H - foot - L.length * (lh + gap)) / sum(mx), X = i => gut + (w - gut) * (i + .5) / n; this.xs = Array.from({ length: n }, (_, i) => X(i)); this.slot = (w - gut) / n; this.lo = H - foot; this.dots0 = []; const names = []; let y = 0, out = '';
    const curve = P => { // smooth, and never above or below what was measured
      const n = P.length, d = P.slice(1).map((q, i) => (q[1] - P[i][1]) / (q[0] - P[i][0] || 1)), m = P.map((_, i) => i === 0 ? d[0] || 0 : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); return P.map((q, i) => { if (!i) return `M${r1(q[0])} ${r1(q[1])}`; const p = P[i - 1], h = (q[0] - p[0]) / 3; return `C${r1(p[0] + h)} ${r1(p[1] + m[i - 1] * h)} ${r1(q[0] - h)} ${r1(q[1] - m[i] * h)} ${r1(q[0])} ${r1(q[1])}`; }).join(''); }, shape = (a, base) => { const P = a.map(([i, v]) => [X(i), base - v * unit * g]); return P.length ? `${curve(P)}L${r1(P.at(-1)[0])} ${r1(base)}L${r1(P[0][0])} ${r1(base)}z` : ''; };
    const lines = s.ticks.filter(t => t.i > 0 && t.t).map(t => `<line class="tk" x1="${r1(X(t.i) - (t.mid ? this.slot / 2 : 0))}" x2="${r1(X(t.i) - (t.mid ? this.slot / 2 : 0))}" y1="0" y2="${H - foot}"/>`).join('');
    L.forEach((l, j) => { y += lh + gap; const base = y + mx[j] * unit; const past = l.cur.map((v, i) => [i, v]).filter(q => q[1] != null), last = past.at(-1)[0], stop = s.now >= 0 && last === s.now ? last + .7 : last, next = l.ghost ? l.ghost.map((v, i) => [i, v]).filter(q => q[0] > stop && q[1] != null) : []; if (stop > last) { past.push([stop, past.at(-1)[1]]); if (next.length) next.unshift([stop, l.ghost[last] + (l.ghost[last + 1] - l.ghost[last]) * .7]); }
      out += `${next.length > 1 ? `<path class="ft" d="${shape(next, base)}"/>` : ''}<path class="br${l.c}" d="${shape(past, base)}"/><line class="gl" x1="${gut}" x2="${w}" y1="${Math.round(base) + .5}" y2="${Math.round(base) + .5}"/>`; this.dots0.push(l.cur.map(v => v == null ? null : base - v * unit));
      if (gut) names.push([l, Math.max(y + 29, base - 3)]); else out += `<text class="ln1" x="0" y="${r1(y - 6)}">${esc(l.n)}</text><text class="ln2 ${l.up ? 'g' : 'r'}" x="${r1(tw(l.n, 13, 600) + 10)}" y="${r1(y - 6)}"><tspan class="ln3">${l.v}</tspan>  ${l.s}</text>`; y = base; });
    /* a low lane under a high one: its name moves up until both can be read */
    for (let j = names.length - 2; j >= 0; j--) names[j][1] = Math.min(names[j][1], names[j + 1][1] - 36); names.forEach(([l, v]) => { out += `<text class="ln1" x="0" y="${r1(v - 17)}">${esc(l.n)}</text><text class="ln2 ${l.up ? 'g' : 'r'}" x="0" y="${r1(v)}"><tspan class="ln3">${l.v}</tspan>  ${l.s}</text>`; });
    const nowX = s.now >= 0 ? X(s.now + .7) : 0, tick = s.ticks.map((t, i) => { const end = i + 1 < s.ticks.length ? X(s.ticks[i + 1].i) - this.slot / 2 : w, a = X(t.i) - (t.mid ? this.slot / 2 : 0), x = t.mid ? (a + end) / 2 : Math.max(gut + twn(t.t, 400) / 2, Math.min(w - twn(t.t, 400) / 2, X(t.i))), on = t.now; return t.t ? `<text class="ax${on ? ' on' : ''}" x="${r1(x)}" y="${H - (foot > 30 ? 22 : 5)}" text-anchor="middle">${t.t}</text>${t.sub ? `<text class="sb ${t.sub[0] === '+' ? 'g' : t.sub[0] === MINUS ? 'r' : ''}" x="${r1(x)}" y="${H - 5}" text-anchor="middle">${t.sub}</text>` : ''}` : ''; }).join('');
    this.svg(H, `${lines}${out}${s.now >= 0 && !this.first ? `<line class="nwl" x1="${r1(nowX)}" x2="${r1(nowX)}" y1="${gut ? 0 : lh + 6}" y2="${H - foot}"/><circle class="nd" cx="${r1(nowX)}" cy="${H - foot}" r="4.5"/>` : ''}${tick}<g class="hv"></g>`);
  }
  /* A tide: how many are in the room, or how a total built up. The end is a dot, because the night is not over */
  area(k) {
    const s = this.s, H = this.tall(), cur = this.mix('cur', k), n = cur.length, foot = s.x ? 23 : 3, top = s.labels === 'none' ? 5 : 20, max = s.max || Math.max(1, ...cur.filter(v => v != null), ...(s.base || []).filter(v => v != null)), X = i => 3 + (this.w - 7) * i / (n - 1), y = v => H - foot - (H - foot - top) * v / max; const path = a => a.map((v, i) => v == null ? null : [X(i), y(v)]).filter(Boolean).map((p, i) => (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1])).join(''); this.xs = cur.map((_, i) => X(i)); this.C = cur.map(v => v == null ? null : y(v)); this.lo = H - foot;
    const lastI = cur.reduce((a, v, i) => v != null ? i : a, 0), upto = this.first ? Math.max(1, Math.round(lastI * ease(this.k))) : lastI, seen = cur.map((v, i) => i <= upto ? v : null), d = path(seen), e = [X(upto), y(cur[upto])], bi = best(s.cur); let lab = '';
    if (s.labels !== 'none' && !this.first) { const t = (s.yf || fmt.n)(s.cur[bi]), tW = twn(t), x = Math.max(tW / 2, Math.min(this.w - tW / 2, X(bi))); lab = `<text class="vl bs" x="${r1(x)}" y="${r1(y(cur[bi]) - 7)}" text-anchor="middle">${t}</text>`; }
    this.svg(H, `${s.base ? `<path class="wv-b" fill="url(#h${this.u})" d="${path(s.base)}L${r1(X(n - 1))} ${H - foot}L3 ${H - foot}z"/>` : ''}<path class="wv" d="${d}L${r1(e[0])} ${H - foot}L3 ${H - foot}z"/><path class="wl" d="${d}"/>${s.live ? `<circle class="nd" cx="${r1(e[0])}" cy="${r1(e[1])}" r="4.5"/>` : ''}${lab}${s.x ? this.xlabels(this.xs, s.x, H) : ''}<g class="hv"></g>`);
  }
  /* Capsules: the usual spread of a thing by hour (nine in ten fall inside), with a white notch at the middle */
  range(k) {
    const s = this.s, H = this.tall(), n = s.cur.length, foot = s.x ? 23 : 0, top = s.labels === 'none' ? 2 : 20, max = Math.max(...s.cur.filter(Boolean).map(r => r[2])), min = Math.min(...s.cur.filter(Boolean).map(r => r[0])) * .8, slot = this.w / n, bw = Math.max(4, Math.min(30, slot - (slot > 24 ? 8 : 3))), y = v => H - foot - (H - foot - top) * (v - min) / (max - min); this.xs = s.cur.map((_, i) => slot * (i + .5)); this.slot = slot; let out = '';
    s.cur.forEach((r, i) => { if (!r) return; const g = this.grow(i, n), x = this.xs[i], h0 = Math.max(bw, y(r[0]) - y(r[2])), a = Math.max(h0, y(r[0])), b = y(r[2]), m = y(r[1]), h = h0 * g, on = i === s.hi; out += `<g class="b" data-i="${i}"><rect class="${on ? 'mn' : 'tn2'}" x="${r1(x - bw / 2)}" y="${r1(a - h)}" width="${r1(bw)}" height="${r1(h)}" rx="${r1(bw / 2)}"/>${g > .95 ? `<circle class="nt${on ? ' o' : ''}" cx="${r1(x)}" cy="${r1(Math.max(a - h + bw / 2, Math.min(a - bw / 2, m)))}" r="${r1(Math.min(4, bw * .2))}"/>` : ''}</g>`; if (s.labels !== 'none' && on && !this.first) out += `<text class="vl bs" x="${r1(Math.max(16, Math.min(this.w - 16, x)))}" y="${r1(Math.max(11, Math.min(...s.cur.map((q, j) => q && Math.abs(j - i) * slot < 24 + bw / 2 ? y(q[2]) : 1e4)) - 6))}" text-anchor="middle">${r[1]} min</text>`; });
    this.svg(H, out + (s.x ? this.xlabels(this.xs, s.x, H) : ''));
  }
  /* Every bill is a dot: across is when it was opened, up is how much it came to */
  swarm(k) {
    const s = this.s, H = this.tall(), foot = 24, top = 18, P = s.pts, [t0, t1] = s.span, max = Math.max(...P.map(p => p.v)), r = this.w < 700 ? 3.2 : 5, X = t => 34 + r + (this.w - 36 - 2 * r) * (t - t0) / (t1 - t0), Y = v => H - foot - r - 1 - (H - foot - top - 2 * r) * Math.sqrt(v / max); const put = []; this.q = P.map(p => { let x = X(p.t), y = Y(p.v); for (let j = 1; j < (this.w < 700 ? 4 : 7) && put.some(o => (o[0] - x) ** 2 + (o[1] - y) ** 2 < (2 * r) ** 2 * .8); j++) x = X(p.t) + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * r * .9; x = Math.max(34 + r, Math.min(this.w - r - 1, x)); put.push([x, y]); return [x, y]; });
    const big = P.map((p, i) => i).sort((a, b) => P[b].v - P[a].v).slice(0, this.w < 700 ? 1 : 3), taken = [], near = this.q.flatMap(a => [[a[0], a[1]], [a[0] - r, a[1]], [a[0] + r, a[1]], [a[0], a[1] - r], [a[0], a[1] + r]]), box = { l: 0, r: this.w, t: 0, b: H - foot }, lab = this.first ? '' : big.map(i => this.place(s.word(P[i]), this.q[i][0], this.q[i][1], ['r', 'l', 't'], taken, near.filter(n => Math.abs(n[0] - this.q[i][0]) > r + .1 || Math.abs(n[1] - this.q[i][1]) > r + .1), { box, cls: 'vl bs' })).join('');
    const hours = []; for (let t = Math.ceil(t0 / 60) * 60; t < t1; t += 60) hours.push(t); this.xs = hours.map(X); const g = this.first ? ease(this.k) : 1;
    this.svg(H, `${s.lines.map(v => `<line class="gl" x1="0" x2="${this.w}" y1="${Math.round(Y(v)) + .5}" y2="${Math.round(Y(v)) + .5}"/>`).join('')}${this.q.map((a, i) => P[i].t - t0 > (t1 - t0) * g ? '' : `<circle class="bd p-${P[i].c}${big.includes(i) ? ' mx' : ''}" cx="${r1(a[0])}" cy="${r1(a[1])}" r="${big.includes(i) ? r + 1.5 : r}"/>`).join('')}${s.lines.map(v => `<text class="ax hal" x="0" y="${r1(Y(v) - 5)}">${fmt.c(v)}</text>`).join('')}${lab}${this.xlabels(this.xs, hours.map(t => clock(t)), H)}<g class="hv"></g>`);
  }
  frame(max, H, foot = 24) {
    const s = this.s, A = axis(max, H < 150 ? 2 : H < 240 ? 3 : 4), yl = A.ticks.map(v => v ? (s.yf || fmt.c)(v) : '0'), ml = Math.ceil(Math.max(...yl.map(t => tw(t, 12)))) + 10, top = 14, y = v => H - foot - (H - foot - top) * v / A.top, x0 = ml, x1 = this.w - 2;
    return { y, x0, x1, top, base: H - foot, H, grid: A.ticks.map((v, i) => `<line class="${v ? 'gl' : 'bl'}" x1="${x0}" x2="${x1}" y1="${Math.round(y(v)) + .5}" y2="${Math.round(y(v)) + .5}"/><text class="ax" x="${ml - 8}" y="${r1(y(v) + 4)}" text-anchor="end">${yl[i]}</text>`).join('') };
  }
  /* The menu, in four corners: how many sold, and what each one earns */
  dots() {
    const s = this.s, H = this.tall(), P = s.pts, F = this.frame(Math.max(...P.map(p => p.y)) * 1.08, H, 40), A = axis(Math.max(...P.map(p => p.x)) * 1.05, this.w < 420 ? 3 : 4), X = v => F.x0 + 8 + (F.x1 - F.x0 - 16) * v / A.top, q = P.map(p => [X(p.x), F.y(p.y)]); this.q = q; const mx = X(s.mx), my = F.y(s.my), R = 6, box = { l: F.x0 + 2, r: F.x1, t: 0, b: F.base - 2 }, taken = [], near = []; q.forEach(a => { for (const [dx, dy] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) near.push([a[0] + dx, a[1] + dy]); });
    const zone = `<rect class="zn" x="${r1(mx + 1)}" y="${F.top}" width="${r1(Math.max(0, F.x1 - mx - 1))}" height="${r1(Math.max(0, my - F.top - 1))}" rx="10"/>`, corner = [['tl', F.x0 + 8, F.top + 14, s.quad[0]], ['tr', F.x1 - 8, F.top + 14, s.quad[1]], ['bl', F.x0 + 8, F.base - 8, s.quad[2]], ['br', F.x1 - 8, F.base - 8, s.quad[3]]].map(([a, x, y, t]) => { const w = tw(t, 12, 600), L = a[1] === 'l' ? x : x - w; taken.push({ l: L, r: L + w, t: y - 11, b: y + 3 }); return `<text class="ax qd" x="${r1(L)}" y="${r1(y)}">${t}</text>`; }).join('');
    const names = [...P.keys()].sort((a, b) => (P[b].say || 0) - (P[a].say || 0) || P[b].x * P[b].y - P[a].x * P[a].y).slice(0, this.w < 420 ? 5 : 11).map(i => this.place(P[i].name, q[i][0], q[i][1], ['r', 'l', 't', 'b'], taken, near.filter((_, j) => Math.floor(j / 5) !== i), { box })).join('');
    this.svg(H, `${zone}${F.grid}<line class="ref" x1="${r1(mx)}" x2="${r1(mx)}" y1="${F.top}" y2="${F.base}"/><line class="ref" x1="${F.x0}" x2="${F.x1}" y1="${r1(my)}" y2="${r1(my)}"/>${corner}${A.ticks.map(v => { const t = fmt.n(v), w = tw(t, 12) / 2; return `<text class="ax" x="${r1(Math.min(F.x1 - w, Math.max(F.x0 + w - 4, X(v))))}" y="${F.base + 17}" text-anchor="middle">${t}</text>`; }).join('')}<text class="ax" x="${F.x1}" y="${H - 5}" text-anchor="end">${s.xname}</text>${q.map((a, i) => `<circle class="dt${P[i].x >= s.mx && P[i].y >= s.my ? ' a' : P[i].x < s.mx && P[i].y < s.my ? ' z' : ''}" cx="${r1(a[0])}" cy="${r1(a[1])}" r="${R}"/>`).join('')}${names}<g class="hv"></g>`);
  }
  /* a press on a bar: pick gets the point and the machine, and the page is drawn again after it */
  choose(i) { const d = devs.find(z => z.el && z.el.contains(this.el)); this.s.pick(i, d); drawAll(); }
  near(e) { const r = this.cv.getBoundingClientRect(), sc = this.w / r.width, x = (e.clientX - r.left) * sc, y = (e.clientY - r.top) * sc; if (this.q) { let b = -1, bd = 34 ** 2; this.q.forEach((q, i) => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; b = i; } }); return b; } let b = 0; this.xs.forEach((v, i) => { if (abs(v - x) < abs(this.xs[b] - x)) b = i; }); return b; }
  wire() {
    const el = this.el, touch = e => e.pointerType !== 'mouse'; let shown = -1;
    el.addEventListener('pointermove', e => { if (!touch(e) || e.buttons) this.show(this.near(e)); });
    el.addEventListener('pointerleave', e => { if (!touch(e)) this.hide(); });
    el.addEventListener('pointerdown', e => { shown = this.at; if (touch(e)) this.show(this.near(e)); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { if (touch(e)) { clearTimeout(this.tm); this.tm = setTimeout(() => this.hide(), n === 'pointerup' ? 3200 : 0); } }); // the number goes back by itself once the finger is gone
    el.addEventListener('click', e => { const i = this.near(e); if (i < 0) return; if (this.s.pick && (!touch(e) || shown === i || this.s.quick)) { this.hide(); this.choose(i); } });
    el.addEventListener('blur', () => this.hide());
    el.addEventListener('keydown', e => { const n = this.q ? this.s.pts.length : this.xs.length, d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); this.show(((this.at < 0 ? (d > 0 ? -1 : n) : this.at) + d + n) % n); } else if (e.key === 'Enter' && this.at >= 0 && this.s.pick) { const i = this.at; this.hide(); this.choose(i); } else if (e.key === 'Escape') this.hide(); });
  }
  // the point under the finger: the others step back, and either the big number above takes its value, or a small card says it
  show(i) {
    if (i < 0) return this.hide(); this.at = i; const s = this.s, svg = this.cv.querySelector('svg'), hv = this.cv.querySelector('.hv'); if (!svg || !s.read) return; const t = s.read(i); if (!t) return this.hide();
    svg.classList.add('dim'); svg.querySelectorAll('.b.on').forEach(g => g.classList.remove('on')); const g = svg.querySelector(`.b[data-i="${i}"]`); if (g) g.classList.add('on');
    let x, y = 0; if (this.q) { [x, y] = this.q[i]; hv.innerHTML = `<circle class="ring" cx="${r1(x)}" cy="${r1(y)}" r="10"/>`; } else if (this.dots0) { x = this.xs[i]; hv.innerHTML = `<line class="xh" x1="${Math.round(x) + .5}" x2="${Math.round(x) + .5}" y1="0" y2="${this.lo}"/>${this.dots0.map(a => a[i] == null ? '' : `<circle class="nd c" cx="${r1(x)}" cy="${r1(a[i])}" r="4.5"/>`).join('')}`; } else { x = this.xs[i]; if (hv && this.C) hv.innerHTML = this.C[i] == null ? '' : `<line class="xh" x1="${Math.round(x) + .5}" x2="${Math.round(x) + .5}" y1="0" y2="${this.lo}"/><circle class="nd c" cx="${r1(x)}" cy="${r1(this.C[i])}" r="4.5"/>`; }
    if (s.lead) return lead(s.lead, t, this.el);
    this.tip.innerHTML = `<b>${t.title}</b>${t.rows.map(([c, l, v]) => `<span class="tr"><i class="${c}"></i><span>${l}</span><em>${v}</em></span>`).join('')}${t.foot ? `<span class="tf">${t.foot}</span>` : ''}`; this.tip.hidden = false;
    const W = this.tip.offsetWidth, HH = this.tip.offsetHeight, card = this.el.closest('.card,.panel'), room = card ? card.clientHeight : 999, side = this.slot ? this.slot / 2 + 8 : 14; let L = x + side + W <= this.w ? x + side : x - side - W; L = Math.max(0, Math.min(this.w - W, L)); const T = Math.max(0, Math.min(Math.max(0, (this.H || 0) - HH), this.q ? y - HH / 2 : 0)); this.tip.style.transform = `translate(${Math.round(L)}px,${Math.round(T)}px)`;
  }
  hide() { clearTimeout(this.tm); this.at = -1; this.tip.hidden = true; const svg = this.cv.querySelector('svg'), hv = this.cv.querySelector('.hv'); if (svg) { svg.classList.remove('dim'); svg.querySelectorAll('.b.on').forEach(g => g.classList.remove('on')); } if (hv) hv.innerHTML = ''; if (this.s.lead) lead(this.s.lead, null, this.el); }
}
// the number that follows the finger: the block's own number shows the point being read, and goes back when it is let go
function lead(id, t, at) {
  (at?.closest('.app') || document).querySelectorAll(`[data-lead="${id}"]`).forEach(e => { const p = e.dataset.part; if (e._was === undefined) e._was = e.innerHTML; const say = t && { n: t.v == null ? (t.alt || '') : fmt.n(t.v), l: t.title, c: t.rows.slice(1).map(([k, l, v]) => `<span>${/^(br|mk)/.test(k) ? `<i class="lg ${k}" style="margin-right:6px"></i>` : ''}${l} <b>${v}</b></span>`).join('') + (t.note ? `<span>${t.note}</span>` : '') }[p]; e.innerHTML = t ? say : e._was; if (p === 'n' && e.parentElement) e.parentElement.classList.toggle('alt', !!t && t.v == null); if (!t) delete e._was; });
}
/* a reading never outlives the scroll */
document.addEventListener('scroll', () => { for (const [, c] of CH.live) if (c.at >= 0 && c.tm) c.hide(); }, true);
if (document.fonts && document.fonts.ready) Promise.all([400, 600, 700, 800].map(w => document.fonts.load(`${w} 14px Inter`))).then(() => { for (const [, c] of CH.live) if (c.w) c.draw(1); });
return { chart, table, mount: mountCharts, fmt, NB, MINUS, tw, r1, best, at: (mode, n) => { M = mode; dev = n; }, live: CH.live };
})();
