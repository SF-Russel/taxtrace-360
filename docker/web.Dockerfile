# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

FROM base AS build
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_OUTPUT=standalone
ENV AUTH_SECRET=build-time-placeholder-not-used-at-runtime
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm --filter web build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Next's standalone server binds to $HOSTNAME. Docker sets that to the
# container id, which leaves 127.0.0.1 closed and fails the health check.
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN addgroup -S app && adduser -S app -G app

COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
COPY --from=build /app/apps/web/scripts ./apps/web/scripts
COPY --from=build /app/db ./db
# Standalone output bundles server imports, so the migration and seed scripts
# get their two runtime dependencies copied explicitly.
COPY --from=build /app/node_modules/.pnpm/postgres@4.2.0/node_modules/postgres ./node_modules/postgres
COPY --from=build /app/node_modules/.pnpm/bcryptjs@3.0.3/node_modules/bcryptjs ./node_modules/bcryptjs

USER app
EXPOSE 3000

CMD ["node", "apps/web/server.js"]
