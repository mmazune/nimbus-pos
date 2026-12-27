/* One page, drawn once. A page is a list of marks (words, boxes, lines, shapes). The same list becomes the picture on screen
   and the PDF that is saved, so nobody ever opens a file that looks different from what was shown. Units are points: A4 is 595 x 842. */
const A4 = [595, 842], MM80 = 204;
const dig = s => String(s).replace(/[0-9]/g, d => String.fromCharCode(0xE030 + +d));
const wide = (t, s, w = 400) => { const m = FONTS[w].map; let n = 0; for (const c of String(t)) n += (m[c] || m['?'])[1]; return n * s / 1000; };
const fitText = (t, s, w, max) => { t = String(t); if (wide(t, s, w) <= max) return t; while (t.length > 1 && wide(t + '\u2026', s, w) > max) t = t.slice(0, -1); return t.trimEnd() + '\u2026'; };
const wrap = (t, s, w, max) => { const out = []; let l = ''; for (const x of String(t).split(' ')) { const n = l ? l + ' ' + x : x; if (l && wide(n, s, w) > max) { out.push(l); l = x; } else l = n; } if (l) out.push(l); return out; };
class Page {
  constructor(w, h) { this.w = w; this.h = h; this.o = []; }
  text(x, y, t, { s = 8.5, w = 400, c = '#0B1024', a = 'l' } = {}) { t = String(t); const W = wide(t, s, w); this.o.push(['t', a === 'r' ? x - W : a === 'c' ? x - W / 2 : x, y, t, s, w, c]); return W; }
  box(x, y, w, h, c, r = 0) { if (w > 0 && h > 0) this.o.push(['r', x, y, w, h, c, Math.min(r, w / 2, h / 2)]); }
  line(x1, y1, x2, y2, c = '#E6E8F0', w = .6) { this.o.push(['l', x1, y1, x2, y2, c, w]); }
  hatch(x, y, w, h, c, r = 0) { if (w > .5 && h > .5) this.o.push(['h', x, y, w, h, c, r]); }
  mark(L, x, y, h, c) { const k = h / L.h; this.o.push(['p', L.p, x, y, k, c, L]); return L.w * k; }
}
// a logo: its own outline, read once into straight lines and curves
const logoOf = svg => { const vb = /viewBox="([^"]+)"/.exec(svg)[1].split(/[ ,]+/).map(Number); let ox = -vb[0], oy = -vb[1], sc = 1; const inner = /<svg[^>]*?x="([\d.]+)"[^>]*?y="([\d.]+)"[^>]*?width="([\d.]+)"[^>]*?viewBox="([^"]+)"/g; const parts = [], re = /<svg[^>]*>|<\/svg>|<path[^>]* d="([^"]+)"[^>]*>/g; let m, st = [[1, ox, oy]], first = true;
  while ((m = re.exec(svg))) { if (m[0].startsWith('<svg')) { if (first) { first = false; continue; } const g = n => { const q = new RegExp(`[\\s]${n}="([^"]+)"`).exec(m[0]); return q ? q[1] : null; }, v = (g('viewBox') || '0 0 1 1').split(/[ ,]+/).map(Number), W = +g('width'), H = +g('height'), k = Math.min(W / v[2], H / v[3]), [k0, x0, y0] = st.at(-1); st.push([k0 * k, x0 + k0 * (+g('x') + (W - v[2] * k) / 2) - k0 * k * v[0], y0 + k0 * (+g('y') + (H - v[3] * k) / 2) - k0 * k * v[1]]); } else if (m[0] === '</svg>') st.pop(); else { const [k, x, y] = st.at(-1), tk = m[1].match(/[MLCZ]|-?[\d.]+(?:e-?\d+)?/g); let i = 0, cmd = ''; while (i < tk.length) { if (/[MLCZ]/.test(tk[i])) cmd = tk[i++]; if (cmd === 'Z') { parts.push(['Z']); cmd = ''; continue; } const n = cmd === 'C' ? 6 : 2, a = tk.slice(i, i + n).map(Number); i += n; parts.push([cmd, ...a.map((q, j) => +(q * k + (j % 2 ? y : x)).toFixed(3))]); if (cmd === 'M') cmd = 'L'; } } }
  return { p: parts, w: vb[2], h: vb[3] }; };
