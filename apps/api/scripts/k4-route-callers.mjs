#!/usr/bin/env node
// K4 part 1: who calls each route of the modules named on the command line. Read-only.
//
//   node apps/api/scripts/k4-route-callers.mjs <module> [<module> ...] [--json]
//
// For every route of each module (controller prefix + method path, with its @Permissions keys):
//   pages      apps/web/src files with an `/api/...` literal that reaches the route AND that a page
//              under apps/web/src/pages reaches through imports (static, dynamic, `@/`, index files)
//   deadWeb    the same literal in a web file that no page reaches (dead code, K3 removes it)
//   apiSrc     files under apps/api/src outside the module that name the path (jobs, other modules)
//   e2e        apps/api/test files that call the route
//   browser    apps/web/e2e files that call the route
// and for the module as a whole: every file outside it that imports from it, with the names it
// imports, and every @Cron / @Interval / @OnEvent / @Process it carries (jobs and listeners).
//
// Limits, written down: a literal built at run time from a variable (`/api/reports/${path}`) is a
// template hole and matches one segment of any route of that shape; a caller outside the
// repository (a provider callback, the hotel system) cannot be seen. Both are read by hand in the
// report.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';

const ROOT = resolve(new URL('../../..', import.meta.url).pathname);
const MODS = join(ROOT, 'apps/api/src/modules');
const WEB = join(ROOT, 'apps/web/src');

