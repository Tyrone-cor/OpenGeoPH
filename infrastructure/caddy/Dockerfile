FROM node:26.14.0-bookworm-slim@sha256:c54438ba7af5c051f986abcbd084d07111a0c442343f3c27941806a4dddcb57c AS build
WORKDIR /srv
ENV ASTRO_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.26.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json LICENSE ./
COPY apps/api/package.json apps/api/
COPY apps/docs/package.json apps/docs/
COPY packages/database/package.json packages/database/
COPY packages/schemas/package.json packages/schemas/
COPY packages/sdk/package.json packages/sdk/
RUN pnpm --filter @opengeoph/docs... install --frozen-lockfile --ignore-scripts
COPY apps/docs/astro.config.mjs apps/docs/tsconfig.json apps/docs/
COPY apps/docs/public apps/docs/public
COPY apps/docs/src apps/docs/src
ARG PUBLIC_API_BASE_URL=/api/v1
ARG PUBLIC_REPOSITORY_URL
ARG PUBLIC_SITE_URL
RUN pnpm build:docs
FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
RUN addgroup -S web && adduser -S -G web web && chown -R web:web /data /config
COPY --from=build /srv/apps/docs/dist /srv
COPY infrastructure/caddy/Caddyfile /etc/caddy/Caddyfile
USER web
HEALTHCHECK --interval=30s --timeout=4s CMD wget -q -O /dev/null http://127.0.0.1:8090/health || exit 1
