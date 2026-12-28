// T15 phase 2b (e): each rule of check:secrets goes red on a planted fake, and leaves the
// placeholders the repository really uses alone. Run: `loadmaster run check-secrets-test`
// (node --test). The fakes are assembled at run time, so no key shape is written in this file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanText, scanFiles } from './check-secrets.mjs';

const r = (n, set = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') =>
  Array.from({ length: n }, (_, i) => set[(i * 7 + 3) % set.length]).join('');
const b64 = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789_-';

const planted = {
  'private-key': '-----BEGIN ' + 'PRIVATE KEY-----',
  'aws-key': 'AK' + 'IA' + r(16),
  'github-token': 'gh' + 'p_' + r(36, b64.replace(/[_-]/g, '')),
  'slack-token': 'xo' + 'xb-' + r(12, '0123456789') + '-' + r(14, b64),
  'stripe-key': 'sk' + '_live_' + r(24, b64.replace(/[_-]/g, '')),
  'google-key': 'AI' + 'za' + r(35, b64),
  jwt: 'ey' + 'J' + r(20, b64) + '.ey' + 'J' + r(30, b64) + '.' + r(40, b64),
  'db-url-password': 'DATABASE_URL=postgresql://nimbus:' + r(18, b64) + '@db.prod-host.net:5432/pos',
  'assigned-secret': 'JWT_ACCESS_SECRET=' + r(32, b64),
};

for (const [rule, line] of Object.entries(planted)) {
  test(`${rule}: a planted fake goes red, and the value is never printed`, () => {
    const hits = scanText(`const a = 1;\n${line}\n`, 'planted.ts');
    assert.ok(
      hits.some((h) => h.rule === rule && h.line === 2),
      `${rule} not caught: ${JSON.stringify(hits)}`,
    );
    for (const h of hits) assert.deepEqual(Object.keys(h).sort(), ['file', 'line', 'rule']);
  });
}

test('the placeholders this repository uses pass', () => {
  const ok = [
    "JWT_ACCESS_SECRET: ci-test-access-secret-0123456789",
    "secretOrKey: configService.get<string>('JWT_ACCESS_SECRET', 'nimbus-dev-access-secret'),",
    'DATABASE_URL=postgresql://postgres@127.0.0.1:55432/nimbus_event_t15_p1',
    'DATABASE_URL=postgresql://u:p@ep-example.neon.tech/x',
    'export QA_SECRET_ENV_FILE=/path/to/qa.env.secret',
    'PAY_MTN_API_KEY=<set in Dokploy>',
    'JWT_REFRESH_SECRET=${JWT_REFRESH_SECRET}',
  ];
  assert.deepEqual(scanText(ok.join('\n'), 'ok.ts'), []);
});

test('a value that starts with / is a secret unless the setting names a file, path or folder', () => {
  const value = '/' + r(24, b64);
  assert.equal(scanText(`JWT_ACCESS_SECRET=${value}`, 'x.env').length, 1);
  assert.equal(scanText(`QA_SECRET_ENV_FILE=${value}`, 'x.env').length, 0);
});

test('a compose or shell reference to the environment is not a value; a value beside it still is', () => {
  const refs = [
    '      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD}',
    '      PGPASSWORD: ${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD}',
    'PAY_MTN_API_KEY=$PAY_MTN_API_KEY_FROM_VAULT',
  ];
  assert.deepEqual(scanText(refs.join('\n'), 'compose.yml'), []);
  // control: the same setting with a real-looking value is still red
  assert.equal(scanText(`      POSTGRES_PASSWORD: ${r(24, b64)}`, 'compose.yml').length, 1);
});

test('a line marked as a deliberate fake is allowed; the next line is not', () => {
  const t = `${planted['aws-key']} // check-secrets: allow\n${planted['aws-key']}\n`;
  assert.deepEqual(
    scanText(t, 'f.ts').map((h) => h.line),
    [2],
  );
});

test('scanFiles reads files from disk and counts what it scanned', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-secrets-'));
  writeFileSync(join(dir, 'clean.ts'), 'export const n = 1;\n');
  writeFileSync(join(dir, 'dirty.env'), `${planted['assigned-secret']}\n`);
  const { findings, scanned } = scanFiles(['clean.ts', 'dirty.env'], dir);
  assert.equal(scanned, 2);
  assert.deepEqual(findings, [{ file: 'dirty.env', line: 1, rule: 'assigned-secret' }]);
});
