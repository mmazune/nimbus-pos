#!/usr/bin/env node
// check:repo — K12 (26 Dec 2026). Keeps the repository light and the agent memory to one file.
//
// Scans every file git would commit: tracked files plus untracked files that are not ignored
// (`git ls-files --cached --others --exclude-standard`), so a fault is caught before it is added.
// Exits 1 on:
//   big-file       a file over 1 MB outside design/
//   root-file      a file at the repository root that is not on ROOT_ALLOW below
//   memory-file    an agent memory file other than the root CLAUDE.md (AGENTS.md, CODEX.md,
//                  GEMINI.md, .cursorrules, copilot-instructions.md, CLAUDE.local.md, or a
//                  CLAUDE.md anywhere but the root, .claude/CLAUDE.md included)
//   claude-length  the root CLAUDE.md over 200 lines, or missing
//   lint-fix       a package.json `lint*` script that rewrites files (`--fix`, `--write`): lint
//                  reads, it never edits files nobody touched (T15 phase 2b (d))
// Also fails when git cannot list the files or 0 files were listed.
// A new root file or a big file is a decision: add it to the list below in the same change,
// with the reason in the commit message.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BYTES = 1024 * 1024;
const MAX_CLAUDE_LINES = 200;
const BIG_FILE_FREE = ['design/'];
const ROOT_ALLOW = new Set([
  '.editorconfig',
  '.env.example',
  '.gitignore',
  '.loadmaster.toml',
  'ARCHITECTURE.md',
  'CLAUDE.md',
  'PRODUCT.md',
  'README.md',
  'ROADMAP.md',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'prettier.config.cjs',
  'tsconfig.base.json',
  'turbo.json',
]);
const MEMORY_NAMES = new Set([
  'AGENTS.md',
  'CODEX.md',
  'GEMINI.md',
  '.cursorrules',
  'copilot-instructions.md',
  'CLAUDE.local.md',
  'CLAUDE.md',
]);

let listed;
try {
  listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
} catch (err) {
  console.error(`check:repo cannot list files: ${err.message}`);
  process.exit(1);
}
const files = [...new Set(listed.split('\0').filter(Boolean))].filter((f) => existsSync(join(ROOT, f)));
if (files.length === 0) {
  console.error('check:repo listed 0 files');
  process.exit(1);
}

const fail = [];
for (const file of files) {
  const name = basename(file);
  const atRoot = !file.includes('/');
  if (atRoot && !ROOT_ALLOW.has(file)) fail.push({ rule: 'root-file', file, why: 'not on the root allow-list' });
  if (MEMORY_NAMES.has(name) && file !== 'CLAUDE.md') {
    fail.push({ rule: 'memory-file', file, why: 'a second agent memory file; the root CLAUDE.md is the only one' });
  }
  if (name === 'package.json' && !file.includes('node_modules/')) {
    let scripts = {};
    try {
      scripts = JSON.parse(readFileSync(join(ROOT, file), 'utf8')).scripts ?? {};
    } catch {
      /* an unreadable package.json is someone else's red */
    }
    for (const [key, cmd] of Object.entries(scripts)) {
      if (/^lint/.test(key) && /(^|\s)--(fix|write)\b/.test(String(cmd))) {
        fail.push({ rule: 'lint-fix', file, why: `script "${key}" rewrites files: ${cmd}` });
      }
    }
  }
  if (!BIG_FILE_FREE.some((prefix) => file.startsWith(prefix))) {
    const size = statSync(join(ROOT, file)).size;
    if (size > MAX_BYTES) fail.push({ rule: 'big-file', file, why: `${(size / MAX_BYTES).toFixed(1)} MB, over 1 MB` });
  }
}

const claude = join(ROOT, 'CLAUDE.md');
if (!existsSync(claude)) {
  fail.push({ rule: 'claude-length', file: 'CLAUDE.md', why: 'missing' });
} else {
  const lines = readFileSync(claude, 'utf8').split('\n');
  const count = lines[lines.length - 1] === '' ? lines.length - 1 : lines.length;
  if (count > MAX_CLAUDE_LINES) {
    fail.push({ rule: 'claude-length', file: 'CLAUDE.md', why: `${count} lines, over ${MAX_CLAUDE_LINES}` });
  }
}

if (fail.length) {
  for (const f of fail) console.error(`${f.rule}  ${f.file}  (${f.why})`);
  console.error(`check:repo red: ${fail.length} problem(s) in ${files.length} files`);
  process.exit(1);
}
console.log(`check:repo green: ${files.length} files`);
