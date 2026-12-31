#!/usr/bin/env node
// check:register — T17 Done-when 7. Two rules, each counted and each fails on its own:
//
//  1. No page adds up money itself. The files that answer a figure page (the dashboards and the KPI
//     snapshots, the owner's live feed, the digest, day close, the report book and its exports) may
//     not sum, average or reduce money: their figures come from the register (apps/api/src/measures).
//     A line that must still add something up (a single till's paid-in, which no measure keeps; a
//     count of things that are not money) carries `register-exempt: <why>` on that line or the line
//     before it, and is listed. The register itself is not scanned.
//  2. No working timer in the API outside the clock: setInterval, setTimeout, @Cron, @Interval,
//     @Timeout, CronJob. The allowed ones are named below with their reason; a stale entry fails.
//
// Exits 1 on a hit, a stale allow entry, a missing file, or 0 files scanned.

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => relative(ROOT, p).split(sep).join('/');

const PAGES = [
  'apps/api/src/modules/dashboards/dashboards.service.ts',
  'apps/api/src/modules/alerts/owner-live.service.ts',
  'apps/api/src/modules/alerts/digest.service.ts',
  'apps/api/src/modules/day-close/day-close.service.ts',
  'apps/api/src/modules/stock/report-book.service.ts',
];

// What adding up looks like: Prisma's aggregates, SQL sums and averages, and reduce with add or +.
const MONEY_SUM = [
  { id: 'prisma-sum', re: /_sum\s*:|_avg\s*:/ },
  { id: 'sql-sum', re: /\b(?:sum|SUM|avg|AVG)\s*\(/ },
  { id: 'reduce-add', re: /\.reduce\s*\(.*(?:\.add\(|\+)/ },
  { id: 'sum-helper', re: /(?<![\w.])sum\s*\(/ },
  { id: 'decimal-add', re: /\.add\(\s*(?:new (?:Prisma\.)?Decimal\(|sum\(|[\w.]+\.(?:amount|value|subtotal|total)\b)/ },
];

const TIMERS = /setInterval\s*\(|setTimeout\s*\(|@Cron\s*\(|@Interval\s*\(|@Timeout\s*\(|\bCronJob\b/;
const TIMER_ALLOW = [
  {
    path: 'apps/api/src/modules/jobs/jobs.service.ts',
    has: 'this.beat = setInterval(',
    why: 'the clock itself: its beat asks the database what is due (T17 part 1)',
  },
  {
    path: 'apps/api/src/modules/orders/orders.service.ts',
    has: 'const timer = setTimeout(',
    why: 'the 5-second undo of a fire on the kitchen screen; it moves nothing if the server stops (the prompt allows it)',
  },
  {
    path: 'apps/api/src/common/prisma/prisma.service.ts',
    has: 'setTimeout(r, 3000)',
    why: 'a pause between tries to reach the database at start-up, not a timer that does work',
  },
  {
    path: 'apps/api/src/modules/outbox/mail-sender.ts',
    has: 'setTimeout(() => ctl.abort(), this.timeoutMs)',
    why: "the time limit of one call to the mail provider, inside the outbox's own run",
  },
  {
    path: 'apps/api/src/modules/reliability/idempotency.service.ts',
    has: 'setTimeout(r, 100)',
    why: 'a short wait before reading a key another request is still writing',
  },
];

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if (p.endsWith('.ts') && !p.endsWith('.spec.ts')) out.push(p);
  }
  return out;
}

let failed = false;
const fail = (msg) => {
  failed = true;
  console.error(`check:register: ${msg}`);
};

// 1. Pages
let scanned = 0;
const exempt = [];
for (const f of PAGES) {
  const p = join(ROOT, f);
  if (!existsSync(p)) {
    fail(`missing page file ${f}`);
    continue;
  }
  scanned++;
  const lines = readFileSync(p, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, '');
    if (/^\s*(\*|\/\*)/.test(line)) return; // a comment line
    for (const pat of MONEY_SUM) {
      if (!pat.re.test(code)) continue;
      // The reason sits on the line itself or on one of the three lines above it (one field).
      const near = [line, lines[i - 1], lines[i - 2], lines[i - 3]].filter((x) => x != null);
      const why = near
        .map((x) => x.match(/register-exempt:\s*(.+?)\s*(?:\*\/)?$/))
        .find(Boolean);
      if (why) exempt.push(`${f}:${i + 1} ${why[1].trim()}`);
      else fail(`${f}:${i + 1} adds up money outside the register (${pat.id}): ${line.trim()}`);
      break;
    }
  });
}
if (scanned === 0) fail('0 page files scanned');

// 2. Timers
const files = walk(join(ROOT, 'apps/api/src'), []);
if (files.length === 0) fail('0 API files scanned');
const used = new Set();
let timers = 0;
for (const p of files) {
  const f = rel(p);
  readFileSync(p, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (!TIMERS.test(line.replace(/\/\/.*$/, ''))) return;
      timers++;
      const a = TIMER_ALLOW.find((x) => x.path === f && line.includes(x.has));
      if (a) used.add(a);
      else fail(`${f}:${i + 1} a working timer outside the clock: ${line.trim()}`);
    });
}
for (const a of TIMER_ALLOW) if (!used.has(a)) fail(`stale timer allow entry: ${a.path} (${a.has})`);

console.log(
  `check:register: ${scanned} page files, ${exempt.length} lines exempt with a reason; ` +
    `${files.length} API files, ${timers} timers, ${used.size} allowed with a reason`,
);
for (const e of exempt) console.log(`  exempt ${e}`);
if (failed) process.exit(1);
