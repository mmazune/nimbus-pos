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
//     @Timeout, CronJob, rxjs interval(n) and timer(n). The allowed ones are named below with their reason; a stale entry fails.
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

// 1b. Every other API file (the register in apps/api/src/measures aside) that aggregates (Prisma
// `_sum`/`_avg`, SQL `SUM(`/`AVG(`) is named here with why it is not a page of part 6, or with the
// run that moves it. A new file that adds up money fails until it reads the register or is named
// here; an entry whose file no longer aggregates fails as stale (T17-D34).
const OUTSIDE = [
  { path: 'apps/api/src/modules/franchise-analytics/franchise-analytics.service.ts', why: 'the group pages (all branches, compare): not a page of part 6; moved to the register by T51, all branches and one branch' },
  { path: 'apps/api/src/modules/franchise/franchise.service.ts', why: 'the group overview (budgets, stock across branches): T51, as above' },
  { path: 'apps/api/src/modules/books/books-read.service.ts', why: 'the books: balances are sums of posted lines by rule (L1); the ledger is its own register, checked each night by books.nightly-check' },
  { path: 'apps/api/src/modules/books/journal-door.ts', why: 'an entry must balance: debits = credits of one entry before it posts (a write rule)' },
  { path: 'apps/api/src/modules/books/books-journals.service.ts', why: 'an entry must balance before it posts (a write rule)' },
  { path: 'apps/api/src/common/money/bill.ts', why: 'the bill function: adds up one bill as it is written; the register reads what it wrote' },
  { path: 'apps/api/src/common/money/refund-shares.ts', why: 'T19 0b: what of one bill line already went back, to share a refund over that bill (a write rule, under the order lock)' },
  { path: 'apps/api/src/common/auth/limits.ts', why: 'T19 part 4: what one person has used of an evening limit, read under the lock before the next act (a write rule, not a figure of the evening)' },
  { path: 'apps/api/src/modules/rights/may.service.ts', why: 'T19 part 8: "May I?" says how much of her own evening limit is left to one person (her own limit, not a figure of the evening)' },
  { path: 'apps/api/src/modules/money-capture/money-capture.service.ts', why: "one bill's give-back and reopen: what that bill has paid (a write rule)" },
  { path: 'apps/api/src/modules/money-exceptions/money-exceptions.service.ts', why: 'a waiting payment never takes more than its bill has left (a write rule)' },
  { path: 'apps/api/src/modules/orders/orders.service.ts', why: 'a bill closes itself when what is paid covers it (a write rule)' },
  { path: 'apps/api/src/modules/receipts/receipts.service.ts', why: "one receipt's VAT by rate, from that bill's own lines (the printed paper)" },
  { path: 'apps/api/src/modules/accounts-payable/accounts-payable.service.ts', why: 'what is owed to suppliers: procurement, not a figure of the evening (L-runs)' },
  { path: 'apps/api/src/modules/bank-rec/bank-rec.service.ts', why: 'a bank statement matched to the books: the books, not the evening' },
  { path: 'apps/api/src/modules/budget/budget.service.ts', why: 'budgets: planned amounts, not facts of the evening' },
  { path: 'apps/api/src/modules/budget/forecast.service.ts', why: 'a forecast from budgets and past months: not a figure of the evening' },
  { path: 'apps/api/src/modules/stock/stores.service.ts', why: 'stock quantities on hand and usage: counts of stock, the stock run owns them' },
  { path: 'apps/api/src/modules/stock/bar-and-store.service.ts', why: 'T16B: the book of crates: crates and deposits held by brewery, counted from its own moves (a count and a deposit, not a figure of the evening)' },
  { path: 'apps/api/src/modules/stock/stock.service.ts', why: 'what a sale already put back into stock (a write rule)' },
  { path: 'apps/api/src/modules/inventory/inventory.service.ts', why: 'stock quantities remaining: counts, not money' },
  { path: 'apps/api/src/modules/alerts/source-signal.service.ts', why: 'stock remaining for a low-stock alert: a count, not money' },
  { path: 'apps/api/src/modules/menu/menu-workspace.service.ts', why: "units sold per item to rank the menu workspace: a count, not money" },
  { path: 'apps/api/src/modules/events/events.service.ts', why: 'seats of an event: a count, not money' },
  { path: 'apps/api/src/modules/day-close/days.service.ts', why: 'T21A part 8 (D19): what the system holds by MTN and by Airtel for one day, set beside the house read after it is taken blind; the register keeps no per-network figure' },
  { path: 'apps/api/src/modules/hms-integration/hms-integration.service.ts', why: "a sales feed for the hotel's system, outside the app; moved when the HMS link is rebuilt (not a page of part 6)" },
];

