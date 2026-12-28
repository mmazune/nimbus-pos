# deploy: running Nimbus POS on one server

## What is here

- `api.Dockerfile` (with `api.Dockerfile.dockerignore`): the production API image, built for the machine it is built on (arm64 on the Hetzner CAX21 and on a Mac). No secret at build time.
- `api-entrypoint.sh`: the image's commands: `serve` (default), `migrate` (`prisma migrate deploy`, then exit), `rights` (roles and rights only, then exit).
- `compose.yml`: API, Postgres and Redis on one server. No value written in it; no database or Redis port published.
- `backup.sh`: a nightly dump, a restore into an empty database, and row counts to compare two databases.
- The guide, with every setting by name: `docs/deploy/RUNBOOK.md`.

## Where a new thing goes

- A new setting the API reads: in the code, and by name (never a value) in `docs/deploy/RUNBOOK.md`; `tools/check-runbook-env.mjs` fails if it is missing.
- A new service: in `compose.yml`, with no published port unless the owner asks for one.
- Never: a secret in any of these files, `migrate dev`, `db push`, or the demo seed on a real database.

## The three commands (from the repository root)

```bash
loadmaster run api-image -- nimbus-api:local                     # build the image
docker run --rm -e DATABASE_URL -e DIRECT_DATABASE_URL nimbus-api:local migrate
docker compose -f deploy/compose.yml up -d api backup             # after postgres, redis and migrate
```

Deploying to the server is the owner's step, on his word only.
