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

FROM golang:1.27.4-trixie@sha256:0265811751813d84b20ece57dc7af6c2f9832595c5e8dc3d138f05aca9f9bf28 AS caddy-build
WORKDIR /build
ENV CGO_ENABLED=0 GOTOOLCHAIN=local
# Keep the stable Caddy release and apply the dependency fixes from caddyserver/caddy#8368.
RUN go mod init opengeoph/caddy \
    && go get github.com/caddyserver/caddy/v2/cmd/caddy@v2.11.9 \
        github.com/smallstep/certificates@v0.30.3-0.20261105213751-6d5a251fbe01 \
        github.com/go-jose/go-jose/v4@v4.1.9 golang.org/x/net@v0.62.0 \
    && go build -trimpath -ldflags '-X github.com/caddyserver/caddy/v2.CustomVersion=v2.11.9+opengeoph' \
        -o /caddy github.com/caddyserver/caddy/v2/cmd/caddy

FROM alpine:3.24@sha256:f59abe656b692d901e184be3445e084786602108599d2a51d229c0f5a48c71bf
ENV XDG_DATA_HOME=/data XDG_CONFIG_HOME=/config
RUN apk upgrade --no-cache && apk add --no-cache ca-certificates mailcap \
    && addgroup -S web && adduser -S -G web web \
    && mkdir -p /data /config && chown web:web /data /config
WORKDIR /srv
COPY --from=caddy-build /caddy /usr/bin/caddy
COPY --from=build /srv/apps/docs/dist /srv
COPY infrastructure/caddy/Caddyfile /etc/caddy/Caddyfile
USER web
EXPOSE 8080 8443
HEALTHCHECK --interval=30s --timeout=4s CMD wget -q -O /dev/null http://127.0.0.1:8090/health || exit 1
CMD ["/usr/bin/caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
