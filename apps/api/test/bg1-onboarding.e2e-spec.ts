import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma';
import * as bcrypt from 'bcrypt';
import { plantInvitationToken, plantResetToken } from './support/t15-tokens';

/**
 * BG1 — Invitation Acceptance + Password Lifecycle + Frontline Staff Onboarding e2e.
 * Runs against the seeded Neon DB. Requires `pnpm db:seed` to have completed.
 */
describe('BG1 Invitation + Password + Frontline Onboarding (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ownerAccessToken: string;
  let ownerOrgId: string;
  let ownerBranchId: string;

  const uniq = `bg1-${Date.now()}`;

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

    prisma = moduleFixture.get(PrismaService);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'owner@demo.local', password: 'Owner#123' })
      .expect(201);
    ownerAccessToken = loginRes.body.accessToken;

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);

    const ownerMembership = meRes.body.memberships?.[0] ?? meRes.body.context;
    ownerOrgId = ownerMembership.organizationId ?? ownerMembership.orgId;
    ownerBranchId = ownerMembership.branchId;
    expect(ownerOrgId).toBeDefined();
    expect(ownerBranchId).toBeDefined();
  }, 60000);

  afterAll(async () => {
    await app.close();
  });

  // ── Invitation lifecycle ──

  describe('Invitation lifecycle', () => {
    let invitationId: string;
    let invitationToken: string;
    const inviteEmail = `manager-${uniq}@demo.local`;

    it('POST /api/onboarding/invitations — creates a tracked invitation row', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/onboarding/invitations')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({
          invitations: [
            {
              email: inviteEmail,
              roleName: 'Manager',
              firstName: 'BG1',
              lastName: 'Manager',
            },
          ],
        })
        .expect(201);

      const inv = res.body.invitations[0];
      expect(inv.invitationId).toBeDefined();
      // T15 2b(c): the answer never carries the token (it is accepted on a till, or by a link
      // a mailer sends); the test plants one it knows [emulation: the mailer's delivery].
      expect(JSON.stringify(res.body)).not.toMatch(/inv_[0-9a-f]/);
      invitationId = inv.invitationId;
      invitationToken = await plantInvitationToken(prisma as any, invitationId);

      const dbRow = await prisma.invitation.findUnique({ where: { id: invitationId } });
      expect(dbRow?.status).toBe('PENDING');
      expect(dbRow?.organizationId).toBe(ownerOrgId);
    }, 30000);

    it('POST /api/onboarding/invitations/:id/resend — rotates token, increments resendCount', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/onboarding/invitations/${invitationId}/resend`)
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({})
        .expect(201);

      // T15 2b(c): the new token is not shown; the old one stops working.
      expect(JSON.stringify(res.body)).not.toMatch(/inv_[0-9a-f]/);
      expect(res.body.resendCount).toBeGreaterThanOrEqual(1);
      const old = await request(app.getHttpServer())
        .post('/api/auth/invitations/accept')
        .send({ invitationToken, newPassword: 'BG1-Manager#Strong2026' });
      expect(old.status).toBe(404);
      invitationToken = await plantInvitationToken(prisma as any, invitationId);
    }, 30000);

    it('POST /api/auth/invitations/accept — completes invitation + sets password', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/invitations/accept')
        .send({
          invitationToken,
          newPassword: 'BG1-Manager#Strong2026',
        })
        .expect(200);

      expect(res.body.ok).toBe(true);
      expect(res.body.invitationId).toBe(invitationId);

      const dbRow = await prisma.invitation.findUnique({ where: { id: invitationId } });
      expect(dbRow?.status).toBe('ACCEPTED');
      expect(dbRow?.acceptedAt).not.toBeNull();
    }, 30000);

    it('POST /api/auth/invitations/accept — rejects already-accepted token (409)', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/invitations/accept')
        .send({ invitationToken, newPassword: 'AnotherStrong#Pass99' })
        .expect(409);
    }, 30000);

    it('Accepted user can login with new password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: inviteEmail, password: 'BG1-Manager#Strong2026' })
        .expect(201);
    }, 30000);

    it('PATCH /api/onboarding/invitations/:id/revoke — rejects accepted invitation (409)', async () => {
      await request(app.getHttpServer())
        .patch(`/api/onboarding/invitations/${invitationId}/revoke`)
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({ reason: 'test' })
        .expect(409);
    });
  });

  // ── Password lifecycle ──

  describe('Password lifecycle', () => {
    // T6: a user made for this spec (was the shared cashier@demo.local, whose password this
    // spec changed for every later spec — T4 finding C2).
    const targetEmail = `bg1-reset-${uniq}@example.test`;
    let resetToken: string;
    const exposeBefore = process.env.NIMBUS_EXPOSE_RESET_TOKENS;

    beforeAll(async () => {
      await prisma.user.create({
        data: {
          email: targetEmail,
          passwordHash: await bcrypt.hash(`BG1-${uniq}#Start`, 4),
          firstName: 'Reset',
          lastName: 'Subject',
        },
      });
      // Email delivery is not built; the dev delivery stub shows the token only when it is
      // turned on explicitly (T6 — it used to show it to anyone off production).
      process.env.NIMBUS_EXPOSE_RESET_TOKENS = 'true';
    });
    afterAll(() => {
      if (exposeBefore === undefined) delete process.env.NIMBUS_EXPOSE_RESET_TOKENS;
      else process.env.NIMBUS_EXPOSE_RESET_TOKENS = exposeBefore;
    });

    it('POST /api/auth/forgot-password — no token in the answer unless the dev stub is on (T6)', async () => {
      process.env.NIMBUS_EXPOSE_RESET_TOKENS = 'false';
      const res = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email: targetEmail })
        .expect(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.resetToken).toBeUndefined();
      process.env.NIMBUS_EXPOSE_RESET_TOKENS = 'true';
    });

    it('POST /api/auth/forgot-password — generic 200 for unknown email', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email: `nobody-${uniq}@nope.test` })
        .expect(200);
      expect(res.body.ok).toBe(true);
    });

    it('POST /api/auth/forgot-password — issues a reset token for a known user, never in the answer (T15 2b(c))', async () => {
      // the switch is on: before T15 it showed the token here
      const res = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email: targetEmail })
        .expect(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.resetToken).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toMatch(/prt_/);
      const user = await prisma.user.findUniqueOrThrow({ where: { email: targetEmail } });
      resetToken = await plantResetToken(prisma as any, user.id, 'FORGOT_PASSWORD');
    });

    it('POST /api/auth/reset-password — consumes token + lets user log in with new password', async () => {
      const newPassword = `Reset-${uniq}#Strong`;
      await request(app.getHttpServer())
        .post('/api/auth/reset-password')
        .send({ resetToken, newPassword })
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: targetEmail, password: newPassword })
        .expect(201);
    }, 30000);

    it('POST /api/auth/reset-password — rejects already-consumed token (409)', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/reset-password')
        .send({ resetToken, newPassword: 'Anything#Strong2026' })
        .expect(409);
    });
  });

  // ── Frontline staff one-call onboarding ──

  describe('Frontline staff onboarding', () => {
    const staffEmail = `cashier-${uniq}@demo.local`;
    const staffPwd = 'Frontline#Cashier2026';

    it('POST /api/hr/frontline-staff/onboard — creates user+membership+employee; PIN and password are set up by the person (T6)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/hr/frontline-staff/onboard')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .set('x-branch-id', ownerBranchId)
        .send({
          email: staffEmail,
          firstName: 'BG1',
          lastName: 'Cashier',
          phone: '+256700000200',
          roleName: 'Cashier',
          enablePasswordLogin: true,
          issueQuickPin: true,
          employee: {
            hireDate: new Date().toISOString().slice(0, 10),
            employmentType: 'PERMANENT',
          },
        })
        .expect(201);

      expect(res.body.ok).toBe(true);
      expect(res.body.user.mustChangePassword).toBe(false);
      expect(res.body.employee.id).toBeDefined();
      expect(res.body.membership.id).toBeDefined();
      expect(res.body.quickPin.pin).toBeUndefined();
      expect(res.body.quickPin.pinSetup.setupToken).toMatch(/^pst_/);
      // T15 2b(c): the password is set on a venue till with the person there; no token shown
      expect(res.body.passwordLogin.passwordSetup).toMatchObject({
        pending: true,
        acceptOn: 'TILL',
      });
      expect(JSON.stringify(res.body)).not.toMatch(/prt_/);
      await request(app.getHttpServer())
        .post(`/api/hr/employees/${res.body.employee.id}/credential-reset/complete-on-till`)
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .set('x-branch-id', ownerBranchId)
        .send({ newPassword: staffPwd })
        .expect(200);
    }, 30000);

    it('Onboarded staff can login with the password they set', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: staffEmail, password: staffPwd })
        .expect(201);
      expect(res.body.user.email).toBe(staffEmail);
    }, 30000);

    it('POST /api/auth/force-password-change — rotates password for must-change user', async () => {
      await prisma.user.update({
        where: { email: staffEmail },
        data: { mustChangePassword: true },
      });
      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: staffEmail, password: staffPwd })
        .expect(201);
      const token = loginRes.body.accessToken;

      const res = await request(app.getHttpServer())
        .post('/api/auth/force-password-change')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: staffPwd,
          newPassword: `${staffPwd}-Rotated`,
        })
        .expect(200);

      expect(res.body.ok).toBe(true);
      expect(res.body.mustChangePassword).toBe(false);
    }, 30000);

    it('POST /api/hr/frontline-staff/onboard — rejects when missing branch context (400)', async () => {
      await request(app.getHttpServer())
        .post('/api/hr/frontline-staff/onboard')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({
          email: `nobranch-${uniq}@demo.local`,
          firstName: 'X',
          lastName: 'Y',
          phone: '+256700000299',
          roleName: 'Cashier',
          enablePasswordLogin: true,
          employee: {
            hireDate: new Date().toISOString().slice(0, 10),
            employmentType: 'PERMANENT',
          },
        })
        .expect(400);
    });
  });
});
