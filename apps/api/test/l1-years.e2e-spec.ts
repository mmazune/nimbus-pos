import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { ensureCompany } from '../src/common/money/bill-store';

/**
 * L1 part 2: years and months. A year of the company's own (July to June unless it says
 * otherwise), twelve months that cannot overlap (G-6). Open, locked, and opened again by two
 * different people with a reason that stays.
 */
jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let accountant: P;
let accountant2: P;
let owner: P;
let manager: P;
let le: string;

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'L1-YEARS');
  accountant = await v.person('Accountant', 'Irene');
  accountant2 = await v.person('Accountant', 'Grace');
  owner = await v.person('Owner', 'Joseph');
  manager = await v.person('Manager', 'Naomi');
  le = await ensureCompany(w.prisma as any, w.orgId, v.B);
});

afterAll(async () => {
  await w?.app.close();
});

describe('Part 2: a year of the company with twelve months', () => {
  it('July to June by default: the year that holds 5 November 2026 is 2026-27, its fifth month is November', async () => {
    const r = await w
      .http()
      .post('/api/accounting/years')
      .set(v.as(accountant.token))
      .send({ day: '2026-11-05' });
    expect(r.status).toBe(201);
    const y = r.body.year;
    expect(y).toMatchObject({ name: '2026-27', legalEntityId: le });
    expect(day(new Date(y.startsOn))).toBe('2026-07-01');
    expect(day(new Date(y.endsOn))).toBe('2027-06-30');
    expect(y.periods).toHaveLength(12);
    const months = y.periods.map((m: any) => [
      m.number,
      day(new Date(m.startsOn)),
      day(new Date(m.endsOn)),
    ]);
    expect(months[0]).toEqual([1, '2026-07-01', '2026-07-31']);
    expect(months[4]).toEqual([5, '2026-11-01', '2026-11-30']);
    expect(months[7]).toEqual([8, '2027-02-01', '2027-02-28']);
    expect(months[11]).toEqual([12, '2027-06-01', '2027-06-30']);
    // Each month starts the day after the one before ends: no gap, no overlap.
    for (let i = 1; i < 12; i++) {
      const prevEnd = new Date(y.periods[i - 1].endsOn).getTime();
      expect(new Date(y.periods[i].startsOn).getTime() - prevEnd).toBe(86400_000);
    }
    // Asked again, the same year comes back.
    const again = await w
      .http()
      .post('/api/accounting/years')
      .set(v.as(accountant.token))
      .send({ day: '2027-03-09' });
    expect(again.status).toBe(201);
    expect(again.body).toMatchObject({ made: false, year: { id: y.id } });
    // The manager reads them and does not make them.
    expect((await w.http().get('/api/accounting/years').set(v.as(manager.token))).status).toBe(200);
    expect(
      (
        await w
          .http()
          .post('/api/accounting/years')
          .set(v.as(manager.token))
          .send({ day: '2028-01-01' })
      ).status,
    ).toBe(403);
  });

  /** An organisation of its own, so a second company never sits beside the seed's one. */
  const otherOrg = async (label: string) =>
    (
      await w.prisma.organization.create({
        data: { name: `L1 Years ${label} ${w.run}`, slug: `l1-years-${label.toLowerCase()}-${w.run}` } as any,
      })
    ).id;

  it('a company whose year starts in January has calendar years', async () => {
    const id = `lel1cal${w.run}`;
    const org = await otherOrg('CAL');
    await w.prisma.$executeRaw`
      INSERT INTO legal_entities (id, org_id, legal_name, year_starts_month, updated_at)
      VALUES (${id}, ${org}, 'Calendar Company Ltd', 1, CURRENT_TIMESTAMP)`;
    const r = await w.prisma.$queryRaw<
      { y: string }[]
    >`SELECT l1_year_for(${id}, DATE '2027-05-20') AS y`;
    const y = await w.prisma.fiscalYear.findUniqueOrThrow({
      where: { id: r[0].y },
      include: { periods: true },
    });
    expect(y.name).toBe('2027');
    expect(day(y.startsOn)).toBe('2027-01-01');
    expect(day(y.endsOn)).toBe('2027-12-31');
    expect(y.periods).toHaveLength(12);
  });

  it('two writers making the same year at the same moment make one year of twelve months', async () => {
    const id = `lel1race${w.run}`;
    const org = await otherOrg('RACE');
    await w.prisma.$executeRaw`
      INSERT INTO legal_entities (id, org_id, legal_name, updated_at) VALUES (${id}, ${org}, 'Race Company Ltd', CURRENT_TIMESTAMP)`;
    const ids = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        w.prisma.$transaction(async (tx) => {
          const r = await tx.$queryRaw<
            { y: string }[]
          >`SELECT l1_year_for(${id}, ${`2026-0${(i % 9) + 1}-15`}::date) AS y`;
          return r[0].y;
        }),
      ),
    );
    const years = await w.prisma.fiscalYear.findMany({ where: { legalEntityId: id } });
    // January to June 2026 fall in 2025-26; July to September in 2026-27.
    expect(years.map((y) => y.name).sort()).toEqual(['2025-26', '2026-27']);
    expect(new Set(ids).size).toBe(2);
    expect(await w.prisma.fiscalPeriod.count({ where: { legalEntityId: id } })).toBe(24);
  });
});

