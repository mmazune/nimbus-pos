#!/usr/bin/env node
// check:ui — U0. Keeps new UI made from the kit and nothing else.
// Scans: apps/web/src/components/kit/** and apps/web/src/screens/** (.ts .tsx .js .jsx .css).
// Exits 1 on:
//   colour        a hex or rgb()/hsl()/oklch() colour (colours are born only in kit-tokens.css)
//   arbitrary     a Tailwind arbitrary value or property: w-[12px], bg-[#fff], [mask:none]
//   ellipsis      truncate, text-ellipsis, text-clip, line-clamp, text-overflow: ellipsis
//   sideways      overflow-x-auto, overflow-x-scroll (or overflowX: auto|scroll)
//   raw-control   a raw <button or <a in screens/** (use a kit piece)
//   text-size     a text-size class that is not the kit's: text-sm, text-2xl, text-kit-<not a kit style>
// The kit's own names are read from apps/web/src/styles/kit-tokens.css.
// Allow list: tools/check-ui.allow.json, [{ file, rule, reason }]; a stale entry fails.
// Also fails on a missing scan root, a missing tokens file, or 0 files scanned.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WEB = join(ROOT, 'apps/web/src');
const TOKENS = join(WEB, 'styles/kit-tokens.css');
const ROOTS = [
  { path: join(WEB, 'components/kit'), screens: false },
  { path: join(WEB, 'screens'), screens: true },
];
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.css']);
const SKIP_DIRS = new Set(['node_modules', '.next', 'dist']);

const fail = [];

// The kit's colour and type names, from the tokens file.
let kitText = new Set();
if (!existsSync(TOKENS)) {
  fail.push(`tokens file missing: ${relative(ROOT, TOKENS)}`);
} else {
  const css = readFileSync(TOKENS, 'utf8');
  for (const m of css.matchAll(/--kit-color-([a-z0-9-]+)\s*:/g)) kitText.add(m[1]);
  for (const m of css.matchAll(/--kit-type-([a-z0-9-]+)-size\s*:/g)) kitText.add(m[1]);
  if (kitText.size === 0) fail.push('no --kit-color-* or --kit-type-* names found in kit-tokens.css');
}

