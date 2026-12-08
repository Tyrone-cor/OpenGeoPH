# Deployment

The default Compose stack binds Caddy to `127.0.0.1:8080` for local HTTP. The API stays on the Compose network. Use the production overlay with Docker Compose 2.24.4 or later for a public deployment.

## Deployment images

Download `deployment-images-<commit>` from a successful **Verify OpenGeoPH** run on `main`. CI builds the Linux amd64 images, tests the HTTPS stack, and scans the same images for high and critical vulnerabilities before exporting them. The API uses a minimal Node runtime. Caddy is built from the stable release with pinned dependency fixes and packaged with Alpine security updates. Set the `PUBLIC_SITE_URL` repository variable before the build if you want a sitemap for your hostname.

From the downloaded artifact directory, verify and load both images on the deployment host.

```sh
sha256sum -c SHA256SUMS && docker image load -i api.tar && docker image load -i caddy.tar
```

## Dataset manifests

Prepare the data directory with an active pointer and published snapshots. For every published quarter, copy `<version>.json` from `manifests/` in the trusted `dataset-review` artifact into a separately managed manifest directory. If you build a dataset yourself, use the independently checked workbook digest at import and run `pnpm --silent data:manifest --version 2026-Q3` on the trusted build host. Save its output as `2026-Q3.json` in the manifest directory. Keep that directory separate from the transferred snapshot and writable only by trusted operators.

Check a staged snapshot with `pnpm data:validate --version 2026-Q3 --manifest /path/to/manifests/2026-Q3.json`. Production mounts both directories read-only. Give the API's non-root user (UID `65532`) read access to the files and traverse access to their directories. The API checks every published snapshot's metadata, SQLite file, and enabled CSV and JSON exports against its manifest before startup. Treat published files as immutable. Stage new datasets or regenerate exports on the trusted build host, then install the verified files and manifest before restarting. Maintain the activation pointer and comparison reports as operator-managed files.

## Public HTTPS

In the checkout matching the image commit, create `.env.production` with your host settings.

```dotenv
PUBLIC_HOSTNAME=geo.example.com
API_IMAGE=opengeoph-api:<commit>
CADDY_IMAGE=opengeoph-caddy:<commit>
DATA_HOST_DIR=/srv/opengeoph/data
SNAPSHOT_MANIFEST_HOST_DIR=/srv/opengeoph/manifests
```

Point DNS at the host and allow TCP 80 and 443 for certificate issuance. Start the production stack and verify the HTTP redirect, the HTTPS certificate, and `/api/v1/ready` from a client. Caddy retains certificates in its data volume. For a separately hosted documentation site, set `PUBLIC_API_BASE_URL` at build time and configure `CORS_ORIGIN` with your permitted browser origins.

```sh
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml up -d --no-build --wait
curl -I http://geo.example.com/
curl --fail https://geo.example.com/api/v1/ready
```

## Cloudflare

Use Full (strict) for origin TLS. After validating certificate issuance, restrict origin ingress to Cloudflare's published IPv4 and IPv6 ranges and confirm renewal works with your chosen challenge method. Set `CADDY_TRUSTED_PROXIES` in `.env.production` to `trusted_proxies static` followed by the current Cloudflare CIDRs, separated by spaces. Caddy uses `CF-Connecting-IP` only for trusted peers and forwards a single client IP to the API. Keep the CIDRs current in both the firewall and Caddy. Verify that separate visitors receive independent rate budgets.

Apply edge rate rules to `/api/v1/search`, hierarchy queries, and `/api/v1/downloads/*`. Configure caching for successful GET and HEAD geographic JSON under `/api/v1`, preserve the full query string, and honor origin `Cache-Control`. Bypass health and readiness checks and responses with errors. If CORS varies by caller, bypass caching for those paths or include `Origin` in the cache key. Purge unversioned routes after activation or rollback. [Cache rules](https://developers.cloudflare.com/cache/how-to/cache-rules/) · [Cloudflare IP ranges](https://www.cloudflare.com/ips/) · [Origin protection](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/)

## Operations

Compose caps container CPU, memory, processes, and retained log size. Tune CPU and memory with `API_CPUS`, `API_MEMORY_LIMIT`, `CADDY_CPUS`, and `CADDY_MEMORY_LIMIT` using your staging measurements. The API defaults to 120 requests per IP per minute. Within that budget, search, recursive hierarchy, and change reports share 30 requests, and bulk downloads share 10. Adjust those limits with `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW`, `QUERY_RATE_LIMIT_MAX`, and `DOWNLOAD_RATE_LIMIT_MAX`. These in-memory budgets reset when the process restarts.

Monitor `/api/v1/health` and `/api/v1/ready`, and correlate errors with Fastify's request IDs. Use the same production Compose arguments for `ps`, `logs -f api`, and `down`. Activate reviewed datasets explicitly and restart the API. Keep earlier published quarters and their manifests for pinned requests and rollback.
