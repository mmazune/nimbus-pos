#!/usr/bin/env node
// K3 part 1: the walk. Every file under apps/web/src must be reached from a page.
//
// Starts from every file in apps/web/src/pages (each one is a route, `_app` and the kit gallery included)
// and follows what each file imports: `import … from`, `import '…'`, `export … from`, `import()`,
// `require()`, the `@/` alias (apps/web/tsconfig.json), `index` files, and `@import` inside CSS. A file
// nobody reaches is printed and the check is red (exit 1). Read-only; it removes nothing.
//
//   node tools/check-web-reach.mjs            the check (`pnpm check:reach`)
//   node tools/check-web-reach.mjs --list     also print every reached file
//   node tools/check-web-reach.mjs --root <dir>   walk another tree laid out like apps/web (the test)
//
// Imports are read by TypeScript's own pre-processor (ts.preProcessFile), so an import inside a comment
// or a string does not count, and `import()` does. A file kept for a reason other than a page (none
// today) would go in tools/check-web-reach.allow.json as { "path": "reason" }, and is printed with it.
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
function resolveFile(base) {
  if (isFile(base)) return base;
  for (const e of EXT) if (isFile(base + e)) return base + e;
  if (existsSync(base) && statSync(base).isDirectory()) {
    for (const e of EXT) if (isFile(join(base, 'index' + e))) return join(base, 'index' + e);
  }
  return null;
}

function specifiers(file, src) {
  if (file.endsWith('.css')) {
    const out = [];
    const re = /@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)['"]?/g;
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '');
    let m;
    while ((m = re.exec(clean))) out.push(m[1]);
    return out;
  }
  if (!CODE.test(file)) return [];
  const info = ts.preProcessFile(src, true, true);
  return info.importedFiles.map((f) => f.fileName).concat(info.referencedFiles.map((f) => './' + f.fileName));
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
const broken = [];
function reach(starts, seen) {
  const stack = [...starts];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const s of specifiers(f, readFileSync(f, 'utf8'))) {
      const t = target(f, s);
      if (t) {
        if (t.startsWith(SRC + '/') && !seen.has(t)) stack.push(t);
      } else if (s.startsWith('.') || s.startsWith('@/')) {
        broken.push(`${relative(WEB, f)} → ${s}`);
      }
    }
  }
  return seen;
}
const seen = reach(roots, new Set());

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
  for (const f of reach([p], new Set(seen))) if (!seen.has(f) && !keptBy.has(f)) keptBy.set(f, relative(WEB, p));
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
    `${broken.length} broken imports, ${stale.length} stale allow entries`,
);
if (stale.length) process.exitCode = 1;
if (all.length === 0 || pages.length === 0) {
  console.log('check:reach: RED, nothing was walked');
  process.exit(1);
}
process.exit(red.length || broken.length || stale.length ? 1 : 0);
