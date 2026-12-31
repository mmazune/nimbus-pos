// T15 phase 2b, at the API's boundary (written before the fix, run red first):
//  (a) access tokens are signed by a key pair with a key id; a token signed with a retired key,
//      an unknown key, the old shared secret, no key id or no signature is refused;
//  (b) production refuses to start with NIMBUS_EXPOSE_RESET_TOKENS on, or with sandbox MTN;
//  (c) no answer carries an invitation or reset token, even with the old switch on; both are
//      spent on a venue device by a signed-in manager with the person present.
// Keys are made here, in memory, for this run; nothing is written anywhere.
import {
  generateKeyPairSync,
  createHmac,
  sign as cryptoSign,
  KeyObject,
  randomBytes,
} from 'crypto';
import { spawn } from 'child_process';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

const KEYS = [
  'JWT_SIGNING_KEY',
  'JWT_SIGNING_KID',
  'JWT_VERIFY_KEYS',
  'JWT_RETIRED_KIDS',
  'NIMBUS_EXPOSE_RESET_TOKENS',
] as const;
const ec = () => generateKeyPairSync('ec', { namedCurve: 'P-256' });
const privPem = (k: KeyObject) => k.export({ type: 'pkcs8', format: 'pem' }).toString();
const pubPem = (k: KeyObject) => k.export({ type: 'spki', format: 'pem' }).toString();
const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const part = (t: string, i: number) =>
  JSON.parse(Buffer.from(t.split('.')[i], 'base64url').toString());

function jwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  key?: KeyObject | string,
) {
  const data = `${b64u(JSON.stringify(header))}.${b64u(JSON.stringify(payload))}`;
  let sig = Buffer.alloc(0);
  if (header.alg === 'HS256')
    sig = createHmac('sha256', key as string)
      .update(data)
      .digest();
  if (header.alg === 'ES256')
    sig = cryptoSign('sha256', Buffer.from(data), {
      key: key as KeyObject,
      dsaEncoding: 'ieee-p1363',
    });
  return `${data}.${b64u(sig)}`;
}
// any invitation token (inv_…) or password token (prt_…) anywhere in an answer
const tokensIn = (body: unknown) =>
  JSON.stringify(body ?? null).match(/\b(?:inv|prt)_[0-9a-f]{16,}/g) ?? [];
const strong = () => `T15-${randomBytes(9).toString('base64url')}#9a`;

