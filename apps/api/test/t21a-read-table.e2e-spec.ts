// T21A Done-when 8: who sees which paper, in which state: 17 roles × 4 forms × 5 states, each role's
// view read through the API, role by role, and compared with the one rule (`sightOf`). R-2 (blind
// until accepted) and R-9 (a staff note only to the writer, the manager and the owner) included.
// Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { sightOf } from '../src/modules/day-close/handed-in.service';
import { bestLevel } from '../src/common/auth/levels';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(600_000);

const ROLES = [
  'Owner',
  'Manager',
  'Accountant',
  'Supervisor',
  'Stock Manager',
  'Store Manager',
  'Procurement',
  'Event Manager',
  'Head Chef',
  'Head Bartender',
  'Cashier',
  'Waiter',
  'Bartender',
  'Chef',
  'Host',
  'Runner',
  'Auditor',
];
const FORMS = ['DC', 'SR', 'DR', 'IN'] as const;
const STATES = ['DRAFT', 'SENT', 'BACK', 'ACCEPTED', 'SETTLED'] as const;
const WRITER_ROLE: Record<string, string> = {
  DC: 'Cashier',
  SR: 'Supervisor',
  DR: 'Manager',
  IN: 'Waiter',
};
const PROOF = path.resolve(__dirname, '../../../reports/proof/T21A');

let w: T2World;
let v: Venue;

beforeAll(async () => {
  assertDisposableEventDb();
  w = await bootWorld();
  v = await freshVenue(w, 'T21A read table');
});
afterAll(async () => {
  await w?.app.close();
});

it('every role reads every form in every state as the rule says, through the API', async () => {
  const people: Record<string, P> = {};
  for (const r of ROLES) people[r] = await v.person(r, `Reader ${r.split(' ')[0]}`);
  const writers: Record<string, P> = {};
  for (const f of FORMS) writers[f] = await v.person(WRITER_ROLE[f], `Writer ${f}`);
  const papers: { form: string; state: string; id: string }[] = [];
  for (const form of FORMS) {
    for (const state of STATES) {
      const p = await w.prisma.handedIn.create({
        data: {
          orgId: w.orgId,
          branchId: v.B,
          businessDay: '2026-12-10',
          form,
          byUserId: writers[form].userId,
          state,
          toLevel: 'MANAGER',
          firstLevel: 'MANAGER',
          figures: { counted: '40000.00', expected: '45000.00' },
          answers: { words: 'As written' },
          private: { note: 'A staff note' },
          difference: form === 'DC' ? '-5000.00' : null,
          sentAt: state === 'DRAFT' ? null : new Date(),
          acceptedAt: state === 'ACCEPTED' || state === 'SETTLED' ? new Date() : null,
          settledAt: state === 'SETTLED' ? new Date() : null,
        },
      });
      papers.push({ form, state, id: p.id });
    }
  }
  const rows: string[] = [];
  const mismatches: string[] = [];
  const cell = (s: { see: boolean; difference: boolean; private: boolean }) =>
    !s.see ? '·' : `see${s.difference ? ' +diff' : ''}${s.private ? ' +note' : ''}`;
  const readers: [string, P, boolean][] = [
    ...ROLES.map((r) => [r, people[r], false] as [string, P, boolean]),
    ...FORMS.map(
      (f) => [`writer of ${f} (${WRITER_ROLE[f]})`, writers[f], true] as [string, P, boolean],
    ),
  ];
  for (const [label, p, isWriter] of readers) {
    const roleRow = await w.prisma.membership.findFirstOrThrow({
      where: { userId: p.userId, branchId: v.B },
      include: { role: true },
    });
    const jobRoles = [roleRow.role.jobRole].filter(Boolean) as any[];
    const level = bestLevel(jobRoles);
    const perms: string[] = (
      await w.http().get('/api/rights/me').set(v.as(p.token))
    ).body.rights.map((x: { key: string }) => x.key);
    const mayRead = perms.includes('pos:handin:read');
    const line: string[] = [];
    for (const form of FORMS) {
      if (isWriter && !label.includes(`of ${form} `)) {
        line.push(...STATES.map(() => '—'));
        continue;
      }
      for (const state of STATES) {
        const paper = papers.find((x) => x.form === form && x.state === state)!;
        const rule = sightOf(form, state, { level, roles: jobRoles }, isWriter);
        const want = mayRead ? rule : { see: false, difference: false, private: false };
        const r = await w.http().get(`/api/handed-in/${paper.id}`).set(v.as(p.token));
        const got = {
          see: r.status === 200,
          // What should have been there (and the difference, for a count): R-2's blind part.
          difference:
            r.status === 200 &&
            (r.body.difference !== undefined || r.body.figures?.expected !== undefined),
          private: r.status === 200 && r.body.private !== undefined && r.body.private !== null,
        };
        if (JSON.stringify(got) !== JSON.stringify(want))
          mismatches.push(
            `${label} ${form} ${state}: rule ${JSON.stringify(want)}, API ${r.status} ${JSON.stringify(got)}`,
          );
        line.push(cell(got));
      }
    }
    rows.push(`| ${label} | ${mayRead ? 'yes' : 'no'} | ${line.join(' | ')} |`);
  }
  const head = isWriterHead();
  const table = [
    '# T21A: who reads which paper (Done-when 8)',
    '',
    "Read through `GET /api/handed-in/:id` by each role, role by role, and compared with `sightOf`. `·` = not shown (404 or 403); `see` = shown; `+diff` = the difference and what should have been there (R-2: blind until accepted); `+note` = the private box (R-9). The writer rows show one form each, in the form's own columns.",
    '',
    head,
    `|${'---|'.repeat(2 + FORMS.length * STATES.length)}`,
    ...rows,
    '',
    `Mismatches: ${mismatches.length}`,
    ...mismatches.map((m) => `- ${m}`),
  ].join('\n');
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(path.join(PROOF, 'done8_read_table.md'), table + '\n');
  expect(mismatches).toEqual([]);
  expect(rows.length).toBe(17 + 4);

  function isWriterHead() {
    const cols = FORMS.flatMap((f) => STATES.map((s) => `${f} ${s}`));
    return `| Reader | pos:handin:read | ${cols.join(' | ')} |`;
  }
});
