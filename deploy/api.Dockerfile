# syntax=docker/dockerfile:1.7
# Nimbus POS API — production image (T15 phase 3). Builds for the machine it is built on, so on
# the Hetzner CAX21 (and on an Apple Mac) it is linux/arm64; `docker buildx build --platform
# linux/arm64,linux/amd64` builds both. No secret is read at build time: every setting comes from
# the environment at run time (docs/deploy/RUNBOOK.md lists them by name).
#
#   docker build -f deploy/api.Dockerfile -t nimbus-api .
#   docker run --rm nimbus-api migrate     # prisma migrate deploy, then exits
#   docker run nimbus-api                  # the API on $API_PORT (default 3001)

ARG NODE_IMAGE=node:22-bookworm-slim

FROM ${NODE_IMAGE} AS build
# openssl: Prisma's query engine; python3/make/g++: bcrypt's native build when no prebuilt fits.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@8.15.0 --activate
# Manifests first, so the dependency layer is cached across source changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/db/package.json packages/db/
RUN pnpm install --frozen-lockfile --filter @nimbus-pos/api... --filter @nimbus-pos/db...
COPY packages/db packages/db
COPY apps/api apps/api
RUN pnpm --filter @nimbus-pos/db exec prisma generate \
 && pnpm --filter @nimbus-pos/api build \
 && test -f apps/api/dist/main.js

FROM ${NODE_IMAGE} AS run
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates tini curl \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system nimbus && useradd --system --gid nimbus --home /app nimbus
WORKDIR /app
ENV NODE_ENV=production API_PORT=3001
# The install (with the generated Prisma client and the Prisma CLI for migrations), the built
# API and the schema with its migrations. No sources, no tests, no .env file.
COPY --from=build --chown=nimbus:nimbus /app/node_modules ./node_modules
COPY --from=build --chown=nimbus:nimbus /app/package.json ./package.json
COPY --from=build --chown=nimbus:nimbus /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build --chown=nimbus:nimbus /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=nimbus:nimbus /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=nimbus:nimbus /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=build --chown=nimbus:nimbus /app/packages/db/package.json ./packages/db/package.json
COPY --from=build --chown=nimbus:nimbus /app/packages/db/prisma ./packages/db/prisma
COPY --from=build --chown=nimbus:nimbus /app/packages/db/tsconfig.seed.json ./packages/db/tsconfig.seed.json
COPY --from=build --chown=nimbus:nimbus /app/tsconfig.base.json ./tsconfig.base.json
COPY --chown=nimbus:nimbus deploy/api-entrypoint.sh /usr/local/bin/nimbus-api
RUN chmod 0755 /usr/local/bin/nimbus-api
USER nimbus
EXPOSE 3001
# 200 only when the database answers (GET /api/health); 503 otherwise.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${API_PORT}/api/health" > /dev/null || exit 1
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/nimbus-api"]
CMD ["serve"]
