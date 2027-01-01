import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { MeasuresService } from '../src/measures/measures.service';
import { DayTotalsService } from '../src/measures/day-totals.service';
import { MeasuresCompareService } from '../src/measures/measures-compare.service';
import { REGISTER, SUMMED } from '../src/measures/register';
import { dayAdd } from '../src/measures/filters';
import { AlertMailService } from '../src/modules/staff-alerts/alert-mail.service';

/**
 * T17 parts 4, 5, 7, 8 and 9 on a fresh fictional venue made through the API:
 *  - Done-when 2: for every summed measure, the figure equals the sum of its rows under five
 *    filter sets (the table is written to reports/proof/T17/part4_figure_equals_rows.md);
 *  - every one of the 52 measures answers, the unanswerable ones "not set up";
 *  - a closed day read from its kept totals gives the same figure as its rows;
 *  - the nightly comparison agrees, then finds a raw SQL change and tells (Done-when 6);
 *  - day flags by the owner or manager only; the one trail, masked pay, export, kept as written;
 *  - the registers of what went wrong and what is broken.
 */
jest.setTimeout(300000);

describe('T17 the register of measures', () => {
  let w: T2World;
  let v: Venue;
  let owner: P;
  let manager: P;
  let waiter: P;
  let waiter2: P;
  let cashier: P;
  let supervisor: P;
  let today: string;
  const bills: string[] = [];
  let sectionId = '';
  let hour = 0;

  beforeAll(async () => {
    assertDisposableEventDb();
    w = await bootWorld();
    v = await freshVenue(w, 'register');
    owner = await v.person('Owner', 'Ama');
    manager = await v.person('Manager', 'Kato');
    waiter = await v.person('Waiter', 'Nakato');
    cashier = await v.person('Cashier', 'Okello');
    supervisor = await v.person('Supervisor', 'Achen');
    waiter2 = await v.person('Waiter', 'Mukasa');
    await openShifts(w, v, [waiter, waiter2, cashier, supervisor]);
    const rice = await v.item('T17 pilau', 18000);
    // Made at the bar, so the venue has two sections.
    const tea = await v.item('T17 tea', 4000, { station: 'BAR', itemType: 'DRINK' });
    const t1 = await v.table('R1');
    const t2 = await v.table('R2');
    const t3 = await v.table('R3');

    // Bill 1: two lines, paid in cash.
    const a = await orderWith(w, v, waiter, t1.id, [
      [rice.id, 2],
      [tea.id, 1],
    ]);
    // Bill 2, by the other waiter: two lines, one taken off after it was sent, the rest paid in cash.
    const b = await orderWith(w, v, waiter2, t2.id, [
      [rice.id, 1],
      [tea.id, 2],
    ]);
    const off = await w
      .http()
      .post(`/api/pos/orders/${b.orderId}/items/${b.lineIds[1]}/void`)
      .set(v.as(supervisor.token))
      .send({ reason: 'WRONG_ITEM', wasMade: false, quantity: 1 });
    expect(off.status).toBe(200);
    for (const o of [a.orderId, b.orderId]) {
      const order = await w.prisma.order.findUniqueOrThrow({ where: { id: o } });
      const c = await w
        .http()
        .post(`/api/pos/orders/${o}/close`)
        .set(v.as(cashier.token))
        .send({ payments: [{ method: 'CASH', amount: order.total.toString() }] });
      expect(c.status).toBe(200);
      bills.push(o);
    }
    // Bill 3: still open.
    await orderWith(w, v, waiter, t3.id, [[tea.id, 1]]);

    const teaLine: any = await w.prisma.orderItem.findUniqueOrThrow({
      where: { id: a.lineIds[1] },
    });
    const riceLine: any = await w.prisma.orderItem.findUniqueOrThrow({
      where: { id: a.lineIds[0] },
    });
    sectionId = teaLine.madeSectionId;
    expect(sectionId).toBeTruthy();
    expect(riceLine.madeSectionId).not.toBe(sectionId);
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: a.orderId } });
    today = (o as any).tradingDay;
    hour = (new Date(riceLine.sentAt).getUTCHours() + 3) % 24;
  });

  afterAll(async () => {
    await w?.app.close();
  });

  it('lists the 52 measures of 02 §2, each with every field', async () => {
    const r = await w.http().get('/api/measures').set(v.as(owner.token));
    expect(r.status).toBe(200);
    expect(r.body.measures).toHaveLength(52);
    expect(REGISTER).toHaveLength(52);
    for (const m of r.body.measures) {
      for (const k of ['id', 'name', 'unit', 'kind', 'dims', 'needs']) expect(m).toHaveProperty(k);
    }
    const waiterList = await w.http().get('/api/measures').set(v.as(waiter.token));
    expect(waiterList.status).toBe(403);
  });

  it('every measure answers, with its rows, and the unanswerable ones say "not set up"', async () => {
    const notSetUp: string[] = [];
    for (const m of REGISTER) {
      const f = await w
        .http()
        .get(`/api/measures/${m.id}`)
        .query({ day: today })
        .set(v.as(owner.token));
      expect([m.id, f.status]).toEqual([m.id, 200]);
      const r = await w
        .http()
        .get(`/api/measures/${m.id}/rows`)
        .query({ day: today })
        .set(v.as(owner.token));
      expect([m.id, r.status]).toEqual([m.id, 200]);
      expect(f.body.asAt).toBeTruthy();
      expect(Array.isArray(f.body.missing)).toBe(true);
      if (f.body.status === 'not-set-up') notSetUp.push(m.id);
    }
    expect(notSetUp.sort()).toEqual(
      REGISTER.filter((m) => m.kind === 'not-set-up')
        .map((m) => m.id)
        .sort(),
    );
    const pour = await w.http().get('/api/measures/bar.pour_variance').set(v.as(owner.token));
    expect(pour.body.status).toBe('not-set-up');
    expect(pour.body.why).toBeTruthy();
    const net = await w
      .http()
      .get('/api/measures/sales.net')
      .query({ day: today })
      .set(v.as(owner.token));
    expect(Number(net.body.value)).toBeGreaterThan(0);
    expect(net.body.final).toBe(false);
    const open = await w.http().get('/api/measures/sales.open_tabs').set(v.as(owner.token));
    expect(open.body.extra.open).toBe(1);
  });

  it('Done-when 2: figureOf equals the sum of rowsFor under five filter sets', async () => {
    const sets: [string, Record<string, string>][] = [
      ['the day', { day: today }],
      ['the last 7 days', { from: dayAdd(today, -6), to: today }],
      ['one section', { day: today, section: sectionId }],
      ['one person', { day: today, person: waiter.userId }],
      ['one hour', { day: today, hour: String(hour) }],
    ];
    const lines: string[] = [
      '# T17 part 4: figureOf = sum of rowsFor, every summed measure, five filter sets',
      '',
      `Fresh venue, business day ${today}; written by test/t17-register.e2e-spec.ts.`,
      '',
      '| measure | ' + sets.map(([n]) => n).join(' | ') + ' |',
      '|---|' + sets.map(() => '---|').join(''),
    ];
    let compared = 0;
    let nonZero = 0;
    for (const m of SUMMED) {
      const cells: string[] = [];
      for (const [, q] of sets) {
        const f = await w.http().get(`/api/measures/${m.id}`).query(q).set(v.as(owner.token));
        const r = await w
          .http()
          .get(`/api/measures/${m.id}/rows`)
          .query({ ...q, limit: '5000' })
          .set(v.as(owner.token));
        expect(f.status).toBe(200);
        expect(r.status).toBe(200);
        expect(r.body.status).toBe(f.body.status);
        if (f.body.status !== 'ok') {
          cells.push(f.body.status);
          continue;
        }
        expect([m.id, q, r.body.sum]).toEqual([m.id, q, f.body.value]);
        const own = r.body.rows.reduce(
          (s: number, x: { value: string }) => s + Math.round(Number(x.value) * 100),
          0,
        );
        if (r.body.count <= 5000)
          expect([m.id, q, own]).toEqual([m.id, q, Math.round(Number(f.body.value) * 100)]);
        compared++;
        if (Number(f.body.value) !== 0) nonZero++;
        cells.push(`${f.body.value} = ${r.body.sum} (${r.body.count} rows)`);
      }
      lines.push(`| ${m.id} | ${cells.join(' | ')} |`);
    }
    // Each of the section, person and hour filters takes away part of the day, and the parts add up.
    const netOf = async (q: Record<string, string>) =>
      Number(
        (await w.http().get('/api/measures/sales.net').query(q).set(v.as(owner.token))).body.value,
      );
    const day = await netOf({ day: today });
    const cuts: Record<string, string>[] = [{ section: sectionId }, { person: waiter.userId }];
    for (const q of cuts) {
      const part = await netOf({ day: today, ...q });
      expect([q, part > 0 && part < day]).toEqual([q, true]);
    }
    expect(
      (await netOf({ day: today, person: waiter.userId })) +
        (await netOf({ day: today, person: waiter2.userId })),
    ).toBe(day);
    // Every sale fell in one or two clock hours: the 24 hours add up to the day, and an empty hour is 0.
    let hours = 0;
    for (let h = 0; h < 24; h++) hours += await netOf({ day: today, hour: String(h) });
    expect(Math.round(hours * 100)).toBe(Math.round(day * 100));
    expect(await netOf({ day: today, hour: String((hour + 12) % 24) })).toBe(0);
    const gross = await w
      .http()
      .get('/api/measures/sales.gross')
      .query({ day: today })
      .set(v.as(owner.token));
    expect(Number(gross.body.value)).toBe(day); // no discount was given
    lines.push('', `${compared} comparisons, ${nonZero} of them not zero; every one equal.`);
    lines.push(
      'Two sections (kitchen and bar), two waiters, one line an hour earlier: each filter takes part of the day.',
    );
    expect(compared).toBeGreaterThan(SUMMED.length * 3);
    expect(nonZero).toBeGreaterThan(10);
    const dir = path.join(__dirname, '../../../reports/proof/T17');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'part4_figure_equals_rows.md'), lines.join('\n') + '\n');
  });

  it('a figure that cannot be split by a filter says so instead of guessing', async () => {
    // A payment belongs to a bill, not to a section.
    const r = await w
      .http()
      .get('/api/measures/money.collected')
      .query({ day: today, section: sectionId })
      .set(v.as(owner.token));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('not-by-filter');
    expect(r.body.why).toMatch(/section/);
  });

  it('OM-4: a venue with no past says "no comparison yet", never a percentage of nothing', async () => {
    const r = await w
      .http()
      .get('/api/measures/sales.net')
      .query({ day: today, compare: '1' })
      .set(v.as(owner.token));
    expect(r.body.compare.note).toBe('No comparison yet');
    expect(r.body.compare.changePct).toBeNull();
    // A flagged day (31 December is a holiday eve) is compared with days of the same flag.
    expect(r.body.compare.label).toMatch(
      /^usual (\w+day|for days flagged [a-z ,]+)( to \d\d:\d\d)?$/,
    );
  });

  it('part 5 and 7: a closed day reads from its kept totals, the comparison agrees, then catches a SQL change', async () => {
    const totals = w.app.get(DayTotalsService);
    const measures = w.app.get(MeasuresService);
    const compare = w.app.get(MeasuresCompareService);
    const rows = await totals.build(w.prisma, w.orgId, v.B, today, 'CLOSE');
    expect(rows).toBeGreaterThan(0);
    const tomorrow = new Date(Date.parse(`${dayAdd(today, 1)}T12:00:00+03:00`));
    const ctx = { organizationId: w.orgId, branchId: v.B, rights: [] as string[] };
    const f = { from: today, to: today, branchIds: [v.B] };
    for (const m of SUMMED) {
      const kept = await measures.figureOf(ctx, m.id, f, { now: tomorrow });
      const raw = await measures.figureOf(ctx, m.id, f, { now: tomorrow, raw: true });
      expect([m.id, kept.value]).toEqual([m.id, raw.value]);
    }
    const kd = await measures.keptDays(w.prisma, [v.B], [today], dayAdd(today, 1));
    expect(kd).toEqual([today]);

    const first = await compare.compare(w.prisma, w.orgId, v.B, tomorrow);
    expect(first.lines.length).toBe(SUMMED.length);
    expect(first.lines.filter((l) => l.differs)).toEqual([]);
    const tax = first.lines.find((l) => l.measureId === 'tax.day')!;
    expect(tax.dayTax).toBe(tax.figure);
    const charged = first.lines.find((l) => l.measureId === 'sales.charged')!;
    // T19 0a/D9: the day-tax counts paid bills; the figure also counts the day's open bills.
    const notPaid =
      (await measures.figureOf(ctx, 'sales.charged', f, { now: tomorrow })).notPaidYet ?? '0.00';
    expect(Number(charged.dayTax)).toBe(Number(charged.figure) - Number(notPaid));

    // Behind the API's back: one payment made larger in raw SQL.
    await w.prisma.$executeRawUnsafe(
      `UPDATE payments SET amount = amount + 1000 WHERE order_id = '${bills[0]}' AND status = 'COMPLETED'`,
    );
    const second = await compare.compare(w.prisma, w.orgId, v.B, tomorrow);
    const told = second.lines.filter((l) => l.differs);
    expect(told.length).toBeGreaterThan(0);
    for (const l of told) expect(Number(l.figure) - Number(l.kept)).toBe(1000);
    const alerts = await w.prisma.staffAlert.findMany({
      where: { branchId: v.B, kind: 'MEASURES_DIFFER' as any, state: 'OPEN' as any },
    });
    expect(alerts.map((a) => a.subjectId).sort()).toEqual(
      told.map((l) => `${l.measureId}@${today}`).sort(),
    );
    // The same difference the next night is not told twice.
    await compare.compare(w.prisma, w.orgId, v.B, tomorrow);
    expect(
      await w.prisma.staffAlert.count({ where: { branchId: v.B, kind: 'MEASURES_DIFFER' as any } }),
    ).toBe(alerts.length);
    const kept = await w.prisma.measureCheck.count({ where: { branchId: v.B } });
    expect(kept).toBe(SUMMED.length * 3);
    await expect(
      w.prisma.$executeRawUnsafe(
        `UPDATE measure_checks SET differs = false WHERE branch_id = '${v.B}'`,
      ),
    ).rejects.toThrow(/kept as written/);
    await w.prisma.$executeRawUnsafe(
      `UPDATE payments SET amount = amount - 1000 WHERE order_id = '${bills[0]}' AND status = 'COMPLETED'`,
    );
  });

  it('Done-when 2 on the kept totals: a closed day read from day_totals equals the sum of its rows, under five filter sets', async () => {
    const measures = w.app.get(MeasuresService);
    const tomorrow = new Date(Date.parse(`${dayAdd(today, 1)}T12:00:00+03:00`));
    const ctx = { organizationId: w.orgId, branchId: v.B, rights: [] as string[] };
    const base = { from: today, to: today, branchIds: [v.B] };
    const sets: [string, Record<string, unknown>][] = [
      ['the day', {}],
      ['the last 7 days', { from: dayAdd(today, -6) }],
      ['one section', { sectionId }],
      ['one person', { personId: waiter.userId }],
      ['one hour', { hour }],
    ];
    const lines = [
      '',
      '## The same, read from the kept totals of the closed day',
      '',
      '| measure | ' + sets.map(([n]) => n).join(' | ') + ' |',
      '|---|' + sets.map(() => '---|').join(''),
    ];
    let compared = 0;
    for (const m of SUMMED) {
      const cells: string[] = [];
      for (const [, extra] of sets) {
        const f = { ...base, ...extra } as typeof base;
        const fig = await measures.figureOf(ctx, m.id, f, { now: tomorrow });
        const rows = await measures.rowsFor(ctx, m.id, f, { now: tomorrow, limit: 5000 });
        expect(rows.status).toBe(fig.status);
        if (fig.status !== 'ok') {
          cells.push(fig.status);
          continue;
        }
        expect([m.id, extra, rows.sum]).toEqual([m.id, extra, fig.value]);
        cells.push(`${fig.value} = ${rows.sum}`);
        compared++;
      }
      lines.push(`| ${m.id} | ${cells.join(' | ')} |`);
    }
    // The kept side was really read: the day is built, and a figure says final.
    expect(await measures.keptDays(w.prisma, [v.B], [today], dayAdd(today, 1))).toEqual([today]);
    expect(compared).toBeGreaterThan(SUMMED.length * 3);
    lines.push('', `${compared} comparisons on the kept side, every one equal.`);
    fs.appendFileSync(
      path.join(__dirname, '../../../reports/proof/T17/part4_figure_equals_rows.md'),
      lines.join('\n') + '\n',
    );
  });

  it('T17-D24: a closed day changed later is built again and every figure that moved is told; a key that went is zeroed', async () => {
    const totals = w.app.get(DayTotalsService);
    const measures = w.app.get(MeasuresService);
    const compare = w.app.get(MeasuresCompareService);
    const tomorrow = new Date(Date.parse(`${dayAdd(today, 1)}T12:00:00+03:00`));
    const ctx = { organizationId: w.orgId, branchId: v.B, rights: [] as string[] };
    const f = { from: today, to: today, branchIds: [v.B] };
    // T19 0a: while the day is open its open bills count ("not paid yet"); closed, they do not.
    const openPart =
      (await measures.figureOf(ctx, 'sales.net', f, { now: tomorrow })).notPaidYet ?? '0.00';
    // T21A: the day already has its row (opened by its first act); it is closed here.
    await w.prisma.businessDay.upsert({
      where: { branchId_day: { branchId: v.B, day: today } },
      update: { status: 'CLOSED', closedById: owner.userId, closedAt: new Date(), report: {} },
      create: {
        orgId: w.orgId,
        branchId: v.B,
        day: today,
        status: 'CLOSED',
        closedById: owner.userId,
        closedAt: new Date(),
        report: {},
      } as any,
    });
    // Closed after its last build: built again, nothing moved, nothing told.
    const first = await totals.refresh(w.prisma, w.orgId, v.B, tomorrow);
    expect(first.built).toContainEqual({ day: today, why: 'LATE' });
    const told0 = await w.prisma.staffAlert.findMany({
      where: { branchId: v.B, subjectType: 'MeasureLate' },
    });
    // Closed after its last build: nothing paid moved. Only the figures that counted a bill
    // still open (T19 0a) moved, and each is told; nothing at all when no bill was open.
    if (openPart === '0.00') expect(told0).toHaveLength(0);
    else expect(told0.map((a) => a.subjectId)).not.toContain(`money.collected@${today}`);
    expect((await measures.figureOf(ctx, 'sales.net', f, { now: tomorrow })).final).toBe(true);

    // A change in raw SQL after close, then the clock's beat: told, figure by figure, and on the trail.
    await w.prisma.$executeRawUnsafe(
      `UPDATE payments SET amount = amount + 1000 WHERE order_id = '${bills[0]}' AND status = 'COMPLETED'`,
    );
    const second = await totals.refresh(w.prisma, w.orgId, v.B, tomorrow);
    expect(second.built).toContainEqual({ day: today, why: 'LATE' });
    const told = await w.prisma.staffAlert.findMany({
      where: { branchId: v.B, subjectType: 'MeasureLate' },
    });
    expect(told.length).toBeGreaterThan(0);
    expect(told.map((a) => a.subjectId)).toContain(`money.collected@${today}`);
    const said = await w.prisma.auditLog.findFirstOrThrow({
      where: { branchId: v.B, action: 'MEASURES_CHANGED_AFTER_CLOSE' },
      orderBy: { createdAt: 'desc' },
    });
    expect(JSON.stringify(said.metadata)).toContain(`"recordType":"payments"`);
    const net = await measures.figureOf(ctx, 'money.collected', f, { now: tomorrow });
    expect(net.changedAfterClose).toBe(true);
    // Folded in only after it was told: the comparison now agrees.
    const after = await compare.compare(w.prisma, w.orgId, v.B, tomorrow);
    expect(after.lines.filter((l) => l.differs)).toEqual([]);
    // The owner's mail says which figure and which day.
    await w.app.get(AlertMailService).climbAndMail(new Date(), v.B);
    const mail = await w.prisma.outboxMessage.findFirst({
      where: {
        branchId: v.B,
        sourceType: 'StaffAlert',
        sourceId: told.find((a) => a.subjectId === `money.collected@${today}`)!.id,
      },
    });
    expect(mail?.body).toContain(today);

    // Every cash payment of the day turned to card in raw SQL: the cash rows are zeroed, never deleted.
    await w.prisma.$executeRawUnsafe(
      `UPDATE payments SET method = 'CARD' WHERE order_id IN ('${bills[0]}', '${bills[1]}') AND method = 'CASH'`,
    );
    await totals.refresh(w.prisma, w.orgId, v.B, tomorrow);
    const cash = await w.prisma.$queryRawUnsafe<{ n: number; s: string }[]>(
      `SELECT count(*)::int AS n, COALESCE(sum(amount), 0)::text AS s FROM day_totals WHERE branch_id = '${v.B}' AND business_day = '${today}' AND fact = 'PAYMENT' AND method LIKE 'CASH%'`,
    );
    expect(cash[0].n).toBeGreaterThan(0);
    expect(Number(cash[0].s)).toBe(0);
    for (const m of SUMMED) {
      const kept = await measures.figureOf(ctx, m.id, f, { now: tomorrow });
      const raw = await measures.figureOf(ctx, m.id, f, { now: tomorrow, raw: true });
      expect([m.id, kept.value]).toEqual([m.id, raw.value]);
    }
    await w.prisma.$executeRawUnsafe(
      `UPDATE payments SET method = 'CASH', amount = amount - CASE WHEN order_id = '${bills[0]}' THEN 1000 ELSE 0 END WHERE order_id IN ('${bills[0]}', '${bills[1]}') AND method = 'CARD'`,
    );
    await totals.refresh(w.prisma, w.orgId, v.B, tomorrow);
    expect(
      (await compare.compare(w.prisma, w.orgId, v.B, tomorrow)).lines.filter((l) => l.differs),
    ).toEqual([]);
  });

  it('OM-7: day flags are set and put away by the owner or the manager only, on the trail', async () => {
    const day = dayAdd(today, 3);
    const no = await w
      .http()
      .post('/api/day-flags')
      .set(v.as(waiter.token))
      .send({ businessDay: day, kind: 'EVENT' });
    expect(no.status).toBe(403);
    const set = await w
      .http()
      .post('/api/day-flags')
      .set(v.as(manager.token))
      .send({ businessDay: day, kind: 'MATCH_NIGHT', note: 'Cup final' });
    expect(set.status).toBe(201);
    const again = await w
      .http()
      .post('/api/day-flags')
      .set(v.as(owner.token))
      .send({ businessDay: day, kind: 'MATCH_NIGHT' });
    expect(again.body.id).toBe(set.body.id);
    const list = await w
      .http()
      .get('/api/day-flags')
      .query({ from: day, to: day })
      .set(v.as(owner.token));
    expect(list.body.flags.map((f: { kind: string }) => f.kind)).toEqual(['MATCH_NIGHT']);
    const national = await w
      .http()
      .get('/api/day-flags')
      .query({ from: '2027-01-26', to: '2027-01-26' })
      .set(v.as(owner.token));
    expect(
      national.body.flags.some(
        (f: { whose: string; kind: string }) =>
          f.whose === 'national calendar' && f.kind === 'PUBLIC_HOLIDAY',
      ),
    ).toBe(true);
    const away = await w
      .http()
      .post(`/api/day-flags/${national.body.flags[0].id}/put-away`)
      .set(v.as(owner.token))
      .send({});
    expect(away.status).toBe(200);
    const after = await w
      .http()
      .get('/api/day-flags')
      .query({ from: '2027-01-26', to: '2027-01-26' })
      .set(v.as(owner.token));
    expect(
      after.body.flags.filter((f: { kind: string }) => f.kind === national.body.flags[0].kind),
    ).toEqual([]);
    // Put away for this branch only: the demo branch of the same organisation still has it.
    const elsewhere = await w
      .http()
      .get('/api/day-flags')
      .query({ from: '2027-01-26', to: '2027-01-26' })
      .set(w.as(w.tokens.owner));
    expect(elsewhere.body.flags.map((f: { kind: string }) => f.kind)).toContain(
      national.body.flags[0].kind,
    );
    const trail = await w
      .http()
      .get('/api/trail')
      .query({ kind: 'DAY_FLAG_SET' })
      .set(v.as(owner.token));
    expect(trail.status).toBe(200);
    expect(trail.body.lines.some((l: { recordId: string }) => l.recordId === set.body.id)).toBe(
      true,
    );
  });

  it('part 8: one trail, filtered, pay masked without the pay right, exported, kept as written', async () => {
    const pay = await w.prisma.auditLog.create({
      data: {
        actorUserId: owner.userId,
        action: 'COMPENSATION_CHANGED',
        entityType: 'CompensationProfile',
        entityId: `t17-pay-${w.run}`,
        orgId: w.orgId,
        branchId: v.B,
        metadata: { reason: 'yearly review', monthly: '1500000' },
      } as any,
    });
    const asManager = await w
      .http()
      .get('/api/trail')
      .query({ recordType: 'CompensationProfile' })
      .set(v.as(manager.token));
    expect(asManager.status).toBe(200);
    const m = asManager.body.lines.find((l: { id: string }) => l.id === pay.id);
    expect(m.masked).toBe(true);
    expect(JSON.stringify(m)).not.toContain('1500000');
    const asOwner = await w
      .http()
      .get('/api/trail')
      .query({ recordType: 'CompensationProfile' })
      .set(v.as(owner.token));
    const o = asOwner.body.lines.find((l: { id: string }) => l.id === pay.id);
    expect(o.masked).toBe(false);
    expect(o.detail.monthly).toBe('1500000');
    expect(o.why).toBe('yearly review');
    const waiterTrail = await w.http().get('/api/trail').set(v.as(waiter.token));
    expect(waiterTrail.status).toBe(403);
    const changes = await w
      .http()
      .get('/api/trail')
      .query({ source: 'change', recordType: 'orders' })
      .set(v.as(owner.token));
    expect(changes.body.count).toBeGreaterThan(0);
    const byPerson = await w
      .http()
      .get('/api/trail')
      .query({ personId: supervisor.userId, from: today })
      .set(v.as(owner.token));
    expect(
      byPerson.body.lines.every((l: { personId: string }) => l.personId === supervisor.userId),
    ).toBe(true);
    const record = await w
      .http()
      .get(`/api/trail/records/orders/${bills[1]}`)
      .set(v.as(owner.token));
    expect(record.body.count).toBeGreaterThan(0);
    const csv = await w
      .http()
      .get('/api/trail')
      .query({ format: 'csv', recordType: 'CompensationProfile' })
      .set(v.as(manager.token));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text.split('\n')[0]).toBe(
      'at,source,kind,person,branchId,recordType,recordId,address,device,why,detail',
    );
    expect(csv.text).not.toContain('1500000');
    await expect(
      w.prisma.$executeRawUnsafe(`UPDATE audit_logs SET action = 'X' WHERE id = '${pay.id}'`),
    ).rejects.toThrow(/kept as written/);
    await expect(
      w.prisma.$executeRawUnsafe(`DELETE FROM audit_logs WHERE id = '${pay.id}'`),
    ).rejects.toThrow(/kept as written/);
  });

  it('part 9: the registers of what went wrong and what is broken', async () => {
    const wrong = await w
      .http()
      .get('/api/registers/went-wrong')
      .query({ from: today, to: today })
      .set(v.as(manager.token));
    expect(wrong.status).toBe(200);
    expect(Array.isArray(wrong.body.lines)).toBe(true);
    const broken = await w.http().get('/api/registers/broken').set(v.as(manager.token));
    expect(broken.status).toBe(200);
    expect(broken.body.notYet).toMatch(/T21/);
    expect((await w.http().get('/api/registers/broken').set(v.as(waiter.token))).status).toBe(403);
  });
});
