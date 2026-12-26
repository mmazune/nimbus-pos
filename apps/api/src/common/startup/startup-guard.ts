/**
 * T15 phase 2b (b): settings that must never reach production. `main.ts` calls this before the
 * app is made; in production any problem stops the start with exit code 1, naming the setting,
 * never its value. Outside production it returns the same list for a warning.
 */
type Env = Record<string, string | undefined>;

const on = (v: string | undefined) =>
  !!v && !['', '0', 'false', 'no', 'off'].includes(v.trim().toLowerCase());
const SANDBOX_URL = /sandbox|cybqa|demo\.|\.test\b|staging|uat/i;

export function startupProblems(env: Env = process.env): string[] {
  const p: string[] = [];
  // Reset and invitation tokens are never shown on screen or in an answer in production.
  if (on(env.NIMBUS_EXPOSE_RESET_TOKENS))
    p.push('NIMBUS_EXPOSE_RESET_TOKENS is on: reset and invitation tokens would be shown');
  // A sandbox payment key or address: money would look taken and never arrive.
  if (on(env.PAY_MTN_ENABLED)) {
    const target = (env.PAY_MTN_TARGET_ENV ?? 'sandbox').trim().toLowerCase();
    if (target === 'sandbox')
      p.push('PAY_MTN_TARGET_ENV is sandbox (or unset, which means sandbox)');
    const base = env.PAY_MTN_BASE_URL ?? 'https://sandbox.momodeveloper.mtn.com';
    if (SANDBOX_URL.test(base))
      p.push('PAY_MTN_BASE_URL is a sandbox address (or unset, which means sandbox)');
  }
  if (env.PESAPAL_BASE_URL && SANDBOX_URL.test(env.PESAPAL_BASE_URL))
    p.push('PESAPAL_BASE_URL is a sandbox address');
  for (const k of ['PAY_MTN_API_KEY', 'PAY_MTN_ACTIVE_SUBSCRIPTION_KEY', 'PESAPAL_CONSUMER_KEY'])
    if (env[k] && /sandbox|test|demo/i.test(env[k] as string))
      p.push(`${k} looks like a sandbox key`);
  // Tokens are signed by the key pair (phase 2b (a)); no key, no start.
  if (!env.JWT_SIGNING_KEY || !env.JWT_SIGNING_KID)
    p.push(
      'JWT_SIGNING_KEY and JWT_SIGNING_KID must be set (access tokens are signed by a key pair)',
    );
  // Without it PIN look-ups fall back to the pepper written in the code (quick-pin.service.ts).
  if (!env.QUICK_PIN_PEPPER) p.push('QUICK_PIN_PEPPER must be set (the code default is public)');
  return p;
}

/** Stops a production start that would be unsafe. */
export function guardStartup(env: Env = process.env, exit: (code: number) => never = process.exit) {
  const problems = startupProblems(env);
  if (!problems.length) return;
  if (env.NODE_ENV === 'production') {
    for (const x of problems) console.error(`refusing to start: ${x}`);
    exit(1);
  }
  for (const x of problems) console.warn(`not allowed in production: ${x}`);
}