describe('tokens', () => {
  let w: T2World;
  const saved: Partial<Record<(typeof KEYS)[number], string | undefined>> = {};
  const current = ec();
  const old = ec();
  const retired = ec();
  const stranger = ec();

  beforeAll(async () => {
    for (const k of KEYS) saved[k] = process.env[k];
    process.env.JWT_SIGNING_KEY = privPem(current.privateKey);
    process.env.JWT_SIGNING_KID = 't15-current';
    process.env.JWT_VERIFY_KEYS = JSON.stringify({
      't15-old': pubPem(old.publicKey),
      't15-retired': pubPem(retired.publicKey),
    });
    process.env.JWT_RETIRED_KIDS = 't15-retired';
    // (c) the old development switch is ON: answers must still carry no token
    process.env.NIMBUS_EXPOSE_RESET_TOKENS = 'true';
    w = await bootWorld();
  }, 120000);

  afterAll(async () => {
    await w?.app.close();
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  const me = (token: string) =>
    w.http().get('/api/auth/me').set('Authorization', `Bearer ${token}`);

  describe('(a) key pair and key id', () => {
    it('a signed-in token names its key and is ES256', async () => {
      const h = part(w.tokens.owner, 0);
      expect(h).toMatchObject({ alg: 'ES256', kid: 't15-current' });
      expect((await me(w.tokens.owner)).status).toBe(200);
    });

    it('a refreshed token is signed the same way', async () => {
      const login = await w
        .http()
        .post('/api/auth/login')
        .send({ email: 'owner@demo.local', password: 'Owner#123' });
      const r = await w
        .http()
        .post('/api/auth/refresh')
        .send({ refreshToken: login.body.refreshToken });
      expect(r.status).toBeLessThan(300);
      expect(part(r.body.accessToken, 0)).toMatchObject({ alg: 'ES256', kid: 't15-current' });
    });

    it('the same claims signed with the old shared secret are refused', async () => {
      const p = part(w.tokens.owner, 1);
      const forged = jwt({ alg: 'HS256', typ: 'JWT' }, p, 'nimbus-dev-access-secret');
      expect((await me(forged)).status).toBe(401);
    });

    it('a key still listed for rotation is accepted; a retired one is refused', async () => {
      const p = part(w.tokens.owner, 1);
      expect((await me(jwt({ alg: 'ES256', kid: 't15-old' }, p, old.privateKey))).status).toBe(200);
      expect(
        (await me(jwt({ alg: 'ES256', kid: 't15-retired' }, p, retired.privateKey))).status,
      ).toBe(401);
    });

    it('an unknown key, a missing key id, a wrong algorithm and no signature are refused', async () => {
      const p = part(w.tokens.owner, 1);
      const cases = [
        jwt({ alg: 'ES256', kid: 't15-current' }, p, stranger.privateKey),
        jwt({ alg: 'ES256', kid: 't15-nobody' }, p, stranger.privateKey),
        jwt({ alg: 'ES256' }, p, current.privateKey),
        jwt({ alg: 'HS256', kid: 't15-current' }, p, pubPem(current.publicKey)),
        jwt({ alg: 'none', kid: 't15-current' }, p),
      ];
      for (const t of cases) expect((await me(t)).status).toBe(401);
    });
  });

  describe('(b) production refuses to start unsafe', () => {
    const apiDir = path.resolve(__dirname, '..');
    // starts src/main.ts in a child (its own pid, stopped here) and reports how it ended
    function start(extra: Record<string, string>, port: number) {
      return new Promise<{ code: number | null; out: string; started: boolean }>((resolve) => {
        const env: Record<string, string> = {
          PATH: process.env.PATH ?? '',
          HOME: process.env.HOME ?? '',
          // transpile-only ts-node emits a require for type-only imports in decorator metadata
          // (`Request` from express, which the API does not list); pnpm's hoisted folder has it.
          // The built image does not need this: tsc drops type-only imports.
          NODE_PATH: path.resolve(apiDir, '..', '..', 'node_modules', '.pnpm', 'node_modules'),
          DATABASE_URL: process.env.DATABASE_URL ?? '',
          DIRECT_DATABASE_URL: process.env.DIRECT_DATABASE_URL ?? '',
          NODE_ENV: 'production',
          API_PORT: String(port),
          JWT_SIGNING_KEY: privPem(current.privateKey),
          JWT_SIGNING_KID: 't15-current',
          QUICK_PIN_PEPPER: randomBytes(24).toString('hex'),
          ...extra,
        };
        const child = spawn(
          process.execPath,
          ['-r', 'ts-node/register/transpile-only', 'src/main.ts'],
          {
            cwd: apiDir,
            env,
          },
        );
        let out = '';
        let started = false;
        const done = (code: number | null) => {
          clearTimeout(timer);
          resolve({ code, out, started });
        };
        const read = (b: Buffer) => {
          out += b.toString();
          if (!started && /running on/.test(out)) {
            started = true;
            child.kill('SIGTERM');
          }
        };
        child.stdout.on('data', read);
        child.stderr.on('data', read);
        child.on('exit', done);
        const timer = setTimeout(() => child.kill('SIGKILL'), 150000);
      });
    }

    it('refuses NIMBUS_EXPOSE_RESET_TOKENS and sandbox MTN; starts when the settings are sound', async () => {
      const [flag, momo, sound] = await Promise.all([
        start({ NIMBUS_EXPOSE_RESET_TOKENS: 'true' }, 4391),
        start({ PAY_MTN_ENABLED: 'true', PAY_MTN_TARGET_ENV: 'sandbox' }, 4392),
        start({}, 4393),
      ]);
      expect(flag.started).toBe(false);
      expect(flag.code).toBe(1);
      expect(flag.out).toMatch(/refusing to start: NIMBUS_EXPOSE_RESET_TOKENS/);
      expect(momo.started).toBe(false);
      expect(momo.code).toBe(1);
      expect(momo.out).toMatch(/refusing to start: PAY_MTN_TARGET_ENV/);
      // the control: the same production start with sound settings comes up
      expect(sound.out).not.toMatch(/refusing to start/);
      expect(sound.started).toBe(true);
    }, 200000);
  });

  describe('(c) no invitation or reset token in any answer; spent on the till', () => {
    const uniq = Date.now().toString(36);

    it('forgot-password answers no token, with the old switch on', async () => {
      const r = await w
        .http()
        .post('/api/auth/forgot-password')
        .send({ email: 'waiter@demo.local' });
      expect(r.status).toBeLessThan(300);
      expect(r.body.resetToken).toBeUndefined();
      expect(tokensIn(r.body)).toEqual([]);
    });

    it('an invitation is accepted on the till by id; its answers never carry the token', async () => {
      const email = `t15-inv-${uniq}@demo.local`;
      const made = await w
        .http()
        .post('/api/onboarding/invitations')
        .set(w.as(w.tokens.owner))
        // onboarding invites the core team only (Manager, Accountant…): frontline staff are added
        // from inside the app
        .send({
          invitations: [{ email, roleName: 'Accountant', firstName: 'Tendo', lastName: 'Till' }],
        });
      expect(made.status).toBe(201);
      expect(tokensIn(made.body)).toEqual([]);
      const id = made.body.invitations[0].invitationId as string;
      const again = await w
        .http()
        .post(`/api/onboarding/invitations/${id}/resend`)
        .set(w.as(w.tokens.owner));
      expect(again.status).toBeLessThan(300);
      expect(tokensIn(again.body)).toEqual([]);

      const chosen = strong();
      // a waiter holds no invitation right
      const refused = await w
        .http()
        .post(`/api/onboarding/invitations/${id}/accept-on-till`)
        .set(w.as(w.tokens.waiter))
        .send({ newPassword: chosen });
      expect(refused.status).toBe(403);
      const ok = await w
        .http()
        .post(`/api/onboarding/invitations/${id}/accept-on-till`)
        .set(w.as(w.tokens.owner))
        .send({ newPassword: chosen });
      expect(ok.status).toBe(201);
      expect(ok.body).toMatchObject({ ok: true, invitationId: id, passwordSet: true });
      expect(tokensIn(ok.body)).toEqual([]);
      expect(
        (await w.http().post('/api/auth/login').send({ email, password: chosen })).status,
      ).toBe(201);
      const twice = await w
        .http()
        .post(`/api/onboarding/invitations/${id}/accept-on-till`)
        .set(w.as(w.tokens.owner))
        .send({ newPassword: strong() });
      expect(twice.status).toBe(409);
      const audit = await w.prisma.auditLog.findFirst({
        where: { action: 'INVITATION_ACCEPTED', entityId: id },
        orderBy: { createdAt: 'desc' },
      });
      expect(audit?.metadata).toMatchObject({ onTill: true });
    });

    it('a password is set on the till after the reset is started; no answer carries the token', async () => {
      const email = `t15-staff-${uniq}@demo.local`;
      const made = await w
        .http()
        .post('/api/hr/frontline-staff/onboard')
        .set(w.as(w.tokens.owner))
        .send({
          email,
          firstName: 'Akello',
          lastName: 'Till',
          phone: `+256700000${String(900 + (Date.now() % 100))}`,
          roleName: 'Cashier',
          enablePasswordLogin: true,
          employee: {
            hireDate: new Date().toISOString().slice(0, 10),
            employmentType: 'PERMANENT',
          },
        });
      expect(made.status).toBe(201);
      expect(tokensIn(made.body)).toEqual([]);
      const employeeId = made.body.employee.id as string;

      // the first password, from onboarding, set by the person on the till
      const first = strong();
      const set = await w
        .http()
        .post(`/api/hr/employees/${employeeId}/credential-reset/complete-on-till`)
        .set(w.as(w.tokens.owner))
        .send({ newPassword: first });
      expect(set.status).toBe(200);
      expect(tokensIn(set.body)).toEqual([]);
      expect((await w.http().post('/api/auth/login').send({ email, password: first })).status).toBe(
        201,
      );

      // nothing live to spend now: a reset must be started first
      const none = await w
        .http()
        .post(`/api/hr/employees/${employeeId}/credential-reset/complete-on-till`)
        .set(w.as(w.tokens.owner))
        .send({ newPassword: strong() });
      expect(none.status).toBe(409);

      const started = await w
        .http()
        .post(`/api/hr/employees/${employeeId}/credential-reset`)
        .set(w.as(w.tokens.owner));
      expect(started.status).toBe(200);
      expect(started.body._devOnlyDeliveryPreview).toBeUndefined();
      expect(tokensIn(started.body)).toEqual([]);

      const refused = await w
        .http()
        .post(`/api/hr/employees/${employeeId}/credential-reset/complete-on-till`)
        .set(w.as(w.tokens.waiter))
        .send({ newPassword: strong() });
      expect(refused.status).toBe(403);
      const second = strong();
      const done = await w
        .http()
        .post(`/api/hr/employees/${employeeId}/credential-reset/complete-on-till`)
        .set(w.as(w.tokens.owner))
        .send({ newPassword: second });
      expect(done.status).toBe(200);
      expect((await w.http().post('/api/auth/login').send({ email, password: first })).status).toBe(
        401,
      );
      expect(
        (await w.http().post('/api/auth/login').send({ email, password: second })).status,
      ).toBe(201);
      const audit = await w.prisma.auditLog.findFirst({
        where: { action: 'PASSWORD_RESET_COMPLETED', entityId: made.body.user.id },
        orderBy: { createdAt: 'desc' },
      });
      expect(audit?.metadata).toMatchObject({ onTill: true, purpose: 'FORCE_RESET_BY_ADMIN' });
    });

    it('a manager cannot set the password of an account that holds more rights than he does (rule 18)', async () => {
      // the Accountant reads pay (pos:hr:compensation:read); the Manager never does
      const acct = await makeEmployee(w, 'Accountant', 'Ruth');
      const started = await w
        .http()
        .post(`/api/hr/employees/${acct.employeeId}/credential-reset`)
        .set(w.as(w.tokens.owner));
      expect(started.status).toBe(200);
      const taken = strong();
      const byManager = await w
        .http()
        .post(`/api/hr/employees/${acct.employeeId}/credential-reset/complete-on-till`)
        .set(w.as(w.tokens.manager))
        .send({ newPassword: taken });
      expect(byManager.status).toBe(403);
      expect(byManager.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
      const acctUser = await w.prisma.user.findUniqueOrThrow({ where: { id: acct.userId } });
      expect(
        (await w.http().post('/api/auth/login').send({ email: acctUser.email, password: taken }))
          .status,
      ).toBe(401);
      // control: the Owner, who holds every right, opens it on the till
      const byOwner = await w
        .http()
        .post(`/api/hr/employees/${acct.employeeId}/credential-reset/complete-on-till`)
        .set(w.as(w.tokens.owner))
        .send({ newPassword: strong() });
      expect(byOwner.status).toBe(200);
    });

    it('a manager cannot invite an Accountant (T17 part 3), nor accept on the till one the owner made', async () => {
      const email = `t15-acct-${uniq}@demo.local`;
      const byManagerInvite = await w
        .http()
        .post('/api/onboarding/invitations')
        .set(w.as(w.tokens.manager))
        .send({ invitations: [{ email, roleName: 'Accountant' }] });
      expect(byManagerInvite.status).toBe(403);
      expect(byManagerInvite.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
      const inv = await w
        .http()
        .post('/api/onboarding/invitations')
        .set(w.as(w.tokens.owner))
        .send({ invitations: [{ email, roleName: 'Accountant' }] });
      expect(inv.status).toBeLessThan(300);
      const id = inv.body.invitations[0].invitationId as string;
      const taken = strong();
      const byManager = await w
        .http()
        .post(`/api/onboarding/invitations/${id}/accept-on-till`)
        .set(w.as(w.tokens.manager))
        .send({ newPassword: taken });
      expect(byManager.status).toBe(403);
      expect(byManager.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
      expect((await w.http().post('/api/auth/login').send({ email, password: taken })).status).toBe(
        401,
      );
      // control: the Owner accepts it on the till, with the person there
      const own = strong();
      const byOwner = await w
        .http()
        .post(`/api/onboarding/invitations/${id}/accept-on-till`)
        .set(w.as(w.tokens.owner))
        .send({ newPassword: own });
      expect(byOwner.status).toBeLessThan(300);
      expect((await w.http().post('/api/auth/login').send({ email, password: own })).status).toBe(
        201,
      );
    });
  });
});