describe('Part 2: open, locked, opened again by two people with a reason that stays', () => {
  it('locks, refuses the asker as the second person, and opens again on another yes', async () => {
    const nov = await w.prisma.fiscalPeriod.findFirstOrThrow({
      where: { legalEntityId: le, startsOn: new Date('2026-11-01') },
    });
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/months/${nov.id}/lock`)
          .set(v.as(manager.token))
          .send({})
      ).status,
    ).toBe(403);
    const lock = await w
      .http()
      .post(`/api/accounting/months/${nov.id}/lock`)
      .set(v.as(accountant.token))
      .send({ reason: 'November is done' });
    expect(lock.status).toBe(201);
    expect(lock.body.month.status).toBe('LOCKED');
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/months/${nov.id}/lock`)
          .set(v.as(accountant.token))
          .send({})
      ).status,
    ).toBe(409);
    // Nobody asked: no yes can be given.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/months/${nov.id}/reopen`)
          .set(v.as(owner.token))
          .send({})
      ).status,
    ).toBe(409);
    // An ask needs a reason.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/months/${nov.id}/reopen-requests`)
          .set(v.as(accountant.token))
          .send({})
      ).status,
    ).toBe(400);
    const ask = await w
      .http()
      .post(`/api/accounting/months/${nov.id}/reopen-requests`)
      .set(v.as(accountant.token))
      .send({ reason: 'The landlord sent November rent late' });
    expect(ask.status).toBe(201);
    // One ask at a time.
    expect(
      (
        await w
          .http()
          .post(`/api/accounting/months/${nov.id}/reopen-requests`)
          .set(v.as(accountant2.token))
          .send({ reason: 'again' })
      ).status,
    ).toBe(409);
    // The one who asked cannot say yes.
    const self = await w
      .http()
      .post(`/api/accounting/months/${nov.id}/reopen`)
      .set(v.as(accountant.token))
      .send({});
    expect(self.status).toBe(409);
    expect(self.body.message?.code ?? self.body.code).toBe('SAME_PERSON');
    // A second person (the owner) says yes.
    const yes = await w
      .http()
      .post(`/api/accounting/months/${nov.id}/reopen`)
      .set(v.as(owner.token))
      .send({});
    expect(yes.status).toBe(201);
    expect(yes.body.month.status).toBe('OPEN');
    expect(yes.body.event).toMatchObject({
      kind: 'REOPENED',
      byId: accountant.userId,
      approvedById: owner.userId,
      reason: 'The landlord sent November rent late',
      answersId: ask.body.id,
    });
    const ev = await w
      .http()
      .get(`/api/accounting/months/${nov.id}/events`)
      .set(v.as(manager.token));
    expect(ev.status).toBe(200);
    expect(ev.body.events.map((e: any) => e.kind)).toEqual(['LOCKED', 'REOPEN_ASKED', 'REOPENED']);
  });

  it('what happened to a month cannot be changed or removed, and the database refuses one person twice', async () => {
    const m = await w.prisma.periodEvent.findFirstOrThrow({
      where: { kind: 'REOPENED', approvedById: owner.userId },
    });
    await expect(
      w.prisma.$executeRaw`UPDATE period_events SET reason = 'nothing' WHERE id = ${m.id}`,
    ).rejects.toThrow(/G-2/);
    await expect(
      w.prisma.$executeRaw`DELETE FROM period_events WHERE id = ${m.id}`,
    ).rejects.toThrow(/G-2/);
    await expect(
      w.prisma.$executeRaw`
        INSERT INTO period_events (id, org_id, period_id, kind, reason, by_id, approved_by_id, answers_id)
        VALUES (${'pe' + w.run}, ${w.orgId}, ${m.periodId}, 'REOPENED', 'x', ${owner.userId}, ${owner.userId}, ${m.answersId})`,
    ).rejects.toThrow(/period_events_g10_two_people/);
  });
});