const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f2 = n => +n.toFixed(2);
let hid = 0;
function toSVG(pg, { cls = '', label = '' } = {}) {
  const s = [], defs = [];
  for (const [k, ...a] of pg.o) {
    if (k === 't') s.push(`<text x="${f2(a[0])}" y="${f2(a[1])}" font-size="${a[3]}" font-weight="${a[4]}" fill="${a[5]}">${xml(dig(a[2]))}</text>`);
    else if (k === 'r') s.push(`<rect x="${f2(a[0])}" y="${f2(a[1])}" width="${f2(a[2])}" height="${f2(a[3])}" fill="${a[4]}"${a[5] ? ` rx="${f2(a[5])}"` : ''}/>`);
    else if (k === 'l') s.push(`<path d="M${f2(a[0])} ${f2(a[1])}L${f2(a[2])} ${f2(a[3])}" stroke="${a[4]}" stroke-width="${a[5]}"/>`);
    else if (k === 'h') { const id = 'h' + (++hid); defs.push(`<clipPath id="${id}"><rect x="${f2(a[0])}" y="${f2(a[1])}" width="${f2(a[2])}" height="${f2(a[3])}" rx="${Math.min(a[5], a[2] / 2, a[3] / 2)}"/></clipPath>`); s.push(`<g clip-path="url(#${id})"><path d="${stripes(a).map(q => `M${f2(q[0])} ${f2(q[1])}L${f2(q[2])} ${f2(q[3])}`).join('')}" stroke="${a[4]}" stroke-width="1.1"/></g>`); }
    else s.push(`<path fill="${a[4]}" d="${a[0].map(([c, ...n]) => c + n.map((v, j) => f2(v * a[3] + (j % 2 ? a[2] : a[1]))).join(' ')).join('')}"/>`);
  }
  return `<svg class="${cls}" viewBox="0 0 ${f2(pg.w)} ${f2(pg.h)}" ${label ? `role="img" aria-label="${xml(label)}"` : 'aria-hidden="true"'}>${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${s.join('')}</svg>`;
}
const stripes = ([x, y, w, h]) => { const out = []; for (let d = -h; d < w; d += 3.6) out.push([x + d, y + h, x + d + h, y]); return out; };
/* ---------- the PDF ---------- */
const bin = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function squeeze(u) { if (typeof CompressionStream === 'undefined') return null; const r = new Blob([u]).stream().pipeThrough(new CompressionStream('deflate')); return new Uint8Array(await new Response(r).arrayBuffer()); }
const rgb = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
function rounded(x, y, w, h, r, H) { const k = r * .5523, X = x + w, Y = H - y, Z = H - y - h; if (!r) return `${f2(x)} ${f2(Z)} ${f2(w)} ${f2(h)} re`; return [`${f2(x + r)} ${f2(Y)} m`, `${f2(X - r)} ${f2(Y)} l`, `${f2(X - r + k)} ${f2(Y)} ${f2(X)} ${f2(Y - r + k)} ${f2(X)} ${f2(Y - r)} c`, `${f2(X)} ${f2(Z + r)} l`, `${f2(X)} ${f2(Z + r - k)} ${f2(X - r + k)} ${f2(Z)} ${f2(X - r)} ${f2(Z)} c`, `${f2(x + r)} ${f2(Z)} l`, `${f2(x + r - k)} ${f2(Z)} ${f2(x)} ${f2(Z + r - k)} ${f2(x)} ${f2(Z + r)} c`, `${f2(x)} ${f2(Y - r)} l`, `${f2(x)} ${f2(Y - r + k)} ${f2(x + r - k)} ${f2(Y)} ${f2(x + r)} ${f2(Y)} c h`].join('\n'); }
function pageStream(pg) {
  const H = pg.h, s = [];
  for (const [k, ...a] of pg.o) {
    if (k === 't') { const m = FONTS[a[4]].map; s.push(`BT /F${a[4]} ${a[3]} Tf ${rgb(a[5])} rg 1 0 0 1 ${f2(a[0])} ${f2(H - a[1])} Tm <${[...a[2]].map(c => (m[c] || m['?'])[0].toString(16).padStart(4, '0')).join('')}> Tj ET`); }
    else if (k === 'r') s.push(`${rgb(a[4])} rg ${rounded(a[0], a[1], a[2], a[3], a[5], H)} f`);
    else if (k === 'l') s.push(`${rgb(a[4])} RG ${a[5]} w ${f2(a[0])} ${f2(H - a[1])} m ${f2(a[2])} ${f2(H - a[3])} l S`);
    else if (k === 'h') s.push(`q ${rounded(a[0], a[1], a[2], a[3], Math.min(a[5], a[2] / 2, a[3] / 2), H)} W n ${rgb(a[4])} RG 1.1 w ${stripes(a).map(q => `${f2(q[0])} ${f2(H - q[1])} m ${f2(q[2])} ${f2(H - q[3])} l`).join(' ')} S Q`);
    else s.push(`${rgb(a[4])} rg ${a[0].map(([c, ...n]) => { const v = n.map((q, j) => f2(j % 2 ? H - (q * a[3] + a[2]) : q * a[3] + a[1])).join(' '); return c === 'M' ? v + ' m' : c === 'L' ? v + ' l' : c === 'C' ? v + ' c' : 'h'; }).join(' ')} f`);
  }
  return s.join('\n');
}
const pdfStr = s => '<FEFF' + [...String(s)].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>';
async function toPDF(pages, { title = '', author = '', marks = [] } = {}) {
  const out = [], at = []; let n = 0, len = 0; const put = u => { u = typeof u === 'string' ? bin(u) : u; out.push(u); len += u.length; };
  const obj = (id, body) => { at[id] = len; put(`${id} 0 obj\n${body}\nendobj\n`); }, stream = async (id, u, dict = '') => { u = typeof u === 'string' ? bin(u) : u; const z = await squeeze(u); at[id] = len; put(`${id} 0 obj\n<<${dict}/Length ${(z || u).length}${z ? '/Filter/FlateDecode' : ''}>>stream\n`); put(z || u); put('\nendstream\nendobj\n'); };
  const id = () => ++n; put('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n'); const cat = id(), tree = id(), info = id(), res = id(), fs = {};
  for (const w of Object.keys(FONTS)) { const F = FONTS[w], [f0, d, desc, file, uni] = [id(), id(), id(), id(), id()], nm = { 400: 'NIMBUS+Inter-Regular', 600: 'NIMBUS+Inter-SemiBold', 800: 'NIMBUS+Inter-ExtraBold' }[w]; fs[w] = f0; const ttf = b64(F.ttf);
    await stream(file, ttf, `/Length1 ${ttf.length}`); obj(desc, `<</Type/FontDescriptor/FontName/${nm}/Flags 4/FontBBox[${F.box.join(' ')}]/ItalicAngle 0/Ascent ${F.asc}/Descent ${F.desc}/CapHeight ${F.cap}/StemV ${w / 5}/FontFile2 ${file} 0 R>>`);
    obj(d, `<</Type/Font/Subtype/CIDFontType2/BaseFont/${nm}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${desc} 0 R/DW 600/W[0[${F.w.join(' ')}]]/CIDToGIDMap/Identity>>`);
    const M = Object.entries(F.map), bl = []; for (let i = 0; i < M.length; i += 90) { const g = M.slice(i, i + 90); bl.push(`${g.length} beginbfchar\n${g.map(([c, [k]]) => `<${k.toString(16).padStart(4, '0')}> <${c.charCodeAt(0).toString(16).padStart(4, '0')}>`).join('\n')}\nendbfchar`); }
    await stream(uni, `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /U def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n${bl.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`);
    obj(f0, `<</Type/Font/Subtype/Type0/BaseFont/${nm}/Encoding/Identity-H/DescendantFonts[${d} 0 R]/ToUnicode ${uni} 0 R>>`); }
  obj(res, `<</Font<<${Object.entries(fs).map(([w, i]) => `/F${w} ${i} 0 R`).join('')}>>>>`); const kids = [];
  for (const p of pages) { const c = id(), k = id(); await stream(c, pageStream(p)); obj(k, `<</Type/Page/Parent ${tree} 0 R/MediaBox[0 0 ${f2(p.w)} ${f2(p.h)}]/Resources ${res} 0 R/Contents ${c} 0 R>>`); kids.push(k); }
  obj(tree, `<</Type/Pages/Count ${kids.length}/Kids[${kids.map(k => k + ' 0 R').join(' ')}]>>`);
  let ol = ''; if (marks.length > 1) { const root = id(), its = marks.map(() => id()); marks.forEach(([t, p], i) => obj(its[i], `<</Title ${pdfStr(t)}/Parent ${root} 0 R/Dest[${kids[p]} 0 R/Fit]${i ? `/Prev ${its[i - 1]} 0 R` : ''}${i < its.length - 1 ? `/Next ${its[i + 1]} 0 R` : ''}>>`)); obj(root, `<</Type/Outlines/First ${its[0]} 0 R/Last ${its.at(-1)} 0 R/Count ${its.length}>>`); ol = `/Outlines ${root} 0 R/PageMode/UseOutlines`; }
  obj(info, `<</Title ${pdfStr(title)}/Author ${pdfStr(author)}/Creator ${pdfStr(author)}>>`); obj(cat, `<</Type/Catalog/Pages ${tree} 0 R/Lang(en-UG)/ViewerPreferences<</DisplayDocTitle true>>${ol}>>`);
  const x = len; put(`xref\n0 ${n + 1}\n0000000000 65535 f \n${Array.from({ length: n }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${n + 1}/Root ${cat} 0 R/Info ${info} 0 R>>\nstartxref\n${x}\n%%EOF`);
  const u = new Uint8Array(len); let p = 0; for (const b of out) { u.set(b, p); p += b.length; } return u;
}
