#!/usr/bin/env node
// The walk. Every file under apps/web/src must be reached from a page.
// Starts from every file in apps/web/src/pages (each one is a route, `_app` and the kit gallery included)
// and follows what each file imports: `import … from`, `import '…'`, `export … from`, `import()`,
// `require()`, the `@/` alias (apps/web/tsconfig.json), `index` files, and `@import` inside CSS. A file
// nobody reaches is printed and the check is red (exit 1). Read-only; it removes nothing.
//   node tools/check-web-reach.mjs            the check (`pnpm check:reach`)
//   node tools/check-web-reach.mjs --list     also print every reached file
//   node tools/check-web-reach.mjs --root <dir>   walk another tree laid out like apps/web (the test)
// Imports are read from TypeScript's own syntax tree, so an import inside a comment or a string does not
// count, and `import()` does. An `index` file that only re-exports (a barrel) is followed by name: what it
// lists is reached only if someone imports that name through it. A file kept for a reason other than a
// page goes in tools/check-web-reach.allow.json as { "path": "reason" } and is printed with its reason.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2);
const rootArg = args.indexOf('--root');
const WEB = rootArg >= 0 ? resolve(args[rootArg + 1]) : join(ROOT, 'apps/web');
const SRC = join(WEB, 'src');
const PAGES = join(SRC, 'pages');
const LIST = args.includes('--list');

const ts = createRequire(join(ROOT, 'package.json'))('typescript');

const EXT = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css', '.json'];
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n.startsWith('.')) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const isFile = (p) => existsSync(p) && statSync(p).isFile();

// `modularizeImports` in next.config.mjs rewrites a named import from a package to one of our files
// (S0 part 9: `@phosphor-icons/react` → `@/lib/phosphor-lite/<Name>`). Such a file is reached when a
// name is imported from the package. Read from the config's text: package → transform.
const REWRITES = new Map();
{
  const cfg = join(WEB, 'next.config.mjs');
  const text = isFile(cfg) ? readFileSync(cfg, 'utf8') : '';
  const block = text.match(/modularizeImports\s*:\s*\{([\s\S]*?)\n\s*\},?\n\s*\}/);
  const re = /["']([^"']+)["']\s*:\s*\{\s*transform\s*:\s*["']([^"']+)["']/g;
  let m;
  while (block && (m = re.exec(block[1]))) REWRITES.set(m[1], m[2]);
}

function resolveFile(base) {
  if (isFile(base)) return base;
  for (const e of EXT) if (isFile(base + e)) return base + e;
  if (existsSync(base) && statSync(base).isDirectory()) {
    for (const e of EXT) if (isFile(join(base, 'index' + e))) return join(base, 'index' + e);
  }
  return null;
}

