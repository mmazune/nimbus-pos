# Nimbus POS: production runbook

Written by T15 (phase 3), 26 Dec 2026. It covers how the API, Postgres and Redis run in containers, and how the web app builds on Vercel. Nothing here has been deployed. Every step was proven on a Mac against throwaway databases (`reports/T15_REPORT.md`, phase 3). **No value is written anywhere in this file:** each setting is named with its purpose. The owner sets the values in the deploy tool's environment, from stdin, and never in a file or a command argument.

| Part | Where it runs | Built from |
|---|---|---|
| API (NestJS) | a container | `deploy/api.Dockerfile` (multi-stage, Node 22, the build machine's architecture: arm64 on an ARM server) |
| Postgres 16 | a container with a named volume, never a published port | `deploy/compose.yml` service `postgres` |
| Redis 7 | a container, never a published port | `deploy/compose.yml` service `redis`. It is there for the job queue the direction plans; **the API does not use Redis yet** |
| Daily backup | a container beside Postgres | `deploy/backup.sh` (`loop`) |
| Web (Next.js 14) | Vercel | `apps/web` (section 8) |

Which server and which deploy project Nimbus goes on is the owner's choice. Do not assume a box that already hosts another company's systems.

## 1. Settings (environment variables)

"Required" means the API refuses to start in production without it (`apps/api/src/common/startup/startup-guard.ts`, which runs first in `main.ts`), or the feature named is off without it.

### Database and runtime
| Name | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection the API and Prisma use (`schema.prisma` `datasource.url`). In compose it is built from `POSTGRES_*`. |
| `DIRECT_DATABASE_URL` | yes | The same database without a pooler, for `prisma migrate deploy` (`datasource.directUrl`). |
| `POSTGRES_DB` | compose | Database name the Postgres container creates (default `nimbus`). |
| `POSTGRES_USER` | compose | Database owner the container creates (default `nimbus`). |
| `POSTGRES_PASSWORD` | yes (compose) | That user's password. It is generated strong and random, and stored only in the deploy tool. |
| `NODE_ENV` | yes | `production` in the image. It turns the startup refusals on and the development fallbacks off. |
| `API_PORT` | no | Port inside the container (default 3001). |
| `NIMBUS_API_HOST_PORT` | no | Host port in compose, bound to `127.0.0.1` only (default 3001). The reverse proxy in front of it is the deploy tool's. |
| `NIMBUS_API_TAG` | no | Image tag compose runs (default `local`). Pin a tag per release, so a rollback is one tag back. |
| `API_CORS_ORIGINS` | yes | Comma-separated origins allowed to call the API: the web app's production domain or domains. |
| `REDIS_URL` | no | Set by compose for the planned job queue. Nothing reads it yet. |

### Sign-in and tokens
| Name | Required | Purpose |
|---|---|---|
| `JWT_SIGNING_KEY` | yes | Private key (PEM, EC P-256 for ES256, or RSA of 2048 bits or more for RS256) that signs access tokens (`auth/token-keys.ts`). Generate it on a trusted machine (section 9). |
| `JWT_SIGNING_KID` | yes | Key id written in each token's header. It is the name of the key above, for example the date it was made. |
| `JWT_VERIFY_KEYS` | at rotation | JSON object `{"<kid>": "<public PEM>"}` of earlier keys still trusted while their tokens live out their time. |
| `JWT_RETIRED_KIDS` | at rotation | Comma-separated key ids refused even if listed above. A token signed with one gets 401. |
| `JWT_ACCESS_TTL` | no | Access-token life (default `15m`). |
| `JWT_REFRESH_TTL` | no | Refresh-token life (default `7d`). Refresh tokens are random and stored hashed; nothing signs them. |
| `JWT_ACCESS_SECRET` | no (old) | The shared secret that signed access tokens before T15. It is no longer used to sign or to verify. Remove it from the environment after the first release with key pairs. |
| `JWT_REFRESH_SECRET` | no (old) | Read by `auth.service.ts` but used for no signature. Remove it with the one above. |
| `QUICK_PIN_PEPPER` | yes | Secret mixed into every PIN look-up hash. Without it the code default would apply, so production refuses to start. **Changing it invalidates every PIN.** |
| `NIMBUS_EXPOSE_RESET_TOKENS` | must be unset | A development switch that once returned reset tokens in answers. Production refuses to start when it is on. |

### Mobile money (MTN MoMo), off unless enabled
| Name | Required | Purpose |
|---|---|---|
| `PAY_MTN_ENABLED` | no | `true` turns the MTN adapter on. Off, a pending payment is confirmed on the till. |
| `PAY_MTN_TARGET_ENV` | if enabled | MTN's target environment. Production refuses `sandbox`, and refuses it unset (unset means sandbox). |
| `PAY_MTN_BASE_URL` | if enabled | MTN API address. Production refuses a sandbox address, or none (the default is the sandbox). |
| `PAY_MTN_ACTIVE_SUBSCRIPTION_KEY` | if enabled | MTN product subscription key. |
| `PAY_MTN_API_USER` | if enabled | MTN API user id. |
| `PAY_MTN_API_KEY` | if enabled | MTN API key for that user. |
| `PAY_MTN_CALLBACK_URL` | if enabled | Public URL MTN calls back, `https://<api domain>/api/payments/momo/callback`. |
| `PAY_MTN_PROVIDER_CALLBACK_HOST` | if enabled | Host MTN is told to call back (the callback URL's host). |
| `PAY_MTN_CURRENCY` | no | Currency code sent to MTN (default `UGX`). |
| `PAY_MTN_PAYER_MESSAGE` | no | Text on the guest's phone prompt. |
| `PAY_MTN_PAYEE_NOTE` | no | Note on the venue's statement. |

### Subscription billing (Pesapal), not in use
| Name | Required | Purpose |
|---|---|---|
| `PESAPAL_CONSUMER_KEY` | only with Pesapal | Pesapal API key. |
| `PESAPAL_CONSUMER_SECRET` | only with Pesapal | Pesapal API secret. |
| `PESAPAL_BASE_URL` | only with Pesapal | Pesapal address. Production refuses a sandbox one. |
| `PESAPAL_IPN_CALLBACK_URL` | only with Pesapal | URL Pesapal notifies. |
| `PESAPAL_REDIRECT_URL` | only with Pesapal | Where Pesapal sends the payer back. |

### Alerts (each channel is a stub until its value is set)
| Name | Required | Purpose |
|---|---|---|
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | no | Mail server for alert e-mails. With all three set the channel is marked live. **There is no mail sender in the code yet**, so invitations and resets go through the till (section 6). |
| `SMS_PROVIDER_API_KEY` | no | SMS provider key for alert texts. |
| `SLACK_WEBHOOK_URL` | no | Default Slack webhook for alerts (a channel's own setting wins). |

### Backup container
| Name | Required | Purpose |
|---|---|---|
| `BACKUP_AT_UTC` | no | Daily dump time in UTC (default `20:30`, which is 23:30 in Kampala). |
| `BACKUP_KEEP_DAYS` | no | Dumps older than this are deleted from the volume (default 14). |
| `BACKUP_DIR` | no | Folder inside the container (default `/backups`). |
| `PGHOST`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` | compose | Connection for `pg_dump` and `psql`. Compose sets them from `POSTGRES_*`. |

### Loaders and the seed (never in the API's environment)
| Name | Purpose |
|---|---|
| `SEED_SCOPE` | `rights` limits `prisma/seed.ts` to AppConfig, roles and rights, from `prisma/rights.ts` (the image's `rights` command). Unset, the seed also writes the demo organisation and people, which never goes near a real database. |

### Web app (Vercel, section 8)
| Name | Purpose |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | The API's public origin, with no `/api` on the end (the client adds `/api`). It is built into the bundle at build time. |
| `NEXT_PUBLIC_DEFAULT_BRANCH_ID` | Optional branch preselected on the sign-in screen of a single-venue device. |
| `NEXT_PUBLIC_KIT_GALLERY` | Leave unset in production. It shows the component gallery. |

## 2. First start

```sh
# on the server, in a checkout of the release tag; values come from the deploy tool's environment
docker compose -f deploy/compose.yml build api
docker compose -f deploy/compose.yml up -d postgres redis
docker compose -f deploy/compose.yml run --rm migrate              # prisma migrate deploy
docker compose -f deploy/compose.yml run --rm api rights           # roles, rights, rulings only
docker compose -f deploy/compose.yml up -d api backup
curl -fsS http://127.0.0.1:3001/api/health                          # {"status":"ok","db":"ok",…}
```

Under Dokploy, the same compose file is a compose app with the same settings in its environment. The `migrate` and `rights` steps are run by hand from the server's shell, never on start.

## 3. Migrations: `prisma migrate deploy` only

- Every release: **take a backup** (`docker compose … exec backup nimbus-backup once`), then `run --rm migrate`, then restart `api`.
- Never `migrate dev`, `db push`, or a hand `ALTER TABLE`. Never edit a migration that has run. A wrong migration is fixed by a new one.
- Then `run --rm api rights`: a release that changed rights (`packages/db/prisma/rights.ts`) needs it, and it is safe to run every time. It makes each right's holders exactly the roles its line names, among the eleven roles that file knows; a role a venue made itself is not touched. The first time it runs on a database that an older seed (before K5) wrote, it also takes away any grant to those eleven roles that `rights.ts` does not list; it prints how many (`Holders … Revoked: N`). Before that first run, list the database's pairs through the database tunnel and compare them with the pairs a fresh seed gives (`reports/proof/K5/rights_after_pairs.txt`, same `role|key` form with `psql -At -F '|'`); every extra pair of one of the eleven roles is one it would take:
  `select r.name, p.action from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id order by 1, 2;`
- **Before the first release with T15** (migration `20261226120000_t15_rf_momo_one_payment` adds a unique index on mobile-money payments): check that no bill already holds two MOMO payments with one reference. The migration fails, and changes nothing, if one does. The check must return no rows:
  ```sql
  SELECT order_id, transaction_id, count(*) FROM payments
   WHERE method = 'MOMO' AND transaction_id IS NOT NULL
   GROUP BY 1, 2 HAVING count(*) > 1;
  ```
  Any row it returns is a mobile-money payment recorded twice. Stop and bring it to the owner: the money has to be settled with the guest, and the index can only be built once one of the two rows no longer carries the reference. That is an audited data correction the owner approves; rows are never deleted. T15 found no such row in its test databases [live, on those only].

## 4. Loading a venue

**Never `db:seed` on a real database.** The full seed writes the demo organisation, its people and their PINs. Production gets only `SEED_SCOPE=rights` (the image's `rights` command).

The model is the demo-venue loader (`packages/db/demo-venue/`):
1. The venue is described in data files, one each for the venue and its tables, the people and their roles, the menu, choices, stock and recipes. The format is the one in `demo-venue/data/*.json`.
2. `validate.ts` checks them before anything is written: every reference resolves, no brand words, phones in the right block.
3. `load.ts` writes the whole venue in **one transaction** and refuses a second load into the same database.
4. Each person gets a random password, and each PIN role a random PIN. They are printed **once on stderr** and written nowhere. Hand each one to its owner, and have them change it on first sign-in.

The demo loader itself refuses any database that is not a local `nimbus_event_*` one, and must stay that way. **A loader for a real venue's own files does not exist yet** (`reports/T15_REPORT.md`, left out). Until it does, a real venue is set up in the back office by its owner after the first sign-in: branches, tables, menu, staff (by invitation, section 6). Nothing is loaded from the demo files.

The first owner account of a new organisation comes from the onboarding route (`POST /api/onboarding/organization`) with someone who holds the platform's onboarding right present.

## 5. Health

`GET /api/health` answers **200** `{"status":"ok","db":"ok"}` only when `SELECT 1` succeeds on the database. It answers **503** `{"status":"error","db":"error"}` otherwise. The image's `HEALTHCHECK`, compose and the deploy tool all read it. Proof (T15): 200 with the stack up, 503 with the `postgres` container stopped, 200 again after it starts.

## 6. Invitations and password resets without a mailer

No API answer returns an invitation token or a reset token (T15 phase 2b (c)). Until a mail sender exists, both are completed **on a venue device with the person present**:
- **New staff member:** the manager invites them in onboarding. The answer carries only the invitation id. On the venue's till, signed in, the manager opens the invitation, and the new person types their own password: `POST /api/onboarding/invitations/:id/accept-on-till`.
- **A first password for a frontline person, or a forgotten one:** forgot-password answers the generic message only. The manager starts a reset (`POST /api/hr/employees/:id/credential-reset`), and at the till the person types the new password: `POST /api/hr/employees/:id/credential-reset/complete-on-till`.
- **Who may open it:** only someone who already holds every right the account will have in that branch. A Manager cannot open an Owner's or an Accountant's account (they read pay, the Manager does not); the Owner does (403 `TARGET_HOLDS_MORE_RIGHTS` otherwise).

Each step is audited with the device's session and the staff member who opened it.

## 7. Backups and a tested restore

- The `backup` container dumps the database daily (`pg_dump --format=custom`). It checks that each file reads back (`pg_restore --list`), keeps 14 days, and writes to the `backups` volume.
- **Off-site copy (the owner's step):** a dump on the same disk is not a backup. Copy the `backups` volume to a separate bucket each day, under a prefix of its own. Never reuse another company's bucket.
- **Restore** (only into an empty database; the script refuses one with tables):
  ```sh
  docker compose -f deploy/compose.yml exec postgres createdb -U "$POSTGRES_USER" nimbus_restore
  docker compose -f deploy/compose.yml exec backup nimbus-backup restore /backups/<file>.dump nimbus_restore
  docker compose -f deploy/compose.yml exec backup nimbus-backup counts nimbus     > live.txt
  docker compose -f deploy/compose.yml exec backup nimbus-backup counts nimbus_restore > restored.txt
  diff live.txt restored.txt     # no output: same tables, same exact row counts
  ```
  T15 proved this on a Mac: a dump of a loaded database restored into an empty one with every table's count equal (`reports/proof/T15/phase3_restore_counts.txt`). Rehearse it monthly, and after every Postgres upgrade.

## 8. Web app on Vercel (settings to enter; T15 did not create a project)

| Setting | Value |
|---|---|
| Framework | Next.js |
| Root directory | `apps/web` |
| Install command | `corepack enable && corepack pnpm@8.15.0 install --frozen-lockfile --filter @nimbus-pos/web...` |
| Build command | `corepack pnpm@8.15.0 --filter @nimbus-pos/web build` |
| Output | Next.js default (`.next`) |
| Node.js | 22.x |
| Environment | `NEXT_PUBLIC_API_BASE_URL` (Production and Preview each point at their own API); `NEXT_PUBLIC_DEFAULT_BRANCH_ID` optional |
| Git | Production branch as the owner decides. `agent/*` and `feat/*` are never built (the house cost rules). Previews only on `preview/*` |

The API's `API_CORS_ORIGINS` must list the production web domain. Without it, every browser call fails before it reaches the API. T15 wrote no `vercel.json`: that file changes only with the owner's approval.

## 9. Keys: making and rotating

- **Make** (on a trusted machine, never on a shared one): `openssl ecparam -name prime256v1 -genkey -noout | openssl pkcs8 -topk8 -nocrypt`. Paste the output into the deploy tool's `JWT_SIGNING_KEY` from the clipboard, never into a file or a chat. Set `JWT_SIGNING_KID` to a new name.
- **Rotate with no one signed out:**
  1. Put the current key's public half (`openssl pkey -pubout`) into `JWT_VERIFY_KEYS` under its old kid.
  2. Set the new key and kid, and restart.
  3. After one access-token life (`JWT_ACCESS_TTL`), add the old kid to `JWT_RETIRED_KIDS` and remove it from `JWT_VERIFY_KEYS`.

  Refresh tokens are not signed, so sessions continue and get new access tokens with the new kid.
- **Suspected leak:** set the leaked kid in `JWT_RETIRED_KIDS` at once, with a new key. Everyone signs in again within one access-token life.
- **Rotating the others:**
  - Rotate the database password, `QUICK_PIN_PEPPER` and the provider keys in the provider's console, then in the deploy tool.
  - A new `QUICK_PIN_PEPPER` means everyone sets a new PIN.

## 10. Rollback

- **API:** run the previous image tag (`NIMBUS_API_TAG=<previous> docker compose … up -d api`). Migrations only add, so an older API runs on a newer schema for one release back. A release that removes or renames a column must say so, and its rollback is the backup taken before its `migrate`.
- **Database:** restore the pre-release dump into an empty database (section 7), check the counts, then point `DATABASE_URL` at it and restart `api`. Keep the old database read-only for 7 days.
- **Web:** promote the previous Vercel deployment from the dashboard.
- **Keys:** a rotation is undone by putting the old kid back into `JWT_VERIFY_KEYS` (and out of `JWT_RETIRED_KIDS`).