// What adding up looks like: Prisma's aggregates, SQL sums and averages, and reduce with add or +.
const MONEY_SUM = [
  { id: 'prisma-sum', re: /_sum\s*:|_avg\s*:/ },
  { id: 'sql-sum', re: /\b(?:sum|SUM|avg|AVG)\s*\(/ },
  { id: 'reduce-add', re: /\.reduce\s*\(.*(?:\.add\(|\+)/ },
  { id: 'sum-helper', re: /(?<![\w.])sum\s*\(/ },
  { id: 'decimal-add', re: /\.add\(\s*(?:new (?:Prisma\.)?Decimal\(|sum\(|[\w.]+\.(?:amount|value|subtotal|total)\b)/ },
];

// rxjs `interval(` and `timer(` count too (a stream that ticks is a timer).
const TIMERS =
  /setInterval\s*\(|setTimeout\s*\(|@Cron\s*\(|@Interval\s*\(|@Timeout\s*\(|\bCronJob\b|(?<![\w.])interval\s*\(\s*\d|(?<![\w.])timer\s*\(\s*\d/;
const TIMER_ALLOW = [
  {
    path: 'apps/api/src/modules/dashboards/dashboards.controller.ts',
    has: 'interval(15000)',
    why: "the owner's live stream: it reads the register every 15 s for one open connection and writes nothing; it stops when the page closes",
  },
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

const files = walk(join(ROOT, 'apps/api/src'), []);
if (files.length === 0) fail('0 API files scanned');

// 1b. Every other file
const AGG = MONEY_SUM.filter((x) => x.id === 'prisma-sum' || x.id === 'sql-sum');
const outsideUsed = new Set();
let outsideFiles = 0;
for (const p of files) {
  const f = rel(p);
  if (f.startsWith('apps/api/src/measures/') || PAGES.includes(f)) continue;
  const hit = readFileSync(p, 'utf8')
    .split('\n')
    .map((line, i) => ({ line, i }))
    .find(({ line }) => !/^\s*(\*|\/\*|\/\/)/.test(line) && AGG.some((x) => x.re.test(line.replace(/\/\/.*$/, ''))));
  if (!hit) continue;
  outsideFiles++;
  const o = OUTSIDE.find((x) => x.path === f);
  if (o) outsideUsed.add(o);
  else fail(`${f}:${hit.i + 1} adds up money outside the register, in a file not named in OUTSIDE: ${hit.line.trim()}`);
}
for (const o of OUTSIDE) if (!outsideUsed.has(o)) fail(`stale OUTSIDE entry: ${o.path}`);

// 2. Timers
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

// 3. T21A part 2: nobody works the day out from the clock. The day is asked of the house
// (`dayHere` in apps/api/src/common/day/, V3-66: the night belongs to its day until the last
// drawer is counted). A line outside common/day that reads a day off a clock (businessDayOf,
// tradingDayOf, sameBusinessDay, clockDay) carries `day-from-clock: <why>` on it or on one of the
// three lines above it: a reader's window of "today", the clock's own jobs, a fallback for rows
// from before T21A. Anything else fails.
const DAY_FROM_CLOCK = /(?<![\w.])(?:businessDayOf|tradingDayOf|sameBusinessDay|clockDay)\s*\(/;
// Files allowed to read a day off the clock, each with how many such calls it holds (one more
// fails, one fewer fails as stale) and why none of them decides which day an act belongs to.
const DAY_ALLOW = [
  { path: 'apps/api/src/common/money/bill-store.ts', calls: 4, why: "tradingDayOf itself; the organisation's first day; a bill's VAT date from its own stored day, the clock only for rows from before T21A" },
  { path: 'apps/api/src/measures/day-totals.service.ts', calls: 1, why: "the register: a reader's window, 'today' as a range asked of stored days" },
  { path: 'apps/api/src/measures/registers.service.ts', calls: 1, why: "the register: a reader's window of stored days" },
  { path: 'apps/api/src/measures/measures.service.ts', calls: 5, why: "the register: a reader's window of stored days (today, this week, this month)" },
  { path: 'apps/api/src/measures/measures-compare.service.ts', calls: 1, why: "the register's comparisons: a reader's window of stored days" },
  { path: 'apps/api/src/modules/approval-requests/business-day.ts', calls: 1, why: 'sameBusinessDay itself, kept for rows written before T21A that carry no day' },
  { path: 'apps/api/src/modules/day-close/days.service.ts', calls: 4, why: "the day's own door: the clock's day is the floor the next day opens at (V3-66), never an act's day" },
  { path: 'apps/api/src/modules/day-close/past-days.service.ts', calls: 1, why: "the day's own door: which days are past, asked against the clock's floor" },
  { path: 'apps/api/src/modules/jobs/job-runner.ts', calls: 2, why: "the clock's own jobs: when a job is due is the clock's question" },
  { path: 'apps/api/src/modules/refunds/refunds.service.ts', calls: 1, why: "T21A-D31: who may refund at once keeps T6's cut-off line (RT6); the refund itself is stamped by dayHere" },
  { path: 'apps/api/src/modules/stock/report-book.service.ts', calls: 1, why: "the report book: a reader's window of stored days" },
];
const dayLines = [];
const dayCount = new Map();
let dayHits = 0;
for (const p of files) {
  const f = rel(p);
  if (f.startsWith('apps/api/src/common/day/')) continue;
  const lines = readFileSync(p, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (/^\s*(\*|\/\*|\/\/)/.test(line)) return;
    const code = line.replace(/\/\/.*$/, '');
    if (!DAY_FROM_CLOCK.test(code) || /\bfunction\s+(?:businessDayOf|tradingDayOf|sameBusinessDay|clockDay)\b/.test(code)) return;
    dayHits++;
    if (DAY_ALLOW.some((a) => a.path === f)) {
      dayCount.set(f, (dayCount.get(f) ?? 0) + 1);
      return;
    }
    const near = [line, lines[i - 1], lines[i - 2], lines[i - 3]].filter((x) => x != null);
    const why = near.map((x) => x.match(/day-from-clock:\s*(.+?)\s*(?:\*\/)?$/)).find(Boolean);
    if (why) dayLines.push(`${f}:${i + 1} ${why[1].trim()}`);
    else fail(`${f}:${i + 1} works the day out from the clock; ask dayHere (common/day) or say why with day-from-clock: ${line.trim()}`);
  });
}
for (const a of DAY_ALLOW) {
  const n = dayCount.get(a.path) ?? 0;
  if (n !== a.calls) fail(`day-from-clock allow entry ${a.path}: ${n} calls, the entry says ${a.calls} (a new call needs a reason; a gone one makes the entry stale)`);
  else dayLines.push(`${a.path} (${n}) ${a.why}`);
}
if (dayHits === 0) fail('0 clock-day calls found: the day rule looks at nothing');

console.log(
  `check:register: ${dayHits} clock-day calls outside common/day, ${dayLines.length} with a reason (day-from-clock); ` +
    `${scanned} page files, ${exempt.length} lines exempt with a reason; ` +
    `${outsideFiles} other files that aggregate, ${outsideUsed.size} named with a reason; ` +
    `${files.length} API files, ${timers} timers, ${used.size} allowed with a reason`,
);
for (const e of exempt) console.log(`  exempt ${e}`);
for (const d of dayLines) console.log(`  day-from-clock ${d}`);
for (const o of OUTSIDE) console.log(`  outside ${o.path}: ${o.why}`);
if (failed) process.exit(1);
