# T15 phase 2b: secrets and reset tokens (anticipate-gaps, small mode)

Written by Claude Opus 5.5 (T15). This is one pass in one sitting: the promise, the grid for this one thing, the word check, the hand walk, the four closing questions, and the "stronger with" list. No lanes were run. A fresh reader's rating is owed and goes on the owner's list.

## The promise (the prompt's words, numbered)
1. "Token signing by key pair with a key id; a token signed with a retired key is refused."
2. "Production refuses to start with `NIMBUS_EXPOSE_RESET_TOKENS` on, or with a sandbox payment key."
3. "No API answer returns an invitation or reset token to the caller; until a mailer exists, the token is spent on a venue till with the person present."
4. "`lint` loses `--fix`."
5. "A secret scan runs on every change."
6. "Each of the five needs a test that was red first. The owner rotates the real values; I never see them."

**Stretch** (the harder version the owner would ask for with another hour):
- every token type, not just the access token;
- every way to start, not just `main.ts`;
- every environment;
- scanning on every change, not just before a push;
- rotation with no one signed out;
- a mailer seam that the in-person path keeps when mail arrives.

## The grid

| # | Thing | Before T15 (read in the code) | After T15 | Test that was red first | Grade |
|---|---|---|---|---|---|
| 1 | Access token signing | HS256 with one shared secret (`JWT_ACCESS_SECRET`, dev default `nimbus-dev-access-secret`, `auth.module.ts:19`, `jwt.strategy.ts:31`); no key id; `algorithms` not pinned | ES256/RS256 private key with `kid` (`auth/token-keys.ts`); the strategy picks the public key by `kid`, pins the algorithm, refuses an unknown, retired or missing `kid`; a throwaway key outside production | see the report | see the report |
| 1b | Refresh tokens | random 48 bytes, stored as a SHA-256 hash (`quick-pin.service.ts:789`) | unchanged: not signed, nothing to rotate | — | [code] |
| 2 | Production start | no check; `NIMBUS_EXPOSE_RESET_TOKENS` read at each call with `NODE_ENV !== 'production'` | `common/startup/startup-guard.ts` runs in `main.ts` before the app is made and exits 1, naming the setting and never its value | see the report | see the report |
| 3 | Reset and invitation tokens in answers | forgot-password and force-reset return the plaintext when the dev flag is on; onboarding invite and resend return `invitationToken` every time | no answer carries either token; the in-person routes spend them on the venue's device | see the report | see the report |
| 4 | `lint --fix` | `apps/api` `lint` had `--fix` | removed; `check:repo` rule `lint-fix` fails any `lint*` script that rewrites files | `reports/proof/T15/phase2b_d_red_first.txt` (red on the old script) | [live] |
| 5 | Secret scan | none | `tools/check-secrets.mjs` in `pnpm verify` (which the router's `ccr ci` runs before every push) and `loadmaster run check-secrets`; its test plants a fake per rule | `reports/proof/T15/phase2b_e_red_first.txt` (the test against a scanner with no rules) | [live] |

## Word check
- **"Retired"**: a key id named in `JWT_RETIRED_KIDS`, or no longer in `JWT_VERIFY_KEYS`. Both are refused with the same 401; the reason goes to the server log only.
- **"Sandbox payment key"**: there is no single key with a sandbox shape. Read as any of these, with MTN on:
  - `PAY_MTN_TARGET_ENV=sandbox`, or left unset (the adapter's default is sandbox);
  - a sandbox `PAY_MTN_BASE_URL`, or none (the default is the sandbox host);
  - a sandbox `PESAPAL_BASE_URL`;
  - a key value that says sandbox, test or demo.
- **"Venue till with the person present"**: a request from a signed-in staff session in the venue's branch (branch context), by someone holding the invitation (or credential-reset) right and every right the account will have there. The person types their own password on that device. The server cannot see who types; the audit row records the device's session and the staff member who opened it.
- **"Every change"**: every push through the router (`ccr ci` runs `pnpm verify`). GitHub Actions is off on this repository, and a workflow edit needs the owner's approval, so the scan is not in CI.

## Hand walk (a new waiter's first day, with no mailer)
1. The manager invites Kato (Waiter) in onboarding. The answer gives an invitation id, never a token.
2. At the venue's till, signed in, the manager opens the invitation. Kato types his own password twice.
3. The till sends `POST /api/onboarding/invitations/:id/accept-on-till`. The server accepts the invitation by id, inside the manager's organisation, only if the manager already holds every right Kato's account will have, and audits the session that sent it. No token ever leaves the server.
4. Kato signs in. His quick PIN is issued the way it always was: issue-quick-pin, then he types it on the same device (decision D11).
5. Kato forgets his password a month later. Forgot-password answers with the generic message only. The manager starts a reset (`POST /api/hr/employees/:id/credential-reset`), and at the till Kato types the new password (`POST /api/hr/employees/:id/credential-reset/complete-on-till`).
6. The Accountant forgets hers. The manager may start the reset but cannot open it on the till: the Accountant reads pay and the Manager does not (403 `TARGET_HOLDS_MORE_RIGHTS`). The Owner opens it.

## Four closing questions
1. **What did the owner not ask for but will need?**
   - Key rotation steps in the runbook (phase 3).
   - A way to see which `kid` a live session was signed with. Today it is only in the token header.
   - A mailer seam: `deliveredBy` on invitations, so the in-person path stays when mail arrives.
2. **What could not be seen or verified?** Whether any production environment sets `NIMBUS_EXPOSE_RESET_TOKENS`, or uses sandbox MTN today. T15 never sees the values.
3. **What breaks for others?**
   - The manager's invitations screen shows `invitationToken`, and the staff screens show `_devOnlyDeliveryPreview` (`apps/web/src/lib/manager/invitations-*.ts`, `staff-*.ts`). Both must switch to the in-person step.
   - Six e2e specs read the returned tokens. They are updated in this tree and listed in the report.
4. **What is the weakest link left?** The quick-PIN set-up token is still returned to the issuing supervisor (D11). It is short-lived (15 minutes), single-use and typed on the same device, but it is a token in an answer.

## Stronger with
- The scan in CI on every branch, once the owner approves a workflow change.
- A pre-commit hook. Lefthook is not installed and no new dependency is allowed.
- Keys held in Dokploy's environment, with rotation rehearsed on staging.
- A fresh reader's rating of this page. It is on the owner's list.
