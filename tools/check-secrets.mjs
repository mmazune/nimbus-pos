#!/usr/bin/env node
// check:secrets — T15 phase 2b (e). No credential in anything git would commit.
//
// Scans every file git would commit (tracked plus untracked-not-ignored, as check:repo does), or
// the files named on the command line. Exits 1 on any finding, naming the file, the line and the
// rule, never the value. Runs in `pnpm verify` (and so before every push through the router's
// `ccr ci`), and as `loadmaster run check-secrets`.
//
// Rules (high-confidence shapes only, so a hit is worth stopping for):
//   private-key      a PEM private key block
//   aws-key          an AWS access key id (AKIA/ASIA + 16)
//   github-token     ghp_/gho_/ghu_/ghs_/ghr_ or github_pat_
//   slack-token      xox[abposr]-
//   stripe-key       sk_live_ / rk_live_
//   google-key       AIza + 35
//   jwt              a signed JSON web token (three base64url parts, header starting eyJ)
//   db-url-password  postgres/mysql/mongodb/redis URL with a password, to a host that is not local
//   assigned-secret  NAME_SECRET / NAME_KEY / PASSWORD / TOKEN = '<16+ chars>' in source or env
//                    files, unless the value is an obvious placeholder
// A deliberate fake (a test fixture) is allowed with `check-secrets: allow` on its line, or by
// path in ALLOW_PATHS below with the reason.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BYTES = 2 * 1024 * 1024;
const SKIP = /\.(png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|otf|mp4|mov|zip|gz|lock)$|(^|\/)pnpm-lock\.yaml$/i;
// Paths allowed whole, each with its reason.
const ALLOW_PATHS = new Map([
  ['tools/check-secrets.mjs', 'the rules themselves'],
  ['tools/check-secrets.test.mjs', 'planted fakes that prove each rule goes red'],
]);

const PLACEHOLDER =
  /^(.|x+|\*+|\.\.\.|changeme|change-me|replace[-_ ]?me|your[-_].*|<.*>|\$\{.*\}|example.*|dummy.*|test.*|ci-test-.*|fake.*|placeholder.*|nimbus-dev-.*|dev-.*|local-.*|not[-_]set.*)$/i;
// Local hosts, and the reserved names that can never resolve (example.*, *.invalid, *.test).
const LOCAL_HOST =
  /@(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|postgres|db|redis|host\.docker\.internal|[^\s/:@]*example\.[a-z.]+|[^\s/:@]+\.(?:invalid|test|example))([:/]|$)/i;

const RULES = [
  ['private-key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
  ['aws-key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/],
  ['slack-token', /\bxox[abposr]-[A-Za-z0-9-]{10,}/],
  ['stripe-key', /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/],
  ['google-key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['jwt', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{20,}/],
];
const DB_URL = /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^\s:@/'"`]+:([^\s@'"`]+)@[^\s'"`]+/i;
const ASSIGNED =
  /\b([A-Z0-9_]*(?:SECRET|PASSWORD|PASSWD|API_KEY|APIKEY|ACCESS_KEY|PRIVATE_KEY|AUTH_TOKEN|SUBSCRIPTION_KEY)[A-Z0-9_]*)\s*[:=]\s*['"]?([^\s'"`,;]{16,})['"]?/;

export function scanText(text, file = '') {
  const out = [];
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (line.includes('check-secrets: allow')) return;
    for (const [rule, rx] of RULES) if (rx.test(line)) out.push({ file, line: i + 1, rule });
    const db = DB_URL.exec(line);
    if (db && !LOCAL_HOST.test(line) && !PLACEHOLDER.test(db[1]))
      out.push({ file, line: i + 1, rule: 'db-url-password' });
    const a = ASSIGNED.exec(line);
    // a setting that names where a secret file is (…_FILE, …_PATH, …_DIR) holds a path, not a value
    const pathSetting = a && /_(FILE|PATH|DIR)$/.test(a[1]) && a[2].startsWith('/');
    // a compose or shell reference (${NAME}, ${NAME:?message}, $NAME) reads the environment
    const envRef = a && /^\$\{?[A-Z_][A-Z0-9_]*/.test(a[2]);
    if (a && !pathSetting && !envRef && !PLACEHOLDER.test(a[2]) && !/^(process\.env|config\.|this\.|env\.)/.test(a[2]))
      out.push({ file, line: i + 1, rule: 'assigned-secret' });
  });
  return out;
}

function committable() {
  const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return [...new Set(listed.split('\0').filter(Boolean))];
}

export function scanFiles(files, root = ROOT) {
  const findings = [];
  let scanned = 0;
  for (const file of files) {
    if (SKIP.test(file) || ALLOW_PATHS.has(file)) continue;
    const p = join(root, file);
    if (!existsSync(p)) continue;
    const st = statSync(p);
    if (!st.isFile() || st.size > MAX_BYTES) continue;
    const buf = readFileSync(p);
    if (buf.includes(0)) continue; // binary
    scanned++;
    findings.push(...scanText(buf.toString('utf8'), file));
  }
  return { findings, scanned };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const named = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  let files;
  try {
    files = named.length ? named : committable();
  } catch (err) {
    console.error(`check:secrets cannot list files: ${err.message}`);
    process.exit(1);
  }
  const { findings, scanned } = scanFiles(files, named.length ? process.cwd() : ROOT);
  if (scanned === 0) {
    console.error('check:secrets scanned 0 files');
    process.exit(1);
  }
  if (findings.length) {
    for (const f of findings) console.error(`${f.rule}  ${f.file}:${f.line}`);
    console.error(`check:secrets red: ${findings.length} finding(s) in ${scanned} files (values not printed)`);
    process.exit(1);
  }
  console.log(`check:secrets green: ${scanned} files`);
}
