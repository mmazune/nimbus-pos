#!/usr/bin/env node
// T15 phase 2: the reach register, measured on the code as it is. Read-only; removes nothing.
//
// For every module in apps/api/src/modules it counts:
//   routes       the module's own routes (controller prefix + method path)
//   callers      other modules that import from it
//   screens      apps/web/src files with an `/api/...` literal that reaches one of its routes
//   tests        apps/api/test/*.e2e-spec.ts files that call one of its routes (+ ignored ones)
//   apiTests     the same for apps/web/e2e (browser suites)
// This is the C1 plan's method (docs/reviews/c1-cleanup-plan.md) re-run as a script, so the
// figures can be checked again by anyone: `node tools/reach-register.mjs [--json]`.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const MODS = join(ROOT, 'apps/api/src/modules');

function walk(dir, pred, out = []) {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n.startsWith('.')) continue;
    const p = join(dir, n);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, pred, out);
    else if (pred(p)) out.push(p);
  }
  return out;
}
const read = (p) => readFileSync(p, 'utf8');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

// ── routes per module ──
const DEC = /@(Get|Post|Put|Patch|Delete|Sse|All)\(\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)?/g;
const modules = readdirSync(MODS).filter((n) => statSync(join(MODS, n)).isDirectory());
const info = {};
for (const m of modules) {
  const files = walk(join(MODS, m), (p) => p.endsWith('.ts') && !p.endsWith('.spec.ts'));
  const routes = [];
  for (const f of files.filter((p) => p.endsWith('.controller.ts'))) {
    const src = stripComments(read(f));
    // one controller per file in this codebase, but read every class
    const parts = src.split(/@Controller\(/).slice(1);
    for (const part of parts) {
      const pm = /^\s*(?:'([^']*)'|"([^"]*)"|\{[^}]*path:\s*'([^']*)')?/.exec(part);
      const prefix = (pm && (pm[1] ?? pm[2] ?? pm[3])) || '';
      let d;
      DEC.lastIndex = 0;
      while ((d = DEC.exec(part))) {
        const sub = d[2] ?? d[3] ?? d[4] ?? '';
        const full = '/' + [prefix, sub].filter(Boolean).join('/').replace(/\/+/g, '/');
        routes.push({ method: d[1].toUpperCase(), path: full.replace(/\/$/, '') || '/' });
      }
    }
  }
  info[m] = { files, routes, callers: new Set(), screens: new Set(), tests: new Set(), web: new Set() };
}

// ── module callers (imports between modules) ──
for (const m of modules) {
  for (const f of info[m].files) {
    const src = read(f);
    for (const im of src.matchAll(/from\s+'(\.\.\/[^']+)'/g)) {
      const target = /^\.\.\/(?:\.\.\/modules\/)?([^/']+)/.exec(im[1]);
      if (target && target[1] !== m && info[target[1]]) info[target[1]].callers.add(m);
    }
  }
}
// app.module wiring alone is not a caller

// ── a route matcher: a literal like /api/pos/orders/${id}/send reaches /pos/orders/:id/send ──
function toRegex(path) {
  const segs = path.split('/').filter(Boolean).map((s) => (s.startsWith(':') ? '[^/?#]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  return new RegExp('^/' + segs.join('/') + '(?:[/?#]|$)');
}
for (const m of modules) info[m].rx = info[m].routes.map((r) => toRegex(r.path));
// A literal is normalised: template holes become one segment, /api is dropped.
function literals(src) {
  const out = [];
  for (const q of src.matchAll(/(['"`])(\/api\/[^'"`\s]*)\1/g)) out.push(q[2]);
  for (const q of src.matchAll(/`(\/api\/[^`]*)`/g)) out.push(q[1]);
  return out.map((s) =>
    s.replace(/^\/api/, '').replace(/\$\{[^}]*\}/g, 'X').replace(/X+/g, 'X'),
  );
}
function reachers(fileList, key) {
  for (const f of fileList) {
    const lits = literals(stripComments(read(f)));
    if (!lits.length) continue;
    for (const m of modules) {
      if (info[m].rx.some((rx) => lits.some((l) => rx.test(l)))) info[m][key].add(relative(ROOT, f));
    }
  }
}
// Screens: this tree's apps/web/src, plus any other web trees named with --web=<dir>[,<dir>]
// (the screen tracks' branches, exported read-only with `git archive`, so the register measures
// the screens as they will be merged).
const webDirs = [join(ROOT, 'apps/web/src')];
for (const a of process.argv) if (a.startsWith('--web=')) webDirs.push(...a.slice(6).split(','));
const isCode = (p) => /\.(tsx?|jsx?)$/.test(p) && !/\.(spec|test)\./.test(p);
const screenFiles = webDirs.flatMap((d) => walk(d, isCode));
for (const f of screenFiles) {
  const lits = literals(stripComments(read(f)));
  if (!lits.length) continue;
  // the same screen file on two branches counts once: key by its path under apps/web/src
  const key = f.includes('/apps/web/src/') ? f.slice(f.indexOf('/apps/web/src/') + 1) : relative(ROOT, f);
  for (const m of modules)
    if (info[m].rx.some((rx) => lits.some((l) => rx.test(l)))) info[m].screens.add(key);
}
reachers(walk(join(ROOT, 'apps/api/test'), (p) => p.endsWith('.e2e-spec.ts') || p.includes('/support/')), 'tests');
reachers(walk(join(ROOT, 'apps/web/e2e'), (p) => /\.(ts|js)$/.test(p)), 'web');

const ignored = JSON.parse(read(join(ROOT, 'apps/api/test/jest-e2e.json'))).testPathIgnorePatterns ?? [];
const isIgnored = (f) => ignored.some((pat) => pat !== '/node_modules/' && ('/' + f.replace(/^apps\/api\//, '')).includes(pat));

const rows = modules.map((m) => {
  const i = info[m];
  const lines = i.files.reduce((n, f) => n + read(f).split('\n').length, 0);
  const tests = [...i.tests];
  return {
    module: m,
    lines,
    routes: i.routes.length,
    callers: [...i.callers].sort(),
    screens: i.screens.size,
    screenFiles: [...i.screens].sort(),
    tests: tests.filter((t) => !isIgnored(t)).length,
    ignoredTests: tests.filter(isIgnored).length,
    browserSuites: i.web.size,
  };
});

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(rows, null, 2) + '\n');
} else {
  console.log('| module | lines | routes | modules that import it | screen files | e2e specs (+ignored) | browser suites |');
  console.log('|---|---|---|---|---|---|---|');
  for (const r of rows)
    console.log(
      `| \`${r.module}\` | ${r.lines} | ${r.routes} | ${r.callers.join(', ') || '—'} | ${r.screens} | ${r.tests}${r.ignoredTests ? ` (+${r.ignoredTests})` : ''} | ${r.browserSuites} |`,
    );
  const none = rows.filter((r) => !r.screens && !r.callers.length && !r.tests && !r.browserSuites);
  console.log(`\nmodules: ${rows.length}; reached by nothing at all: ${none.length}${none.length ? ' — ' + none.map((r) => r.module).join(', ') : ''}`);
}
