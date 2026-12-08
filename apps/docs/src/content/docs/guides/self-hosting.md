---
title: Installation and self-hosting
sidebar:
    order: 8
---

Install Node 26 LTS (or Node 24.15+ LTS) and the pnpm version pinned in package.json. From the project root run:

```sh
pnpm install --frozen-lockfile
pnpm data:import --file ./data/raw/psgc.xlsx --version 2026-Q3
pnpm data:validate --version 2026-Q3
pnpm data:activate --version 2026-Q3
pnpm dev
```

The API listens on port 3000. Astro serves port 4321 and proxies API requests during development. The production static site expects Caddy or a configured `PUBLIC_API_BASE_URL`. Set website variables when building the site.

For containers, prepare the host data directory first. Run `docker compose up -d --build`. Browse port 8080 by default. Review logs with `docker compose logs -f` and stop the stack with `docker compose down`. Caddy serves the site and proxies the API on its internal network. For automatic public TLS, configure the domain and ports as described in the deployment guide in the repository.

Importing a new version leaves the active service untouched. Compare versions, review the changes, activate, then restart the API. Roll back by activating the old version and restarting. Keep the complete data directory together when backing up. Monitor `/api/v1/health` and `/api/v1/ready`. Request IDs in the response correlate with structured Fastify logs.
