FROM node:26.14.0-bookworm-slim AS build
WORKDIR /srv
ENV ASTRO_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.26.0
COPY . .
RUN pnpm install --frozen-lockfile --ignore-scripts
ARG PUBLIC_API_BASE_URL=/api/v1
ARG PUBLIC_REPOSITORY_URL
ARG PUBLIC_SITE_URL
RUN pnpm build:docs
FROM caddy:2.11.9-alpine
RUN addgroup -S web && adduser -S -G web web && chown -R web:web /data /config
COPY --from=build /srv/apps/docs/dist /srv
COPY infrastructure/caddy/Caddyfile /etc/caddy/Caddyfile
USER web
HEALTHCHECK --interval=30s --timeout=4s CMD wget -q -O /dev/null http://127.0.0.1:8090/health || exit 1
