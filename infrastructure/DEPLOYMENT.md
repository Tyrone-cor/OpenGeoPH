# Deployment

Build and validate the snapshot on a workstation or staging host. Copy the complete data directory to the deployment root, or set `DATA_HOST_DIR` to the directory containing the active pointer and snapshots. The default Compose project exposes Caddy on port 8080 with the API reachable only on its internal network. Caddy and Node run as non-root users. Use a fixed image digest or promote the exact images tested by your CI runner for a reproducible deployment.

## Public HTTPS

Set `SITE_ADDRESS` to your actual domain, `HTTP_PORT=80` and `HTTPS_PORT=443` in the project environment. Set `PUBLIC_SITE_URL` to the full HTTPS URL to generate the site sitemap. Point DNS at the VPS. Allow ports 80 and 443 for certificate issuance. Caddy listens on unprivileged container ports and retains certificates in its data volume. Validate issuance before enabling the Cloudflare proxy. Use Full (strict) for origin TLS. For a static-site deployment on another origin, set `PUBLIC_API_BASE_URL` and optionally `PUBLIC_REPOSITORY_URL` at website build time. Set the API's CORS allowlist to the permitted browser origins. Serve the OpenAPI endpoint and Scalar UI on the API host.

## Cloudflare

Proxy the DNS record and configure a Cache Rule for successful GET/HEAD geographic JSON under /api/v1. Enable cache eligibility explicitly, retain the full query string and respect origin Cache-Control. Set status-code TTLs to bypass 4xx and 5xx. Bypass /health, /ready and paths whose CORS policy varies by caller unless the cache key includes Origin. The simplest public setup uses credential-free wildcard CORS. Keep version, filters, pagination and sort in the cache key. Cache immutable versioned reads longer than latest and search. Purge unversioned routes when activating or rolling back a quarter. Leave DDoS protections enabled. Apply plan-supported edge rate rules to costly routes such as search.

The API trusts the Compose Caddy address only. With Cloudflare proxying, the default origin may see edge IPs. For per-visitor budgets, restrict origin access to Cloudflare's published ingress ranges and configure Caddy's global `servers` block with `trusted_proxies static` followed by current Cloudflare CIDRs, `trusted_proxies_strict`, and `client_ip_headers CF-Connecting-IP`. Set `header_up X-Forwarded-For {client_ip}` on the reverse proxy. Keep the edge ranges current. Direct requests must never be able to supply a trusted client identity. Per-process rate budgets reset when the API restarts.

[Cloudflare cache rules](https://developers.cloudflare.com/cache/how-to/cache-rules/) · [Cloudflare IP ranges](https://www.cloudflare.com/ips/) · [Caddy proxy configuration](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

## Operations

```sh
docker compose up -d --build
docker compose ps
docker compose logs -f api
docker compose restart api
docker compose down
```

Check `/api/v1/health` for liveness and `/api/v1/ready` for snapshot availability. Alert on persistent non-200 responses. Correlate a reported request ID with Fastify's structured logs. Logs include method, path, status and response time. Use container log rotation appropriate to disk capacity.

The dataset workflow stages review artifacts. It does not activate a release. After human review, import or restore the candidate directory, activate explicitly and restart. Keep earlier quarters for pinned requests and rollback. A `/datasets/:version/changes` array is empty until comparison reports exist. With no active dataset the API fails at startup.
