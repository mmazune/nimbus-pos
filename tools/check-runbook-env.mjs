#!/usr/bin/env node
// T15 phase 3: docs/deploy/RUNBOOK.md names every setting the code reads, and holds no value.
// Names are collected from: the API's sources (process.env.X, env.X, config.get('X')), the Prisma
// schema (env("X")), the db package's loaders, deploy/compose.yml (${X}) and deploy/backup.sh,
// and the web app (process.env.NEXT_PUBLIC_X). Every one must appear in the runbook in backticks.
// Then the runbook is passed through the secret scan (tools/check-secrets.mjs).
//   node tools/check-runbook-env.mjs [--runbook path]   exit 0 green, 1 with the missing names
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { scanText } from './check-secrets.mjs';

const arg = process.argv.indexOf('--runbook');
const runbookPath = arg > 0 ? process.argv[arg + 1] : 'docs/deploy/RUNBOOK.md';
// names that are not deployment settings: the platform's own, and test-only switches
const IGNORE = new Set(['CI', 'HOME', 'PATH', 'TZ', 'JEST_WORKER_ID', 'DEMO_VENUE_ENV_PROBE']);

const files = (globs) =>
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', ...globs], { encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !/\.spec\.ts$|\.e2e-spec\.ts$|\.test\.m?js$/.test(f));

const found = new Map(); // name -> first file
const add = (name, file) => {
  if (!IGNORE.has(name) && !found.has(name)) found.set(name, file);
};
const scan = (list, patterns) => {
  for (const f of list) {
    let text;
    try {
      text = readFileSync(f, 'utf8');
    } catch {
      continue;
    }
    for (const re of patterns) for (const m of text.matchAll(re)) add(m[1], f);
  }
};

const CODE = [
  /process\.env\.([A-Z][A-Z0-9_]{2,})/g,
  /process\.env\[['"]([A-Z][A-Z0-9_]{2,})['"]\]/g,
  /\benv\.([A-Z][A-Z0-9_]{2,})/g,
  /config(?:Service)?\.get(?:<[^>]*>)?\(\s*['"]([A-Z][A-Z0-9_]{2,})['"]/g,
];
scan(files(['apps/api/src/**/*.ts']), CODE);
scan(files(['packages/db/prisma/*.ts', 'packages/db/demo-venue/*.ts']), CODE);
// the datasource (and so every env("…") the schema reads) is in schema.prisma; the models are
// in prisma/models/ and are read too, so a setting moved there is still found
const schemaFiles = files(['packages/db/prisma/schema.prisma', 'packages/db/prisma/models/*.prisma']);
if (!schemaFiles.includes('packages/db/prisma/schema.prisma')) {
  console.error('check:runbook-env: packages/db/prisma/schema.prisma not found');
  process.exit(1);
}
scan(schemaFiles, [/env\("([A-Z][A-Z0-9_]+)"\)/g]);
scan(files(['deploy/compose.yml']), [/\$\{([A-Z][A-Z0-9_]+)/g]);
scan(files(['deploy/backup.sh']), [/\$\{([A-Z][A-Z0-9_]+)[:}]/g]);
scan(files(['apps/web/src/**/*.ts', 'apps/web/src/**/*.tsx']), [/process\.env\.(NEXT_PUBLIC_[A-Z0-9_]+)/g]);

const runbook = readFileSync(runbookPath, 'utf8');
const missing = [...found].filter(([name]) => !runbook.includes('`' + name + '`') && !new RegExp('`[^`]*\\b' + name + '\\b[^`]*`').test(runbook));
const values = scanText(runbook, runbookPath);

if (!found.size) {
  console.error('check:runbook-env: found no settings in the code at all (the collector is broken)');
  process.exit(1);
}
for (const [name, file] of missing) console.error(`missing from ${runbookPath}: ${name} (read in ${file})`);
for (const v of values) console.error(`a value in ${runbookPath}:${v.line}: ${v.rule}`);
if (missing.length || values.length) process.exit(1);
console.log(`check:runbook-env green: ${found.size} settings named in ${runbookPath}, no value in it`);
