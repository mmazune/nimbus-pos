// K3 part 4: joins the code rows (inv-code.json) with what each page showed its person (K3_OUT/*.json) into
// design/screens/INVENTORY.md. node inv-merge.mjs <inv-code.json> <live dir> <out.md>
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [codePath, liveDir, outPath] = process.argv.slice(2);
const WEB = '/Users/mosesmazune/Code/nimbus-k3/apps/web';
const { pages: pageFiles, controls } = JSON.parse(readFileSync(codePath, 'utf8'));
const ROLE = { waiter1: 'Waiter', cashier1: 'Cashier', supervisor1: 'Supervisor', chef1: 'Kitchen (chef)', bartender1: 'Bar (bartender)', store1: 'Store', accountant1: 'Accountant', manager1: 'Manager', owner1: 'Owner', 'signed-out': 'Signed out' };
const ORDER = Object.values(ROLE);
const live = {};
for (const f of readdirSync(liveDir).filter((x) => x.endsWith('.json'))) live[f.replace(/\.json$/, '')] = JSON.parse(readFileSync(join(liveDir, f), 'utf8'));

// ── page path -> page file
const allPages = Object.keys(pageFiles);
const fileOf = (path) => {
  const p = path.replace(/ \+ .*$/, '').replace(/\?.*$/, '').replace(/\/$/, '') || '/';
  const direct = [`src/pages${p === '/' ? '/index' : p}.tsx`, `src/pages${p}/index.tsx`];
  for (const d of direct) if (allPages.includes(d)) return d;
  const segs = p.split('/').filter(Boolean);
  for (const f of allPages) {
    const fs = f.replace(/^src\/pages\//, '').replace(/\.tsx$/, '').split('/');
    const fs2 = fs[fs.length - 1] === 'index' ? fs.slice(0, -1) : fs;
    if (fs2.length === segs.length && fs2.every((s, i) => s === segs[i] || /^\[.+\]$/.test(s))) return f;
  }
  return null;
};
const routeOf = (f) => '/' + f.replace(/^src\/pages\//, '').replace(/\.tsx$/, '').replace(/(^|\/)index$/, '');

// ── which code files are shared (reached by the pages of two or more people) or primitives
const roleOfPage = (f) => {
  const r = routeOf(f);
  if (/^\/waiter/.test(r)) return 'Waiter';
  if (/^\/cashier/.test(r)) return 'Cashier';
  if (/^\/supervisor/.test(r)) return 'Supervisor';
  if (/^\/kitchen/.test(r)) return 'Kitchen (chef)';
  if (/^\/store/.test(r)) return 'Store';
  if (/^\/accounting\/sign-in|^\/owner\/(sign-in|forgot-password)|^\/login/.test(r)) return 'Signed out';
  if (/^\/accounting/.test(r)) return 'Accountant';
  if (/^\/manager/.test(r)) return 'Manager';
  if (/^\/owner/.test(r)) return 'Owner';
  if (/^\/kit/.test(r)) return 'Gallery';
  return 'Any station person';
};
const PRIMITIVE = (f) => /^src\/components\/(kit|ui)\//.test(f) || /^src\/pages\/kit\.tsx$/.test(f) || /^src\/components\/kit-gallery\//.test(f);
const reachRoles = new Map();
for (const [p, fs] of Object.entries(pageFiles)) for (const f of fs) (reachRoles.get(f) ?? reachRoles.set(f, new Set()).get(f)).add(roleOfPage(p));
const shared = (f) => (reachRoles.get(f)?.size ?? 0) > 1;

// ── browser tests of the run set, for the last column
const E2E = join(WEB, 'e2e');
const RUN = ['t1', 'order', 't5', 't8', 't10', 't12', 'j1', 'k3'];
const specs = [];
for (const d of RUN) for (const f of readdirSync(join(E2E, d)).filter((x) => x.endsWith('.spec.ts') && x !== 'inventory.spec.ts')) specs.push({ path: `e2e/${d}/${f}`, text: readFileSync(join(E2E, d, f), 'utf8') });
const testFor = (row) => {
  const keys = [];
  if (row.action) keys.push(`"${row.action}"`, `'${row.action}'`, `=${row.action}`);
  const say = (row.says || '').replace(/…/g, '').trim();
  if (say.length >= 4 && !/^each /.test(row.says)) keys.push(`"${say}"`, `/^${say}`, `name: "${say}`, `/${say}`, `'${say}'`);
  if (row.href && row.href.length > 2 && !row.href.includes(':')) keys.push(`"${row.href}"`, `\`${row.href}`);
  const hits = specs.filter((s) => keys.some((k) => s.text.includes(k))).map((s) => s.path);
  return hits.length ? hits.slice(0, 2).join(', ') + (hits.length > 2 ? ` (+${hits.length - 2})` : '') : 'none';
};

// ── matching a seen control to a code control
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pat = (label) => label.split(' / ').filter((x) => x && x.replace(/[…\s]/g, '').length >= 2).map((x) => new RegExp('^' + esc(x).replace(/…/g, '.+?') + '$', 'i'));
const codeFor = (pageFile) => (pageFiles[pageFile] ?? []).flatMap((f) => controls[f] ?? []);
const matchCode = (c, pool) =>
  pool.find((k) => k.dataAction && c.action && k.dataAction === c.action) ||
  pool.find((k) => k.label && pat(k.label).some((r) => r.test(c.name))) ||
  pool.find((k) => k.href && c.href && k.href.replace(/…/g, ':').split('?')[0] === c.href.split('?')[0]) ||
  null;
// Where the words of an unmatched control are written in the page's files (a label given as a prop or data).
const SRC = new Map();
const wordsAt = (pageFile, name) => {
  const w = (name || '').replace(/[0-9,]+$/, '').replace(/\s+\d+$/, '').trim();
  if (w.length < 3) return null;
  for (const f of pageFiles[pageFile] ?? []) {
    if (!SRC.has(f)) SRC.set(f, existsSync(join(WEB, f)) ? readFileSync(join(WEB, f), 'utf8').split('\n') : []);
    const i = SRC.get(f).findIndex((l) => l.includes(`"${w}"`) || l.includes(`'${w}'`) || l.includes(`>${w}<`) || l.includes(`\`${w}`));
    if (i >= 0) return `${f.replace(/^src\//, '')}:${i + 1}`;
  }
  return null;
};
const apiRight = (k) => (k?.apiRights?.length ? k.apiRights.join(', ') : null);
const doesText = (c, k) => {
  if (c?.href || k?.href) return `opens ${c?.href ?? k.href}`;
  const d = k?.does?.filter(Boolean) ?? [];
  if (d.length) return d.join('; ').replace(/\|/g, '/');
  if (k?.calls?.length) return 'sends it';
  if (c?.role === 'tab') return `shows the "${c.name}" tab`;
  return k ? 'not read from the code' : 'not found in the code by its words';
};
const rightText = (k, c) => {
  const ui = k?.uiRights?.length ? `shown with ${k.uiRights.join(', ')}` : null;
  const api = apiRight(k);
  if (api && ui) return `${api}; ${ui}`;
  return api || ui || (k?.calls?.length ? 'signed in (no right named on the route)' : '—');
};
const cell = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\n/g, ' ');

// ── rows
const rows = []; // {role, page, says, does, call, right, test, source, file}
const sharedRows = new Map(); // file:line -> row with roles set
const pageNotes = [];
const opened = new Set();
for (const [who, log] of Object.entries(live)) {
  const role = ROLE[who] ?? ROLE[who.replace(/-records$/, '')] ?? who;
  for (const pg of log) {
    const pf = fileOf(pg.page);
    if (pf) opened.add(pf);
    const pool = pf ? codeFor(pf) : [];
    const used = new Set();
    const groups = new Map();
    const landedNote = pg.landed.split('?')[0] !== pg.page.replace(/ \+ .*$/, '').split('?')[0] ? ` (lands on ${pg.landed})` : '';
    pageNotes.push({ role, page: pg.page + landedNote, heading: pg.heading, n: pg.controls.length, calls: pg.calls.length });
    if (landedNote && !pg.page.includes(' + ')) {
      // an old or short address: its row is where it lands; what that page holds is under that page
      const row = { role, page: pg.page, says: '(the address itself)', does: `opens ${pg.landed}`, call: '—', right: '—', action: null, href: pg.page, source: 'seen: opened as this person', file: pf };
      row.test = /orders|queue/.test(pg.page) ? 'e2e/k3/old-addresses.spec.ts' : testFor(row);
      rows.push(row);
      continue;
    }
    for (const c of pg.controls) {
      if (c.group) {
        const g = `${c.group}|${c.tag}|${c.role ?? ''}`;
        const e = groups.get(g) ?? { c, names: new Set() };
        e.names.add(c.name);
        groups.set(g, e);
        continue;
      }
      const k = matchCode(c, pool);
      if (k) used.add(k);
      const says0 = c.name || `(${c.tag} with no words${c.action ? ', ' + c.action : ''})`;
      const row = { role, page: pg.page, says: k?.label?.includes('…') && k.label !== c.name ? `${says0} (in the code: ${k.label}, the words come from data)` : says0, does: doesText(c, k), call: k?.calls?.join(', ') || '—', right: rightText(k, c), action: c.action, href: c.href, source: k ? `seen; ${k.file.replace(/^src\//, '')}:${k.line}` : 'seen; not matched in the code', file: k?.file };
      if (!k) {
        const at = pf && wordsAt(pf, c.name);
        if (at) row.source = `seen; words written at ${at}`;
        if (!c.href) row.does = at ? 'not read from the code (its words are given as data or a prop)' : c.role === 'tab' ? row.does : 'not read from the code';
      }
      row.test = testFor(row);
      if (rows.some((r) => r.role === row.role && r.page === row.page && r.says === row.says && r.does === row.does)) continue;
      if (k && shared(k.file) && !PRIMITIVE(k.file)) {
        const key = `${k.file}:${k.line}:${c.name}`;
        const s = sharedRows.get(key) ?? { ...row, roles: new Set() };
        s.roles.add(role);
        sharedRows.set(key, s);
      } else rows.push(row);
    }
    for (const [, e] of groups) {
      const k = matchCode(e.c, pool);
      if (k) used.add(k);
      const ex = [...e.names].filter(Boolean).slice(0, 3).join(', ');
      const what = e.c.group.replace(/^data-/, '').replace(/-id$/, '').replace(/-/g, ' ');
      const row = { role, page: pg.page, says: `each ${what} (${e.names.size} on screen${ex ? ', e.g. ' + ex : ''})`, does: doesText(e.c, k), call: k?.calls?.join(', ') || '—', right: rightText(k, e.c), action: e.c.action, href: null, source: k ? `seen; ${k.file.replace(/^src\//, '')}:${k.line}` : 'seen', file: k?.file };
      row.test = testFor({ ...row, says: '' , action: e.c.action }) === 'none' ? (specs.some((s) => s.text.includes(e.c.group)) ? specs.filter((s) => s.text.includes(e.c.group)).slice(0, 2).map((s) => s.path).join(', ') : 'none') : testFor(row);
      rows.push(row);
    }
    // the page's own code controls that were not on screen at load
    if (!pg.page.includes(' + ')) {
      for (const k of pool) {
        if (used.has(k) || PRIMITIVE(k.file)) continue;
        if (shared(k.file)) continue; // written once, under shared screens
        if (rows.some((r) => r.file === k.file && r.page === pg.page && r.source.endsWith(`:${k.line}`))) continue;
        const row = { role, page: pg.page, says: k.label || `(${k.tag} with no words)`, does: doesText(null, k), call: k.calls.join(', ') || '—', right: rightText(k), action: k.dataAction, href: k.href, source: `code only, not on screen at load${k.shownIf.length ? ': shown if ' + k.shownIf.join(' and ') : ''}; ${k.file.replace(/^src\//, '')}:${k.line}`, file: k.file };
        row.test = testFor(row);
        rows.push(row);
      }
    }
  }
}
// shared code controls never seen: one row each, under shared screens, with the roles that reach the file
for (const [f, list] of Object.entries(controls)) {
  if (!shared(f) || PRIMITIVE(f)) continue;
  for (const k of list) {
    if ([...sharedRows.values()].some((s) => s.file === f && s.source.endsWith(`:${k.line}`))) continue;
    const row = { role: null, page: null, says: k.label || `(${k.tag} with no words)`, does: doesText(null, k), call: k.calls.join(', ') || '—', right: rightText(k), action: k.dataAction, href: k.href, source: `code only, not on screen at load${k.shownIf.length ? ': shown if ' + k.shownIf.join(' and ') : ''}; ${f.replace(/^src\//, '')}:${k.line}`, file: f, roles: new Set([...reachRoles.get(f)].filter((r) => r !== 'Gallery')) };
    row.test = testFor(row);
    sharedRows.set(`${f}:${k.line}:code`, row);
  }
}
// pages nobody opened (no person on the venue for them, or a page the crawl did not list)
const notOpened = allPages.filter((p) => !opened.has(p) && !/_app\.tsx$/.test(p));
for (const p of notOpened) {
  for (const k of codeFor(p)) {
    if (PRIMITIVE(k.file) || shared(k.file)) continue;
    const row = { role: roleOfPage(p), page: routeOf(p), says: k.label || `(${k.tag} with no words)`, does: doesText(null, k), call: k.calls.join(', ') || '—', right: rightText(k), action: k.dataAction, href: k.href, source: `code only, page not opened: ${k.file.replace(/^src\//, '')}:${k.line}`, file: k.file };
    row.test = testFor(row);
    rows.push(row);
  }
}

// ── a record drawn from data with no marker (a booking row, a ticket): three or more on one page, with
//    the same shape of words, are one row, "each …", so the file does not change with the venue's clock
{
  const shape = (s) => (/\b\d{1,2}:\d{2}\b/.test(s) ? 'a time' :s.replace(/[\d,.:]+/g, '#').split(/\s+/).slice(0, 2).join(' '));
  const buckets = new Map();
  rows.forEach((r, i) => {
    if (r.source !== 'seen; not matched in the code' || r.href || !/\d/.test(r.says) || !/[A-Za-z]{2}/.test(r.says)) return;
    const k = `${r.role}|${r.page}|${shape(r.says)}`;
    (buckets.get(k) ?? buckets.set(k, []).get(k)).push(i);
  });
  const drop = new Set();
  for (const [, idx] of buckets) {
    const first = rows[idx[0]];
    if (idx.length < (shape(first.says) === 'a time' ? 2 : 3)) continue;
    first.says = `each of the ${idx.length} records listed (on the crawl's run), e.g. "${first.says.replace(/\b\d{1,2}:\d{2}\b/g, 'hh:mm')}"`;
    first.does = 'opens that record on the same page (words from data, not read from the code)';
    idx.slice(1).forEach((i) => drop.add(i));
  }
  for (let i = rows.length - 1; i >= 0; i -= 1) if (drop.has(i)) rows.splice(i, 1);
}
// ── what the fresh reader found when pressing (reports/K3/reader-check.md), written into the rows it corrects
const READER = [
  [/^\/store\/count$/, /^Count the/, ' (reader, 28 Dec: on the demo venue the API answers 400 "Nothing to count in this store" and the screen stays on Start a count; once, before the store had loaded, the button said "Count the store" and was disabled; listed in the K3 report, not fixed here)'],
  [/directory/, /^Suspend$/, ' (reader, 28 Dec: pressing it sends PATCH /api/hr/employees/: and PATCH /api/hr/frontline-staff/:/quick-pin/disable; the scan saw only the status read)'],
];
for (const r of rows) for (const [pg, says, note] of READER) if (pg.test(r.page) && says.test(r.says)) r.does += note;
// ── the bar: a control one person sees on three or more of their pages is written once, as "every page"
{
  const seenOn = new Map();
  for (const r of rows) if (r.source.startsWith('seen;')) {
    const k = `${r.role}|${r.says}|${r.does}`;
    (seenOn.get(k) ?? seenOn.set(k, new Set()).get(k)).add(r.page);
  }
  const done = new Set();
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const r = rows[i];
    const k = `${r.role}|${r.says}|${r.does}`;
    const n = seenOn.get(k)?.size ?? 0;
    if (n < 3 || !r.source.startsWith('seen;')) continue;
    if (done.has(k)) rows.splice(i, 1);
    else { done.add(k); r.page = `every page with the bar (${n} pages)`; }
  }
}
// ── counts and the file
const sharedList = [...sharedRows.values()];
const byRole = {};
for (const r of rows) byRole[r.role] = (byRole[r.role] ?? 0) + 1;
const sharedByRole = {};
for (const s of sharedList) for (const r of s.roles) sharedByRole[r] = (sharedByRole[r] ?? 0) + 1;
const roles = [...new Set([...ORDER, ...Object.keys(byRole), ...Object.keys(sharedByRole)])].filter((r) => byRole[r] || sharedByRole[r]);
const tested = (list) => list.filter((r) => r.test !== 'none').length;
const lines = [];
lines.push('# Inventory: every action a person can take on the web app today');
lines.push('');
lines.push('Made by K3 part 4 (28 Dec 2026) on branch `k3/web-clean-up`. Rows come from the code first (every button, link, tab, tile and row with a handler in a file a page reaches, read with the TypeScript parser), then every page was opened once as its person on the demo venue (`apps/web/e2e/k3/inventory.spec.ts`) and what it drew was added. Drawings W1 to W4 are checked against this list: **Lost: 0** means every row here has a place in the new drawings.');
lines.push('');
lines.push('How to read a row. **Says**: the words on the control, as seen on screen (or as written in the code, with … where the words come from data). **Does**: what pressing it does: the page it opens, the sheet or step it shows, or the call it sends. **Call**: the API call(s) behind it, read from the code (`:` stands for an id); the scan follows a handler three levels deep, so a call made further down (after a confirm step, inside a hook it could not resolve) can be missing: a fresh reader found one such row (Suspend), now corrected, so treat an empty Call as "none found", not "none". **Right**: the right the API route asks for (read from the `@Permissions` line of the route in `apps/api`, read only), and the right that makes the screen show the control, where the code checks one. **Test**: a browser spec that names the words or marker of this control, or "none": the J1 run set (t1, order, t5, t8, t10, t12) and the K3 specs in `e2e/k3` (the old addresses, and the twenty rows of the fresh reader); a spec named here mentions the words, which is not always proof that it presses the control as that person. **Source**: "seen" rows were on screen when the page opened; "code only" rows sit behind a sheet, a step, a state or a right, and say which.');
lines.push('');
lines.push('## Rows by person');
lines.push('');
lines.push('| Person | Rows on their pages | Rows on shared screens they reach | Of all their rows, covered by a browser test |');
lines.push('|---|---|---|---|');
let total = 0;
for (const r of roles) {
  const own = rows.filter((x) => x.role === r);
  const sh = sharedList.filter((x) => x.roles.has(r));
  total += own.length;
  lines.push(`| ${r} | ${own.length} | ${sh.length} | ${tested(own) + tested(sh)} |`);
}
lines.push(`| **All** | **${total}** | **${sharedList.length}** (each written once) | **${tested(rows) + tested(sharedList)}** |`);
lines.push('');
const WHY = {
  '/kit': 'the kit gallery, a page for builders, not a person',
  '/manager/approvals/[id]': 'opens only from a pending request on a phone; the crawl\'s lookup of pending requests returned none',
  '/waiter/orders/[orderId]': 'an old address: opened as waiter1 and waiter2 by `e2e/k3/old-addresses.spec.ts`, it lands on the Floor with that order open',
  '/waiter/orders/new': 'an old address: opened as waiter1 by `e2e/k3/old-addresses.spec.ts`, it lands on the Floor with the table chosen',
};
lines.push(`Pages opened as their person by the crawl: ${opened.size} of ${allPages.length - 1} (\`_app\` is not a page). Not opened by the crawl, rows from the code only: ${notOpened.map((p) => `${routeOf(p)} (${WHY[routeOf(p)] ?? 'no person on the venue for it'})`).join('; ') || 'none'}.`);
lines.push('');
lines.push('## Pages, as each person opened them');
lines.push('');
lines.push('| Person | Page | Heading | Controls on screen | API calls while opening |');
lines.push('|---|---|---|---|---|');
for (const n of pageNotes) lines.push(`| ${n.role} | ${cell(n.page)} | ${cell(n.heading) || '—'} | ${n.n} | ${n.calls} |`);
lines.push('');
for (const r of roles) {
  const own = rows.filter((x) => x.role === r);
  if (!own.length) continue;
  lines.push(`## ${r}`);
  lines.push('');
  lines.push('| Page | Says | Does | Call | Right | Test | Source |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const x of own) lines.push(`| ${cell(x.page)} | ${cell(x.says)} | ${cell(x.does)} | ${cell(x.call)} | ${cell(x.right)} | ${cell(x.test)} | ${cell(x.source)} |`);
  lines.push('');
}
lines.push('## Shared screens (the order screen, the Floor, sheets and guards that several people reach)');
lines.push('');
lines.push('| Who reaches it | Says | Does | Call | Right | Test | Source |');
lines.push('|---|---|---|---|---|---|---|');
for (const x of sharedList.sort((a, b) => a.source.localeCompare(b.source))) lines.push(`| ${[...x.roles].join(', ')} | ${cell(x.says)} | ${cell(x.does)} | ${cell(x.call)} | ${cell(x.right)} | ${cell(x.test)} | ${cell(x.source)} |`);
lines.push('');
writeFileSync(outPath, lines.join('\n'));
console.log(`inventory: ${total} page rows, ${sharedList.length} shared rows, ${opened.size} pages opened, ${notOpened.length} not opened`);
for (const r of roles) console.log(`  ${r}: ${rows.filter((x) => x.role === r).length} + shared ${sharedList.filter((x) => x.roles.has(r)).length}`);
