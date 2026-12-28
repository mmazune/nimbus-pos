import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma';

/**
 * BG2 — Global Audit Timeline (e2e). The unified approvals inbox this file also tested was
 * removed in K4 part 2 (no screen called it; `approval-requests` and each source's own route
 * decide). Runs against the seeded throwaway database.
 *
 * Strategy:
 *  - Create real Discount approval rows via the POS endpoints (M12) and decide them on the
 *    discount's own routes.
 *  - Confirm the audit timeline read API surfaces the resulting events.
 *  - Confirm permission denial for a role without `audit:read`.
 */
describe('BG2 Audit Timeline (e2e)', () => {
    let app: INestApplication;
    let _prisma: PrismaService;
    let ownerToken: string;
    let chefToken: string;
    let orgId: string;
    let branchId: string;
    let menuItemId: string;

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        app.setGlobalPrefix('api');
        app.useGlobalPipes(
            new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
        );
        await app.init();

        _prisma = moduleFixture.get(PrismaService);

        const ownerLogin = await request(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: 'owner@demo.local', password: 'Owner#123' });
        expect([200, 201]).toContain(ownerLogin.status);
        ownerToken = ownerLogin.body.accessToken;

        const me = await request(app.getHttpServer())
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${ownerToken}`)
            .expect(200);
        const ctx = me.body.context ?? me.body.memberships?.[0];
        orgId = ctx.defaultOrganizationId ?? ctx.organizationId ?? ctx.orgId;
        branchId = ctx.defaultBranchId ?? ctx.branchId;
        expect(orgId).toBeDefined();
        expect(branchId).toBeDefined();

        // Chef has no audit:read → used to assert 403
        const chefLogin = await request(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: 'chef@demo.local', password: 'Chef#123' });
        expect([200, 201]).toContain(chefLogin.status);
        chefToken = chefLogin.body.accessToken;

        const menuRes = await request(app.getHttpServer())
            .get('/api/menu/items')
            .set('Authorization', `Bearer ${ownerToken}`)
            .set('X-Branch-Id', branchId);
        const items = menuRes.body?.data || menuRes.body || [];
        menuItemId = items[0]?.id;
        expect(menuItemId).toBeDefined();
    }, 90000);

    afterAll(async () => {
        await app.close();
    });

    /** Helper: create a PENDING discount (large value) via the POS flow. */
    async function createPendingDiscount(reason: string): Promise<string> {
        const orderRes = await request(app.getHttpServer())
            .post('/api/pos/orders')
            .set('Authorization', `Bearer ${ownerToken}`)
            .set('X-Branch-Id', branchId)
            .send({ serviceType: 'DINE_IN' })
            .expect(201);
        const orderId = orderRes.body.id;

        await request(app.getHttpServer())
            .post(`/api/pos/orders/${orderId}/items`)
            .set('Authorization', `Bearer ${ownerToken}`)
            .set('X-Branch-Id', branchId)
            .send({ menuItemId, quantity: 3 })
            .expect(201);

        const discountRes = await request(app.getHttpServer())
            .post(`/api/pos/orders/${orderId}/discounts`)
            .set('Authorization', `Bearer ${ownerToken}`)
            .set('X-Branch-Id', branchId)
            .send({ type: 'FIXED', value: 15000, reason })
            .expect(201);
        expect(discountRes.body.status).toBe('PENDING');
        return discountRes.body.id as string;
    }

    // K4 part 2: the unified inbox (/api/approvals) is removed. Every source it decided has its
    // own route; the discount's are used here, so the audit timeline below still has decisions
    // to read: DISCOUNT_REJECTED and DISCOUNT_APPROVED, written by the discounts module itself.

    describe('A discount decided on its own routes', () => {
        it('rejects a pending discount', async () => {
            const id = await createPendingDiscount(`bg2-reject-${Date.now()}`);
            const res = await request(app.getHttpServer())
                .post(`/api/pos/discounts/${id}/reject`)
                .set('Authorization', `Bearer ${ownerToken}`)
                .set('X-Branch-Id', branchId)
                .send({ rejectionReason: 'bg2 audit timeline' })
                .expect(200);
            expect(res.body.status).toBe('REJECTED');
        });

        it('approves a pending discount', async () => {
            const id = await createPendingDiscount(`bg2-approve-${Date.now()}`);
            const res = await request(app.getHttpServer())
                .post(`/api/pos/discounts/${id}/approve`)
                .set('Authorization', `Bearer ${ownerToken}`)
                .set('X-Branch-Id', branchId)
                .send({})
                .expect(200);
            expect(res.body.status).toBe('APPROVED');
        });

        it('the removed inbox answers 404', async () => {
            await request(app.getHttpServer())
                .get('/api/approvals')
                .set('Authorization', `Bearer ${ownerToken}`)
                .set('X-Branch-Id', branchId)
                .expect(404);
        });
    });

    // ── Audit timeline ──

    describe('GET /api/audit/timeline', () => {
        it('returns the DISCOUNT_ decisions just made', async () => {
            const res = await request(app.getHttpServer())
                .get('/api/audit/timeline?actionPrefix=DISCOUNT_&pageSize=100')
                .set('Authorization', `Bearer ${ownerToken}`)
                .set('X-Branch-Id', branchId)
                .expect(200);

            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.total).toBeGreaterThan(0);
            const actions: string[] = res.body.data.map((r: { action: string }) => r.action);
            expect(actions).toEqual(expect.arrayContaining(['DISCOUNT_APPROVED', 'DISCOUNT_REJECTED']));
            const first = res.body.data[0];
            expect(first.orgId).toBe(orgId);
            expect(first.sourceModule).toBe('discounts');
        });

        it('filter by exact action + dateFrom returns recent rows', async () => {
            const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
            const res = await request(app.getHttpServer())
                .get(`/api/audit/timeline?action=DISCOUNT_APPROVED&dateFrom=${encodeURIComponent(since)}`)
                .set('Authorization', `Bearer ${ownerToken}`)
                .set('X-Branch-Id', branchId)
                .expect(200);
            expect(res.body.data.length).toBeGreaterThan(0);
            for (const r of res.body.data) {
                expect(r.action).toBe('DISCOUNT_APPROVED');
                expect(new Date(r.timestamp).getTime()).toBeGreaterThanOrEqual(new Date(since).getTime());
            }
        });

        it('returns 403 for a role without audit:read', async () => {
            await request(app.getHttpServer())
                .get('/api/audit/timeline')
                .set('Authorization', `Bearer ${chefToken}`)
                .set('X-Branch-Id', branchId)
                .expect(403);
        });
    });
});