const RULES = [
  {
    id: 'colour',
    test: (line) =>
      /(?<![\w&#/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/.test(line) ||
      /(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|color-mix)\(/.test(line),
  },
  {
    id: 'arbitrary',
    test: (line) =>
      /(?:^|[\s"'`{(])!?(?:[a-z0-9-]+:)*-?[a-z][a-z0-9-]*-\[[^\]\s]+\]/.test(line) ||
      /(?:^|[\s"'`])!?(?:[a-z0-9-]+:)*\[[a-z-]+:[^\]\s]+\]/.test(line),
  },
  {
    id: 'ellipsis',
    test: (line) =>
      /(?<![\w-])(?:[a-z0-9-]+:)*(?:truncate|text-ellipsis|text-clip|line-clamp(?:-[a-z0-9]+)?)(?![\w-])/.test(line) ||
      /text-overflow\s*:\s*ellipsis|textOverflow/.test(line),
  },
  {
    id: 'sideways',
    test: (line) =>
      /(?<![\w-])(?:[a-z0-9-]+:)*overflow-x-(?:auto|scroll)(?![\w-])/.test(line) ||
      /overflowX\s*:\s*["'`](?:auto|scroll)/.test(line) ||
      /overflow-x\s*:\s*(?:auto|scroll)/.test(line),
  },
  // S0 part 2: a kit part never carries a word of its own (words come from apps/web/src/words/en.ts):
  // JSX text with a word of two letters or more, or such a word written into aria-label, title,
  // placeholder or alt. Comments are not read.
  {
    id: 'words',
    kitOnly: true,
    test: (line) => {
      // comments, and key names compared with a key ("Escape", "Enter"), are not words
      const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '').replace(/\bkey\s*[!=]==?\s*(["'])[^"']*\1/g, '');
      if (/^\s*\*/.test(line)) return false;
      if (/^\s*import\b/.test(code)) return false;
      // a quoted or template string that starts with a capital and a lowercase word: "Not sent", `Sold out since ${t}`
      if (/(["'`])[A-Z][a-z]+(?:[ ,.'][^"'`]*)?\1/.test(code.replace(/\$\{[^}]*\}/g, 'x'))) return true;
      return /(?:^|[^=\s>])\s*>\s*[^<>{}`'"=;()]*\b[A-Za-z]{2,}\b[^<>{}`'"=;()]*<\//.test(code) ||
        /^\s*[A-Z][a-z]+(?: [a-z]+)*\s*$/.test(code) ||
        /\b(?:aria-label|title|placeholder|alt)="[^"]*[A-Za-z]{2,}/.test(code);
    },
  },
  // S0 part 2: dates, hours and money have one function each (apps/web/src/lib/format.ts).
  {
    id: 'format',
    kitOnly: true,
    test: (line) => /\bIntl\.|\.toLocale(?:String|DateString|TimeString)\(/.test(line.replace(/\/\/.*$/, '')),
  },
  {
    id: 'raw-control',
    screensOnly: true,
    test: (line) => /<button(?![\w-])|<a(?=[\s>])/.test(line),
  },
  {
    id: 'text-size',
    test: (line) => {
      if (/(?<![\w-])(?:[a-z0-9-]+:)*text-(?:xs|sm|base|lg|xl|[2-9]xl)(?![\w-])/.test(line)) return true;
      for (const m of line.matchAll(/(?<![\w-])(?:[a-z0-9-]+:)*text-kit-([a-z0-9-]+)/g)) {
        if (!kitText.has(m[1])) return true;
      }
      return false;
    },
  },
];

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (st.isFile()) {
      const dot = name.lastIndexOf('.');
      if (dot !== -1 && EXTENSIONS.has(name.slice(dot))) out.push(full);
    }
  }
}

const files = [];
for (const r of ROOTS) {
  if (!existsSync(r.path)) {
    fail.push(`scan root missing: ${relative(ROOT, r.path)}`);
    continue;
  }
  const found = [];
  walk(r.path, found);
  for (const f of found) files.push({ path: f, screens: r.screens });
  console.log(`check:ui ${relative(ROOT, r.path)}: ${found.length} file(s)`);
}

const allowPath = join(ROOT, 'tools/check-ui.allow.json');
let allow = [];
if (existsSync(allowPath)) {
  allow = JSON.parse(readFileSync(allowPath, 'utf8'));
  for (const a of allow) {
    if (!a.file || !a.rule || !a.reason) fail.push(`allow entry needs file, rule, reason: ${JSON.stringify(a)}`);
  }
}
const allowUsed = new Set();

const hits = [];
let allowed = 0;
for (const f of files) {
  const rel = relative(ROOT, f.path).split(sep).join('/');
  const lines = readFileSync(f.path, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      if (rule.screensOnly && !f.screens) continue;
      if (rule.kitOnly && f.screens) continue;
      if (!rule.test(line)) continue;
      const idx = allow.findIndex((a) => a.file === rel && a.rule === rule.id);
      if (idx !== -1) {
        allowed += 1;
        allowUsed.add(idx);
      } else {
        hits.push(`${rel}:${i + 1}  [${rule.id}]  ${line.trim().slice(0, 110)}`);
      }
    }
  });
}
allow.forEach((a, idx) => {
  if (!allowUsed.has(idx)) fail.push(`stale allow entry (matches nothing): ${a.file} [${a.rule}]`);
});

// S0 part 1: nothing is grey. Every colour token born in kit-tokens.css or globals.css (the two files a
// colour may be born in) is read: a hex, an rgb()/rgba(), or a bare "R G B" triplet. A colour whose red,
// green and blue lie within 8 of each other is grey and fails. White (#FFFFFF) and the scrim are the only
// exceptions (the prompt's words). NIMBUS_GREY_FILES (paths, comma-separated) swaps the files read, for
// the planted-fault proof.
const GREY_FILES = (process.env.NIMBUS_GREY_FILES || `${TOKENS},${join(WEB, 'styles/globals.css')}`).split(',');
let greyRead = 0;
for (const file of GREY_FILES) {
  if (!existsSync(file)) { fail.push(`grey: colour file missing: ${relative(ROOT, file)}`); continue; }
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    const decl = /^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/.exec(line);
    if (!decl) return;
    const [, name, value] = decl;
    const rgbs = [];
    for (const m of value.matchAll(/#([0-9a-fA-F]{3,8})\b/g)) {
      let h = m[1];
      if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map((c) => c + c).join('');
      rgbs.push([0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)));
    }
    for (const m of value.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/g)) rgbs.push([+m[1], +m[2], +m[3]]);
    const trip = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s*$/.exec(value);
    if (trip) rgbs.push([+trip[1], +trip[2], +trip[3]]);
    for (const [r, g, b] of rgbs) {
      greyRead += 1;
      if (r === 255 && g === 255 && b === 255) continue;
      if (/scrim/.test(name)) continue;
      if (Math.max(r, g, b) - Math.min(r, g, b) <= 8) {
        hits.push(`${relative(ROOT, file)}:${i + 1}  [grey]  ${name} is rgb(${r} ${g} ${b}): red, green and blue lie within 8 of each other`);
      }
    }
  });
}
if (greyRead === 0) fail.push('grey: no colour read from the token files');

// S0 part 1: every pair of text and ground the kit paints, measured (WCAG 2 contrast). 4.5 to 1, or
// 3 to 1 where the letters are 24 px or more ("big"). The pairs are the ones the parts use; the rendered
// gallery is measured as well, pair by pair, by apps/web/e2e/s0/gallery.spec.ts.
const PAIRS = [
  // the page
  ['page-ink', 'page'], ['page-ink-2', 'page'], ['page-ink', 'page-card'], ['page-ink-2', 'page-card'],
  ['page-ink', 'page-field'], ['page-ink-2', 'page-field'], ['page-ink', 'page-tint'], ['ink-brand', 'page-tint'],
  ['page-link', 'page-card'], ['page-link', 'page'], ['on-brand', 'ink-brand'], ['on-brand-2', 'ink-brand'],
  ['red', 'page-card'], ['red', 'red-t'], ['amber', 'page-card'], ['amber', 'amber-t'], ['green', 'page-card'],
  ['green', 'green-t'], ['bad', 'page-card'], ['now-ink', 'now-t'], ['page-ink', 'page-off'],
  ['page-ink-2', 'page-line'], // the neutral badge of older screens (S0 part 8)
  ['on-brand', 'lead'], ['on-brand-2', 'lead'], ['lead-link', 'lead'], ['lead-gold', 'lead'],
  // the stage
  ['stage-ink', 'stage'], ['stage-ink-2', 'stage'], ['stage-ink-3', 'stage-raised-2'], ['stage-ink', 'stage-raised'],
  ['stage-ink-2', 'stage-raised'], ['stage-ink', 'stage-wall'], ['stage-ink-2', 'stage-wall'],
  ['stage-ink-4', 'table-mine'], ['stage-ink', 'table-mine'], ['table-free-ink', 'table-free'], ['stage-ink', 'table-free'],
  ['stage-ink', 'table-other'], ['stage-ink-3', 'table-other'], ['stage-ink', 'table-booked'], ['stage-ink-2', 'table-booked'],
  ['late-ink', 'late'], ['late-ink', 'late-lane'], ['ready-ink', 'ready'], ['ready-soft-ink', 'ready-soft'],
  ['ready-t-ink', 'ready-t'], ['soon-ink', 'soon'], ['send-ink', 'send'], ['bill-ink', 'bill'], ['wait-ink', 'wait'],
  ['stage-ink', 'new'], ['stage-ink', 'new-2'], ['allergy-ink', 'allergy'], ['late-soft', 'table-other'],
  ['ready-soft', 'table-other'], ['now', 'stage'], ['page-ink', 'page-card'],
];
{
  const css = existsSync(TOKENS) ? readFileSync(TOKENS, 'utf8') : '';
  const raw = new Map([...css.matchAll(/--kit-color-([a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const resolve = (n, depth = 0) => {
    const v = raw.get(n);
    if (!v || depth > 5) return null;
    const ref = /^var\(--kit-color-([a-z0-9-]+)\)$/.exec(v);
    if (ref) return resolve(ref[1], depth + 1);
    const h = /^#([0-9a-fA-F]{6})$/.exec(v);
    return h ? [0, 2, 4].map((k) => parseInt(h[1].slice(k, k + 2), 16)) : null;
  };
  const lum = ([r, g, b]) => {
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  let low = null;
  for (const [t, g] of PAIRS) {
    const a = resolve(t), b = resolve(g);
    if (!a || !b) { fail.push(`contrast: token missing or not a plain colour: ${!a ? t : g}`); continue; }
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
    const ratio = (l1 + 0.05) / (l2 + 0.05);
    if (!low || ratio < low.ratio) low = { ratio, t, g };
    if (ratio < 4.5) hits.push(`kit-tokens.css  [contrast]  ${t} on ${g} is ${ratio.toFixed(2)} to 1, under 4.5`);
  }
  if (low) console.log(`check:ui contrast: ${PAIRS.length} pairs measured; the lowest is ${low.t} on ${low.g}, ${low.ratio.toFixed(2)} to 1`);
}
console.log(`check:ui grey: ${greyRead} colour value(s) read from ${GREY_FILES.length} file(s)`);

// S0 part 7: a colour token and a type token never share a name. Tailwind makes `text-kit-<name>` from
// both, so the class would set the letters' size and also paint them in the colour (a ground meant for
// a badge became the colour of its words: the wall's lane count at 22% white, found by the contrast
// probe). Name a ground `<name>-bg`.
{
  const css = existsSync(TOKENS) ? readFileSync(TOKENS, 'utf8') : '';
  const colours = new Set([...css.matchAll(/--kit-color-([a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const types = new Set([...css.matchAll(/--kit-type-([a-z0-9-]+)-size\s*:/g)].map((m) => m[1]));
  const both = [...colours].filter((n) => types.has(n));
  for (const n of both) hits.push(`kit-tokens.css  [name]  --kit-color-${n} and --kit-type-${n}-* share a name: text-kit-${n} would set both the size and the colour`);
  console.log(`check:ui names: ${colours.size} colour and ${types.size} type token names, ${both.length} shared`);
}

console.log(`check:ui scanned ${files.length} files with ${RULES.length} rules; ${kitText.size} kit colour and type names`);
console.log(`check:ui allowed ${allowed} hit(s) via ${allow.length} allow entr${allow.length === 1 ? 'y' : 'ies'}`);
if (files.length === 0) fail.push('0 files scanned');
for (const h of hits) console.log(`HIT ${h}`);
for (const f of fail) console.log(`FAIL ${f}`);

if (hits.length > 0 || fail.length > 0) {
  console.log(`check:ui RED: ${hits.length} hit(s), ${fail.length} problem(s)`);
  process.exit(1);
}
console.log('check:ui green');
