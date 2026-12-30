import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma';
import { companyIdOf } from '../src/common/money/bill-store';

describe('Ledger (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ownerToken: string;
  let accountantToken: string;
  let chefToken: string;
  let branchId: string;

  // IDs captured during tests
  let journalId: string;
  let reversalJournalId: string;
  let accountId1: string;
  let accountId2: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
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

    // Login as owner
    const ownerLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'owner@demo.local', password: 'Owner#123' });
    ownerToken = ownerLogin.body.accessToken;

    // Login as chef (limited perms — for 403 tests)
    const chefLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'chef@demo.local', password: 'Chef#123' });
    chefToken = chefLogin.body.accessToken;

    // Resolve branch
    const me = await request(app.getHttpServer())
      .get('/api/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    branchId =
      me.body.defaultBranch?.id ||
      me.body.organizations?.[0]?.branches?.[0]?.id ||
      me.body.branches?.[0]?.id ||
      me.body.memberships?.[0]?.branchId;

    if (!branchId) {
      const branch = await prisma.branch.findFirst();
      branchId = branch!.id;
    }

    // L1 part 7: the books are written by the accountant.
    const accLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'accountant@demo.local', password: 'Accountant#123' });
    accountantToken = accLogin.body.accessToken;

    // L1: two accounts of the company's chart that are open to hands (G-4), P-90's own pair.
    const branchRow = await prisma.branch.findUniqueOrThrow({ where: { id: branchId } });
    const a1 = await prisma.account.findFirstOrThrow({
      where: { orgId: branchRow.organizationId, legalEntityId: companyIdOf(branchRow.organizationId), code: '6830' },
    });
    const a2 = await prisma.account.findFirstOrThrow({
      where: { orgId: branchRow.organizationId, legalEntityId: companyIdOf(branchRow.organizationId), code: '6820' },
    });
    accountId1 = a1.id;
    accountId2 = a2.id;
  }, 60000);

  afterAll(async () => {
    // L1: posted entries are never removed (G-2), so this suite leaves its entries in the books
    // of its throwaway database. Only the posting runs and errors it made are cleaned up.
    void journalId;
    void reversalJournalId;
    // Clean up any posting runs/errors created during tests
    const org = await prisma.organization.findFirst();
    if (org) {
      const testRuns = await prisma.postingRun.findMany({
        where: { orgId: org.id, sourceKey: { startsWith: 'E2E_' } },
      });
      for (const run of testRuns) {
        await prisma.postingError.deleteMany({ where: { postingRunId: run.id } });
      }
      await prisma.postingRun.deleteMany({
        where: { orgId: org.id, sourceKey: { startsWith: 'E2E_' } },
      });
    }
    await app.close();
  }, 30000);

  // ── Create Journal ──

  describe('POST /api/accounting/journals', () => {
    it('should create a balanced journal entry', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/accounting/journals')
        .set('Authorization', `Bearer ${accountantToken}`)
        .set('x-branch-id', branchId)
        .send({
          journalDate: '2024-01-15',
          reference: 'E2E-Opening Balance',
          description: 'E2e opening balance test',
          lines: [
            {
              accountId: accountId1,
              direction: 'DEBIT',
              amount: '500.00',
              description: 'Cash debit',
            },
            {
              accountId: accountId2,
              direction: 'CREDIT',
              amount: '500.00',
              description: 'Revenue credit',
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.journalNumber).toBeDefined();
      expect(res.body.status).toBe('POSTED');
      expect(res.body.lines).toHaveLength(2);
      journalId = res.body.id;
    });

    it('should reject unbalanced journal', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/accounting/journals')
        .set('Authorization', `Bearer ${accountantToken}`)
        .set('x-branch-id', branchId)
        .send({
          journalDate: '2024-01-15',
          reference: 'E2E-Unbalanced',
          lines: [
            {
              accountId: accountId1,
              direction: 'DEBIT',
              amount: '500.00',
            },
            {
              accountId: accountId2,
              direction: 'CREDIT',
              amount: '300.00',
            },
          ],
        });

      expect(res.status).toBe(400);
    });

    it('should reject lines with fewer than 2 entries', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/accounting/journals')
        .set('Authorization', `Bearer ${accountantToken}`)
        .set('x-branch-id', branchId)
        .send({
          journalDate: '2024-01-15',
          reference: 'E2E-Single-Line',
          lines: [
            {
              accountId: accountId1,
              direction: 'DEBIT',
              amount: '100.00',
            },
          ],
        });

      expect(res.status).toBe(400);
    });

    it('should reject missing journalDate', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/accounting/journals')
        .set('Authorization', `Bearer ${accountantToken}`)
        .set('x-branch-id', branchId)
        .send({
          reference: 'E2E-NoDate',
          lines: [
            { accountId: accountId1, direction: 'DEBIT', amount: '100.00' },
            { accountId: accountId2, direction: 'CREDIT', amount: '100.00' },
          ],
        });

      expect(res.status).toBe(400);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/accounting/journals')
        .set('x-branch-id', branchId)
        .send({
          journalDate: '2024-01-15',
          lines: [
            { accountId: accountId1, direction: 'DEBIT', amount: '100.00' },
            { accountId: accountId2, direction: 'CREDIT', amount: '100.00' },
          ],
        });

      expect(res.status).toBe(401);
    });

    it('should return 403 for user without create permission', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/accounting/journals')
        .set('Authorization', `Bearer ${chefToken}`)
        .set('x-branch-id', branchId)
        .send({
          journalDate: '2024-01-15',
          reference: 'E2E-Chef',
          lines: [
            { accountId: accountId1, direction: 'DEBIT', amount: '100.00' },
            { accountId: accountId2, direction: 'CREDIT', amount: '100.00' },
          ],
        });

      expect(res.status).toBe(403);
    });
  });

  // ── List Journals ──

  describe('GET /api/accounting/journals', () => {
    it('should list journals with pagination', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/journals')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.total).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('should filter by status', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/journals?status=POSTED')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(200);
      for (const j of res.body.data) {
        expect(j.status).toBe('POSTED');
      }
    });

    it('should support skip/take pagination', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/journals?skip=0&take=5')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(5);
    });

    it('should return 401 without auth', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/journals')
        .set('x-branch-id', branchId);

      expect(res.status).toBe(401);
    });
  });

  // ── Get Journal By ID ──

  describe('GET /api/accounting/journals/:id', () => {
    it('should return journal detail with lines', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/accounting/journals/${journalId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(journalId);
      expect(res.body.lines).toBeDefined();
      expect(res.body.lines.length).toBeGreaterThanOrEqual(2);
    });

    it('should return 404 for nonexistent journal', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/journals/nonexistent-id')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(404);
    });
  });

  // ── Reverse Journal ──

  describe('POST /api/accounting/journals/:id/reverse', () => {
    it('should reverse a posted journal', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/accounting/journals/${journalId}/reverse`)
        .set('Authorization', `Bearer ${accountantToken}`)
        .set('x-branch-id', branchId)
        .send({ reason: 'E2E correction' });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.reversedFromId).toBe(journalId);
      expect(res.body.status).toBe('POSTED');
      reversalJournalId = res.body.id;
    });

    it('should reject double-reverse on already reversed journal', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/accounting/journals/${journalId}/reverse`)
        .set('Authorization', `Bearer ${accountantToken}`)
        .set('x-branch-id', branchId)
        .send({ reason: 'Double reverse attempt' });

      expect(res.status).toBe(409);
    });

    it('should return 404 for nonexistent journal', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/accounting/journals/nonexistent-id/reverse')
        .set('Authorization', `Bearer ${accountantToken}`)
        .set('x-branch-id', branchId)
        .send({});

      expect(res.status).toBe(404);
    });

    it('should return 403 for unauthorized user', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/accounting/journals/${journalId}/reverse`)
        .set('Authorization', `Bearer ${chefToken}`)
        .set('x-branch-id', branchId)
        .send({});

      expect(res.status).toBe(403);
    });
  });

  // ── Posting Replay ──

  // T16A part 0: the replay wrote a journal of 0.01 and marked the paper posted. It is gone.
  describe('POST /api/accounting/posting/replay', () => {
    const counts = async () => ({
      runs: await prisma.postingRun.count(),
      errors: await prisma.postingError.count(),
      journals: await prisma.journalEntry.count(),
      lines: await prisma.journalLine.count(),
    });

    it('answers 410 and writes nothing, with a body or without one', async () => {
      const before = await counts();
      for (const body of [{ sourceKey: 'ORDER_REVENUE', sourceDocumentId: 'e2e-doc-001' }, {}]) {
        const res = await request(app.getHttpServer())
          .post('/api/accounting/posting/replay')
          .set('Authorization', `Bearer ${ownerToken}`)
          .set('x-branch-id', branchId)
          .send(body);
        expect(res.status).toBe(410);
        expect(res.body.code).toBe('POSTING_REPLAY_GONE');
      }
      expect(await counts()).toEqual(before);
    });
  });

  // ── Posting Runs ──

  describe('GET /api/accounting/posting-runs', () => {
    it('should list posting runs', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/posting-runs')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.total).toBeGreaterThanOrEqual(0);
    });

    it('should return 401 without auth', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/posting-runs')
        .set('x-branch-id', branchId);

      expect(res.status).toBe(401);
    });
  });

  // ── Posting Errors ──

  describe('GET /api/accounting/posting-errors', () => {
    it('should list posting errors', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/posting-errors')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.total).toBeGreaterThanOrEqual(0);
    });

    it('should filter errors by status', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/posting-errors?status=OPEN')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(200);
      for (const err of res.body.data) {
        expect(err.status).toBe('OPEN');
      }
    });
  });

  describe('GET /api/accounting/posting-errors/:id', () => {
    it('should return posting error detail', async () => {
      // First get an error id from the list
      const list = await request(app.getHttpServer())
        .get('/api/accounting/posting-errors?status=OPEN')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      if (list.body.data.length > 0) {
        const errorId = list.body.data[0].id;
        const res = await request(app.getHttpServer())
          .get(`/api/accounting/posting-errors/${errorId}`)
          .set('Authorization', `Bearer ${ownerToken}`)
          .set('x-branch-id', branchId);

        expect(res.status).toBe(200);
        expect(res.body.id).toBe(errorId);
        expect(res.body.postingRun).toBeDefined();
      }
    });

    it('should return 404 for nonexistent error', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/accounting/posting-errors/nonexistent-id')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-branch-id', branchId);

      expect(res.status).toBe(404);
    });
  });
});