// What a file asks of other files: { spec, names } where names is a Set of the names it takes, or ALL.
// A barrel (an index file that only re-exports) is followed by name: a file it lists is reached only when
// someone imports that file's name through it, so a component nobody imports cannot hide behind one.
const ALL = '*';
const parsed = new Map();
function parse(file) {
  if (parsed.has(file)) return parsed.get(file);
  const src = readFileSync(file, 'utf8');
  const out = { edges: [], barrel: null };
  if (file.endsWith('.css')) {
    const re = /@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)['"]?/g;
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '');
    let m;
    while ((m = re.exec(clean))) out.edges.push({ spec: m[1], names: ALL });
  } else if (CODE.test(file)) {
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const isStr = (n) => n && ts.isStringLiteralLike(n);
    const reexports = [];
    let onlyReexports = sf.statements.length > 0;
    for (const st of sf.statements) {
      if (ts.isImportDeclaration(st) && isStr(st.moduleSpecifier)) {
        const c = st.importClause;
        let names = ALL;
        if (c && !(c.namedBindings && ts.isNamespaceImport(c.namedBindings))) {
          names = new Set();
          if (c.name) names.add('default');
          if (c.namedBindings) for (const e of c.namedBindings.elements) names.add((e.propertyName ?? e.name).text);
        }
        out.edges.push({ spec: st.moduleSpecifier.text, names });
        onlyReexports = false;
      } else if (ts.isExportDeclaration(st) && isStr(st.moduleSpecifier)) {
        const spec = st.moduleSpecifier.text;
        if (!st.exportClause) reexports.push({ spec, from: ALL, as: ALL });
        else if (ts.isNamespaceExport(st.exportClause)) reexports.push({ spec, from: ALL, as: st.exportClause.name.text });
        else for (const e of st.exportClause.elements) reexports.push({ spec, from: (e.propertyName ?? e.name).text, as: e.name.text });
      } else if (ts.isImportEqualsDeclaration(st) && ts.isExternalModuleReference(st.moduleReference) && isStr(st.moduleReference.expression)) {
        out.edges.push({ spec: st.moduleReference.expression.text, names: ALL });
        onlyReexports = false;
      } else {
        onlyReexports = false;
      }
    }
    // import('…') and require('…') anywhere in the file take the whole module.
    const visit = (n) => {
      if (ts.isCallExpression(n) && n.arguments.length && isStr(n.arguments[0])) {
        if (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require')) {
          out.edges.push({ spec: n.arguments[0].text, names: ALL });
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
    if (onlyReexports && /\/index\.(ts|tsx|js|jsx|mjs)$/.test(file)) out.barrel = reexports;
    else for (const r of reexports) out.edges.push({ spec: r.spec, names: r.from === ALL ? ALL : new Set([r.from]) });
  }
  parsed.set(file, out);
  return out;
}

function target(from, spec) {
  if (spec.startsWith('@/')) return resolveFile(join(SRC, spec.slice(2)));
  if (spec.startsWith('.')) return resolveFile(resolve(dirname(from), spec));
  return null; // a package, not a file of ours
}

// Code, CSS and JSON only: a README beside the screens is a note to people, not a file the app loads.
const all = walk(SRC).filter((p) => EXT.some((e) => p.endsWith(e)));
const pages = all.filter((p) => p.startsWith(PAGES + '/'));
// TypeScript reads every .d.ts in the project without an import; they are roots too.
const roots = pages.concat(all.filter((p) => p.endsWith('.d.ts')));
const broken = new Set();
// Returns the set of files reached from `starts`. A barrel is entered once per name asked of it.
function reach(starts) {
  const asked = new Map(); // file → Set of names already followed, or ALL
  const stack = starts.map((f) => [f, ALL]);
  const go = (from, spec, names) => {
    const rewrite = REWRITES.get(spec);
    if (rewrite && names !== ALL) {
      // each name to its own file; a name with no file is a type (erased before the rewrite)
      for (const n of names) {
        const t = target(from, rewrite.replace('{{member}}', n));
        if (t && t.startsWith(SRC + '/')) stack.push([t, ALL]);
      }
      return;
    }
    const t = target(from, spec);
    if (t) {
      if (t.startsWith(SRC + '/')) stack.push([t, names]);
    } else if (spec.startsWith('.') || spec.startsWith('@/')) {
      broken.add(`${relative(WEB, from)} → ${spec}`);
    }
  };
  while (stack.length) {
    const [f, names] = stack.pop();
    const before = asked.get(f);
    if (before === ALL) continue;
    const { edges, barrel } = parse(f);
    if (!barrel) {
      if (before) continue; // an ordinary file is followed whole, once
      asked.set(f, ALL);
      for (const e of edges) go(f, e.spec, e.names);
      continue;
    }
    // A barrel: follow only the names asked for that were not followed before.
    let fresh;
    if (names === ALL) {
      fresh = ALL;
      asked.set(f, ALL);
    } else {
      const had = before ?? new Set();
      fresh = [...names].filter((n) => !had.has(n));
      if (before && fresh.length === 0) continue;
      for (const n of fresh) had.add(n);
      asked.set(f, had);
    }
    for (const r of barrel) {
      if (fresh === ALL) go(f, r.spec, ALL);
      else if (r.as === ALL) go(f, r.spec, new Set(fresh)); // export * passes the names on
      else if (fresh.includes(r.as)) go(f, r.spec, r.from === ALL ? ALL : new Set([r.from]));
    }
  }
  return new Set(asked.keys());
}
const seen = reach(roots);

// A file kept for something other than a page (a script a report still names) is a root of its own,
// with its reason. A stale entry (gone, or reached from a page anyway) is red, so the list stays true.
const allowFile = join(ROOT, 'tools/check-web-reach.allow.json');
const allow = rootArg < 0 && isFile(allowFile) ? JSON.parse(readFileSync(allowFile, 'utf8')) : {};
const stale = [];
const keptRoots = [];
for (const [rel, why] of Object.entries(allow)) {
  const p = join(WEB, rel);
  if (!isFile(p) || seen.has(p)) stale.push(`${rel} (${!isFile(p) ? 'no such file' : 'a page reaches it'})`);
  else keptRoots.push([p, why]);
}
const keptBy = new Map();
for (const [p, why] of keptRoots) {
  console.log(`kept    ${relative(WEB, p)}: ${why}`);
  for (const f of reach([p])) if (!seen.has(f) && !keptBy.has(f)) keptBy.set(f, relative(WEB, p));
}
const red = all.filter((p) => !seen.has(p) && !keptBy.has(p));
// Lines as `wc -l` counts them (newline characters).
const lines = (ps) => ps.reduce((n, p) => n + (readFileSync(p, 'utf8').match(/\n/g) || []).length, 0);

if (LIST) for (const p of [...seen].sort()) console.log('reached ' + relative(WEB, p));
for (const [p, by] of keptBy) if (relative(WEB, p) !== by) console.log(`kept    ${relative(WEB, p)}: imported by ${by}`);
for (const s of stale) console.log(`STALE ALLOW ${s}`);
for (const p of red.sort()) console.log(`UNREACHABLE ${relative(WEB, p)}`);
for (const b of broken) console.log(`BROKEN IMPORT ${b}`);
console.log(
  `check:reach: ${pages.length} pages, ${all.length} files under src, ${seen.size} reached from a page; ` +
    `${red.length} unreachable (${lines(red)} lines), ${keptBy.size} kept with a reason (${lines([...keptBy.keys()])} lines), ` +
    `${broken.size} broken imports, ${stale.length} stale allow entries`,
);
if (stale.length) process.exitCode = 1;

// S0 part 6: the app opens without a server. Three rules over every code file under src, comments
// stripped (so a comment that names one does not count):
//   [server-page] a page asks a server to make it: getServerSideProps, getInitialProps, or an API route
//                 under pages/api; and next.config must keep output: "export".
//   [fetch]       fetch( anywhere but lib/api/client.ts, the one door to the API (and the small file).
//   [timer]       refetchInterval or setInterval anywhere but lib/api/live.ts, the one live door.
const PLAIN_DOORS = { fetch: 'src/lib/api/client.ts', timer: 'src/lib/api/live.ts' };
const uncomment = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const plain = [];
let plainFiles = 0;
for (const p of all.filter((x) => CODE.test(x))) {
  const rel = relative(WEB, p);
  const src = uncomment(readFileSync(p, 'utf8'));
  plainFiles++;
  src.split('\n').forEach((line, i) => {
    const at = `${rel}:${i + 1}`;
    if (rel.startsWith('src/pages/') && /\b(getServerSideProps|getInitialProps)\b/.test(line)) plain.push(`[server-page] ${at} ${line.trim()}`);
    if (rel !== PLAIN_DOORS.fetch && /(^|[^.\w])fetch\s*\(/.test(line)) plain.push(`[fetch] ${at} ${line.trim()}`);
    if (rel !== PLAIN_DOORS.timer && /\b(refetchInterval|setInterval)\b/.test(line)) plain.push(`[timer] ${at} ${line.trim()}`);
  });
  if (rel.startsWith('src/pages/api/')) plain.push(`[server-page] ${rel} is an API route`);
}
const nextConfig = ['next.config.mjs', 'next.config.js'].map((n) => join(WEB, n)).find(isFile);
if (rootArg < 0 && (!nextConfig || !/output:\s*["']export["']/.test(uncomment(readFileSync(nextConfig, 'utf8'))))) {
  plain.push('[server-page] next.config does not say output: "export"');
}
for (const h of plain) console.log(`PLAIN ${h}`);
console.log(`check:plain: ${plainFiles} code files read; ${plain.length} hits (server-page, fetch, timer)`);
if (plain.length) process.exitCode = 1;

if (all.length === 0 || pages.length === 0) {
  console.log('check:reach: RED, nothing was walked');
  process.exit(1);
}
process.exit(red.length || broken.size || stale.length || plain.length ? 1 : 0);
