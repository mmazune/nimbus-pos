// Check:reach on a small tree laid out like apps/web. Run: node --test tools/check-web-reach.test.mjs
// Each way of reaching a file is planted once (static, `@/`, index, `import()`, `export from`, CSS
// `@import`, a `.d.ts`), and so are the faults: a file nobody imports, a file named only in a comment,
// and an import that points at nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';

const SCRIPT = new URL('./check-web-reach.mjs', import.meta.url).pathname;

function tree(files) {
  const web = mkdtempSync(join(tmpdir(), 'k3-reach-'));
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(dirname(join(web, p)), { recursive: true });
    writeFileSync(join(web, p), body);
  }
  return web;
}
const run = (web) => spawnSync('node', [SCRIPT, '--root', web], { encoding: 'utf8' });

const GOOD = {
  'src/pages/_app.tsx': "import '@/styles/app.css';\nimport { Shell } from '@/components/shell';\nexport default Shell;\n",
  'src/pages/a.tsx': "import x from '../lib/x';\nconst L = () => import('@/lib/lazy');\nexport { y } from './../lib/y';\nexport default x;\n",
  'src/components/shell/index.ts': "export { Shell } from './Shell';\n",
  'src/components/shell/Shell.tsx': 'export const Shell = () => null;\n',
  'src/lib/x.ts': 'export default 1;\n',
  'src/lib/y.ts': 'export const y = 2;\n',
  'src/lib/lazy.ts': 'export default 3;\n',
  'src/styles/app.css': "@import './tokens.css';\n",
  'src/styles/tokens.css': ':root{}\n',
  'src/types/global.d.ts': 'declare const g: number;\n',
  'src/screens/README.md': 'a note, not code\n',
};

test('green when every file is reached, by every kind of import', () => {
  const r = run(tree(GOOD));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /2 pages, 10 files under src, 10 reached from a page; 0 unreachable/);
});

test('red on a planted file nobody imports', () => {
  const r = run(tree({ ...GOOD, 'src/components/Orphan.tsx': 'export const O = 1;\n' }));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /UNREACHABLE src\/components\/Orphan\.tsx/);
  assert.match(r.stdout, /1 unreachable/);
});

test('an import inside a comment does not count', () => {
  const r = run(
    tree({
      ...GOOD,
      'src/pages/b.tsx': "// import z from '../lib/z';\n/* import('../lib/z') */\nexport default 0;\n",
      'src/lib/z.ts': 'export default 4;\n',
    }),
  );
  assert.equal(r.status, 1);
  assert.match(r.stdout, /UNREACHABLE src\/lib\/z\.ts/);
});

test('red on an import that points at nothing', () => {
  const r = run(tree({ ...GOOD, 'src/pages/c.tsx': "import q from '@/lib/missing';\nexport default q;\n" }));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /BROKEN IMPORT src\/pages\/c\.tsx → @\/lib\/missing/);
});

test('a barrel is followed by name: a component nobody imports through it is red', () => {
  const r = run(
    tree({
      ...GOOD,
      'src/pages/d.tsx': "import { A } from '@/components/parts';\nexport default A;\n",
      'src/components/parts/index.ts': "export { A } from './A';\nexport { B } from './B';\nexport * from './more';\n",
      'src/components/parts/A.tsx': 'export const A = 1;\n',
      'src/components/parts/B.tsx': 'export const B = 2;\n',
      'src/components/parts/more/index.ts': "export { C } from './C';\n",
      'src/components/parts/more/C.tsx': 'export const C = 3;\n',
    }),
  );
  assert.equal(r.status, 1);
  assert.match(r.stdout, /UNREACHABLE src\/components\/parts\/B\.tsx/);
  assert.match(r.stdout, /UNREACHABLE src\/components\/parts\/more\/C\.tsx/);
  assert.doesNotMatch(r.stdout, /UNREACHABLE src\/components\/parts\/A\.tsx/);
});

test('a name passes through export * and a namespace import takes the whole barrel', () => {
  const r = run(
    tree({
      ...GOOD,
      'src/pages/d.tsx': "import { C } from '@/components/parts';\nimport * as all from '@/components/other';\nexport default [C, all];\n",
      'src/components/parts/index.ts': "export * from './more';\n",
      'src/components/parts/more/index.ts': "export { C } from './C';\n",
      'src/components/parts/more/C.tsx': 'export const C = 3;\n',
      'src/components/other/index.ts': "export { D } from './D';\n",
      'src/components/other/D.tsx': 'export const D = 4;\n',
    }),
  );
  assert.equal(r.status, 0, r.stdout);
});

test('red when there is nothing to walk', () => {
  const r = run(tree({ 'src/lib/x.ts': 'export default 1;\n' }));
  assert.equal(r.status, 1);
});

// S0 part 9: next.config.mjs `modularizeImports` sends a named import from a package to one of our files.
const CONFIG = 'const c = {\n  modularizeImports: {\n    "icons-pkg": {\n      transform: "@/lib/icons/{{member}}",\n      skipDefaultConversion: true,\n    },\n  },\n};\nexport default c;\n';

test('a file named by a modularizeImports rewrite is reached through the name imported from the package', () => {
  const r = run(
    tree({
      ...GOOD,
      'next.config.mjs': CONFIG,
      'src/pages/c.tsx': "import { Bell, type IconWeight } from 'icons-pkg';\nexport default Bell;\n",
      'src/lib/icons/Bell.ts': 'export const Bell = 1;\n',
    }),
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /0 unreachable/);
});

test('red on a rewritten file whose name nobody imports from the package', () => {
  const r = run(
    tree({
      ...GOOD,
      'next.config.mjs': CONFIG,
      'src/pages/c.tsx': "import { Bell } from 'icons-pkg';\nexport default Bell;\n",
      'src/lib/icons/Bell.ts': 'export const Bell = 1;\n',
      'src/lib/icons/Gear.ts': 'export const Gear = 2;\n',
    }),
  );
  assert.equal(r.status, 1);
  assert.match(r.stdout, /UNREACHABLE src\/lib\/icons\/Gear\.ts/);
});