function walk(dir, pred, out = []) {
  if (!existsSync(dir)) return out;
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
const rel = (p) => relative(ROOT, p);

// ── routes of a module, with their keys ──
const DEC = /@(Get|Post|Put|Patch|Delete|Sse|All)\(\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)?\s*\)/g;
function routesOf(m) {
  const out = [];
  for (const f of walk(join(MODS, m), (p) => p.endsWith('.controller.ts'))) {
    const src = stripComments(read(f));
    for (const part of src.split(/@Controller\(/).slice(1)) {
      const pm = /^\s*(?:'([^']*)'|"([^"]*)"|\{[^}]*path:\s*'([^']*)')?/.exec(part);
      const prefix = (pm && (pm[1] ?? pm[2] ?? pm[3])) || '';
      // class-level keys: a @Permissions before the first method decorator
      const firstDec = part.search(/@(Get|Post|Put|Patch|Delete|Sse|All)\(/);
      const head = firstDec >= 0 ? part.slice(0, firstDec) : part;
      const classKeys = [...(/@Permissions\(([^)]*)\)/.exec(head)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1]);
      const decs = [...part.matchAll(DEC)];
      decs.forEach((d, i) => {
        const sub = d[2] ?? d[3] ?? d[4] ?? '';
        const full = ('/' + [prefix, sub].filter(Boolean).join('/')).replace(/\/+/g, '/').replace(/\/$/, '') || '/';
        // the method's own decorators sit between the previous method's body and the next one
        const end = i + 1 < decs.length ? decs[i + 1].index : part.length;
        const block = part.slice(d.index, end);
        const own = /@Permissions\(([^)]*)\)/.exec(block);
        const keys = own ? [...own[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : classKeys;
        const publicRoute = /@Public\(\)/.test(block);
        out.push({ method: d[1].toUpperCase(), path: full, keys, public: publicRoute, file: rel(f) });
      });
    }
  }
  return out;
}
function toRegex(path) {
  const segs = path.split('/').filter(Boolean).map((s) => (s.startsWith(':') ? '[^/?#]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  return new RegExp('^/' + segs.join('/') + '(?:[/?#]|$)');
}
function literals(src) {
  const out = new Set();
  for (const q of src.matchAll(/(['"`])(\/api\/[^'"`\s]*)\1/g)) out.add(q[2]);
  for (const q of src.matchAll(/`(\/api\/[^`]*)`/g)) out.add(q[1]);
  return [...out].map((s) => s.replace(/^\/api/, '').replace(/\$\{[^}]*\}/g, 'X').replace(/X+/g, 'X'));
}

// ── web: which files a page reaches through imports ──
const webFiles = walk(WEB, (p) => /\.(tsx?|jsx?)$/.test(p));
const webSet = new Set(webFiles);
function resolveImport(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = join(WEB, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const c of [base, ...['.ts', '.tsx', '.js', '.jsx'].map((e) => base + e), ...['index.ts', 'index.tsx', 'index.js'].map((i) => join(base, i))])
    if (webSet.has(c)) return c;
  return null;
}
const reached = new Set();
const stack = walk(join(WEB, 'pages'), (p) => /\.(tsx?|jsx?)$/.test(p));
while (stack.length) {
  const f = stack.pop();
  if (reached.has(f)) continue;
  reached.add(f);
  const src = read(f);
  for (const im of src.matchAll(/(?:from\s+|import\s*\(\s*|import\s+|require\(\s*)['"]([^'"]+)['"]/g)) {
    const t = resolveImport(f, im[1]);
    if (t && !reached.has(t)) stack.push(t);
  }
}

const apiTests = walk(join(ROOT, 'apps/api/test'), (p) => /\.ts$/.test(p));
const browser = walk(join(ROOT, 'apps/web/e2e'), (p) => /\.(ts|js)$/.test(p));
const apiSrc = walk(join(ROOT, 'apps/api/src'), (p) => p.endsWith('.ts'));
const lit = new Map();
for (const f of [...webFiles, ...apiTests, ...browser]) lit.set(f, literals(stripComments(read(f))));
// supertest calls in api tests: .get('/api/x') is a literal too; also `${base}/x` forms are holes.

const wanted = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const result = [];
for (const m of wanted) {
  const routes = routesOf(m);
  const modDir = join(MODS, m) + '/';
  for (const r of routes) {
    const rx = toRegex(r.path);
    const hit = (files) => files.filter((f) => (lit.get(f) ?? []).some((l) => rx.test(l))).map(rel);
    const web = hit(webFiles);
    r.pages = web.filter((f) => reached.has(join(ROOT, f)));
    r.deadWeb = web.filter((f) => !reached.has(join(ROOT, f)));
    r.e2e = hit(apiTests);
    r.browser = hit(browser);
    const bare = r.path.replace(/\/:[^/]+/g, '/');
    r.apiSrc = apiSrc
      .filter((f) => !f.startsWith(modDir))
      .filter((f) => {
        const s = stripComments(read(f));
        return r.path.length > 3 && s.includes(`'${r.path}`) || s.includes(`'/api${r.path}`);
      })
      .map(rel);
    void bare;
  }
  // importers and the names they take
  const importers = [];
  for (const f of apiSrc.filter((p) => !p.startsWith(modDir))) {
    const src = read(f);
    for (const im of src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+'([^']+)'/g)) {
      const target = resolve(dirname(f), im[2]);
      if (target.startsWith(modDir) || target + '/' === modDir) importers.push({ file: rel(f), names: im[1].split(',').map((s) => s.trim()).filter(Boolean), from: im[2] });
    }
  }
  const jobs = [];
  for (const f of walk(join(MODS, m), (p) => p.endsWith('.ts') && !p.endsWith('.spec.ts'))) {
    const src = stripComments(read(f));
    for (const j of src.matchAll(/@(Cron|Interval|Timeout|OnEvent|Process|Processor)\(([^)]*)\)/g)) jobs.push(`${rel(f)}: @${j[1]}(${j[2].trim()})`);
  }
  result.push({ module: m, routes, importers, jobs });
}

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
} else {
  for (const r of result) {
    console.log(`\n## ${r.module}: ${r.routes.length} routes`);
    console.log(`importers outside the module (${r.importers.length}):`);
    for (const i of r.importers) console.log(`  ${i.file}  { ${i.names.join(', ')} }  from ${i.from}`);
    console.log(`jobs and listeners (${r.jobs.length}):`);
    for (const j of r.jobs) console.log(`  ${j}`);
    console.log('| method | path | keys | pages reach | dead web | api src | e2e | browser |');
    console.log('|---|---|---|---|---|---|---|---|');
    for (const x of r.routes)
      console.log(`| ${x.method} | ${x.path} | ${x.public ? 'public' : x.keys.join(' + ') || '(none)'} | ${x.pages.join(', ') || '—'} | ${x.deadWeb.length} | ${x.apiSrc.join(', ') || '—'} | ${x.e2e.map((f) => f.replace('apps/api/test/', '')).join(', ') || '—'} | ${x.browser.length} |`);
  }
  console.log(`\nweb files reached from pages: ${reached.size} of ${webFiles.length}`);
}
