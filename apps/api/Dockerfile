FROM node:26.14.0-bookworm-slim@sha256:c54438ba7af5c051f986abcbd084d07111a0c442343f3c27941806a4dddcb57c AS base
WORKDIR /srv
ENV PNPM_HOME=/pnpm
ENV PATH=/pnpm:$PATH
RUN npm install --global pnpm@12.26.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/docs/package.json apps/docs/
COPY packages/database/package.json packages/database/
COPY packages/schemas/package.json packages/schemas/
COPY packages/sdk/package.json packages/sdk/

FROM base AS build
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY apps/api/src apps/api/src
COPY packages/database/src packages/database/src
COPY packages/schemas/src packages/schemas/src
RUN pnpm build:api

FROM base AS dependencies
RUN pnpm --filter @opengeoph/api... install --prod --frozen-lockfile --ignore-scripts

FROM gcr.io/distroless/nodejs26-debian13:nonroot@sha256:856db4bb580bcae43603aeba041fb63ed778add6d65a48a09dcdf6005a271b2c AS runtime
WORKDIR /srv
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/data
COPY --from=dependencies /srv/node_modules ./node_modules
COPY --from=dependencies /srv/apps/api ./apps/api
COPY --from=dependencies /srv/packages ./packages
COPY --from=build /srv/apps/api/dist ./apps/api/dist
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s --start-period=15s CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/api/v1/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["apps/api/dist/server.js"]
