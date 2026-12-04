# EduBI hosted application: the full portal (Next.js server + API routes + admin + intelligence engine) for
# Railway, Docker Compose on a Linux VPS, or Docker Desktop on Windows. PostgreSQL runs as a separate service.
#   docker build -t edubi .
#   docker run -e DATABASE_URL=... -e EDUBI_SITE_PASSWORD=... -p 3000:3000 edubi
# Same code base and same build as the Windows laptop app (EDUBI_TARGET=local); EDUBI_HOSTED=yes only changes
# a few admin texts. The static Bluehost build is untouched.
FROM node:22-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
# Dev dependencies are kept: the research engine runs TypeScript through tsx at run time.
RUN npm ci --no-audit --no-fund

FROM deps AS build
COPY . .
# Railway passes service variables to the build; this one decides whether the admin shows the live-cycle button.
ARG EDUBI_PAID_APIS=disabled
ENV EDUBI_TARGET=local EDUBI_HOSTED=yes
RUN npx next build && date -u +%FT%TZ > .next/edubi-local-build

FROM base AS runtime
# pg_dump / pg_restore for backups (version 18 reads PostgreSQL 16, 17 and 18 servers); tzdata for the scheduler.
RUN apk add --no-cache postgresql18-client tzdata
ENV NODE_ENV=production EDUBI_TARGET=local EDUBI_HOSTED=yes PORT=3000 EDUBI_BACKUP_DIR=/app/backups
COPY --from=build /app /app
RUN mkdir -p /app/backups /app/data/engine && chown -R node:node /app/backups /app/data /app/.next
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD wget -qO- http://127.0.0.1:${PORT}/api/ping || exit 1
CMD ["node", "scripts/deploy/server.mjs"]
