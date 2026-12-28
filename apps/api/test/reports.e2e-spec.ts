import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma';

/**
 * M20 Reporting + Exports e2e tests, after K4 part 4: the 24 POST generators are gone (no screen
 * called them; their questions are in the report book), so a run is made here the way the old
 * generators left one: a COMPLETED report_runs row with its summary. What stays is tested on it:
 * list, get, export, download and the catalogue. Requires the seeded DB.
 */
describe('Reports (e2e)', () => {
  let app: INestApplication;
  let moduleFixture: TestingModule;
  let prisma: PrismaService;
  let ownerToken: string;
  let chefToken: string;
  let branchId: string;
  const createdRunIds: string[] = [];
  const createdArtifactIds: string[] = [];

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    // Login as owner (all permissions)
    const ownerLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'owner@demo.local', password: 'Owner#123' });
    ownerToken = ownerLogin.body.accessToken;

    // Login as chef (limited permissions — no report access)
    const chefLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'chef@demo.local', password: 'Chef#123' });
    chefToken = chefLogin.body.accessToken;

    // Get branch ID
    const me = await request(app.getHttpServer())
      .get('/api/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    branchId =
      me.body.defaultBranch?.id ||
      me.body.organizations?.[0]?.branches?.[0]?.id ||
      me.body.branches?.[0]?.id ||
      me.body.memberships?.[0]?.branchId;

    // A run as the old daily-sales generator left it.
    const branch = await prisma.branch.findUniqueOrThrow({ where: { id: branchId } });
    const owner = await prisma.user.findFirstOrThrow({ where: { email: 'owner@demo.local' } });
    const now = new Date();
    const run = await prisma.reportRun.create({
      data: {
        orgId: (branch as any).organizationId ?? (branch as any).orgId,
        branchId,
        reportType: 'DAILY_SALES',
        reportWindow: 'DAY',
        requestedById: owner.id,
        status: 'COMPLETED',
        dateFrom: new Date(now.getTime() - 24 * 3600_000),
        dateTo: now,
        rowCount: 3,
        summary: {
          grossSales: '118000.00',
          netSales: '100000.00',
          taxTotal: '18000.00',
          discountTotal: '0.00',
          orderCount: 3,
          avgOrderValue: '39333.33',
          refundTotal: '0.00',
          refundCount: 0,
          paymentBreakdown: { CASH: '70000.00', MOMO: '48000.00' },
        },
        generatedAt: now,
      },
    });
    createdRunIds.push(run.id);
  }, 30000);

  afterAll(async () => {
    if (createdArtifactIds.length > 0) {
      await prisma.exportArtifact.deleteMany({
        where: { id: { in: createdArtifactIds } },
      });
    }
    if (createdRunIds.length > 0) {
      await prisma.reportRun.deleteMany({
        where: { id: { in: createdRunIds } },
      });
    }
    await app.close();
  }, 30000);

  // ── List Reports ──

  it('GET /api/reports — should list reports with pagination', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/reports')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-branch-id', branchId)
      .query({ page: 1, pageSize: 10 });

    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.total).toBeGreaterThanOrEqual(1);
    expect(res.body.page).toBe(1);
  });

  // ── Get Report By ID ──

  it('GET /api/reports/:id — should get report by id', async () => {
    const runId = createdRunIds[0];
    const res = await request(app.getHttpServer())
      .get(`/api/reports/${runId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-branch-id', branchId);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(runId);
    expect(res.body.reportType).toBe('DAILY_SALES');
  });

  // ── Export ──

  it('POST /api/reports/export — should create CSV export', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/reports/export')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-branch-id', branchId)
      .send({ reportRunId: createdRunIds[0], format: 'CSV' });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('READY');
    expect(res.body.format).toBe('CSV');
    createdArtifactIds.push(res.body.id);
  });

  // ── Download Export ──

  it('GET /api/reports/exports/:id/download — should download export file', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/reports/exports/${createdArtifactIds[0]}/download`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-branch-id', branchId);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment/);
    expect(res.text).toContain('Gross Sales,118000.00');
  });

  // ── 403 / 401 ──

  it('GET /api/reports — 403 for chef', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/reports')
      .set('Authorization', `Bearer ${chefToken}`)
      .set('x-branch-id', branchId);

    expect(res.status).toBe(403);
  });

  it('GET /api/reports — 401 without token', async () => {
    const res = await request(app.getHttpServer()).get('/api/reports');
    expect(res.status).toBe(401);
  });

  // ── Export for non-existent report ──

  it('POST /api/reports/export — 404 for non-existent report', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/reports/export')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-branch-id', branchId)
      .send({ reportRunId: 'non-existent-id', format: 'CSV' });

    expect(res.status).toBe(404);
  });

  // ── K4: the old generators are gone ──

  it('the 24 old generator routes answer 404 (K4 part 4)', async () => {
    for (const p of [
      'shift-end',
      'daily-sales',
      'sales-by-category',
      'event-summary',
      'staff-operations',
    ]) {
      const res = await request(app.getHttpServer())
        .post(`/api/reports/${p}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId)
        .send({ reportWindow: 'DAY' });
      expect([p, res.status]).toEqual([p, 404]);
    }
  });

  // ── Report Catalog ──

  it('GET /api/reports/catalog — every entry kept; the old generators marked MOVED with their report-book key', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/reports/catalog')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-branch-id', branchId);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(37);
    const byKey = Object.fromEntries(res.body.map((e: any) => [e.key, e]));
    expect(byKey.DAILY_SALES).toMatchObject({ status: 'MOVED', reportBook: 'day' });
    expect(byKey.EVENT_SUMMARY).toMatchObject({ status: 'MOVED', reportBook: 'event-summary' });
    expect(byKey.HIGH_RISK_ACTORS).toMatchObject({ status: 'MOVED', reportBook: null });
    expect(res.body.filter((e: any) => e.status === 'MOVED')).toHaveLength(24);
    for (const e of res.body) {
      expect(e.key).toBeDefined();
      expect(e.title).toBeDefined();
      expect(e.status).toBeDefined();
      expect(e.permission).toBeDefined();
    }
  });

  it('GET /api/reports/catalog — 403 for chef', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/reports/catalog')
      .set('Authorization', `Bearer ${chefToken}`)
      .set('x-branch-id', branchId);

    expect(res.status).toBe(403);
  });
});
