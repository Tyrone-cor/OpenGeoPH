# OpenGeoPH

OpenGeoPH is an independent, self-hostable REST API for Philippine administrative geography. It reads versioned Philippine Standard Geographic Code (PSGC) publications from the Philippine Statistics Authority (PSA). The public API supports geographic lookups, administrative relationships, indexed search and bulk downloads. It requires no API key.

## Quick start

Install Node 26 LTS and pnpm 12.26.0. Node 24.15+ LTS is also supported. Run commands from the workspace root. Download the PSA Excel publication or use the supplied workbook. The file can stay outside the repository.

```sh
pnpm install --frozen-lockfile
pnpm data:import --file "./data/raw/PSGC-3Q-2026-Publication-Datafile.xlsx" --version 2026-Q3
pnpm data:validate --version 2026-Q3
pnpm data:activate --version 2026-Q3
pnpm dev
```

Open the [local website](http://localhost:4321/), [playground](http://localhost:4321/playground/), [geographic explorer](http://localhost:4321/explorer/) or [Scalar reference](http://localhost:3000/reference/). The API listens on port 3000. Override settings in a copy of `.env.example`. When running on a shared machine, set `HOST=127.0.0.1` for a loopback-only API.

```sh
curl 'http://localhost:3000/api/v1/search?q=Surallah&type=municipality'
curl 'http://localhost:3000/api/v1/municipalities/1206313000/barangays?limit=5'
curl 'http://localhost:3000/api/v1/locations/1380601000/hierarchy?datasetVersion=2026-Q3'
```

Successful geographic reads carry a dataset version. Paginated collections return navigation links. Errors use RFC 9457 Problem Details. The [live OpenAPI specification](http://localhost:3000/openapi.json) is generated from TypeBox route schemas.

### VS Code automatic startup

After installing dependencies and activating a snapshot, open the repository root as a trusted VS Code workspace. The **OpenGeoPH: Start local development** task runs `pnpm dev` in a dedicated terminal when the folder opens. To start it manually in an open workspace, use **Tasks: Run Task**. Use **Tasks: Terminate Task** to stop it.

On Windows the task looks for the workspace-local Node and pnpm under `.tooling` first, then uses a supported Node installation and pnpm from your `PATH`. It reuses an OpenGeoPH preview already running on the default ports.

## Architecture

| Location             | Responsibility                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| apps/api             | Fastify v5 HTTP service, validated environment, resource routing, caching, security headers and request logging       |
| apps/docs            | Static Astro, Starlight and Tailwind website, searchable guides, browser-side request playground, geographic explorer |
| packages/database    | Drizzle schema and migrations, read-only SQLite connections, metadata and integrity checks                            |
| packages/schemas     | Shared TypeBox request and response schemas                                                                           |
| packages/sdk         | Dependency-free typed Fetch client for JavaScript and TypeScript                                                      |
| scripts              | Workbook analysis, snapshot creation, comparison, exports, activation and benchmark                                   |
| data                 | Local source files, immutable snapshot directories, version pointer and comparison reports                            |
| infrastructure/caddy | Static web hosting and reverse proxy                                                                                  |
| tests                | Unit, integration and data integrity suites with isolated synthetic fixtures                                          |

Each snapshot holds one quarter. The `units` table uses a text PSGC primary key and self-referencing foreign keys. The administrative parent, region, province, city, municipality and separate statistical grouping are indexed. Published attributes, previous names and notes stay on the same row. A normalized trigram FTS5 index supports substring and historical-name search. Short searches use bound comparisons. Fixed-depth context fields support frequent administrative filters. Recursive CTEs handle arbitrary-depth ancestry. Drizzle manages the relational schema and typed record lookups. A local adapter connects Drizzle's SQLite proxy interface to Node's built-in SQLite driver.

The `dataset` table records source information inside the portable SQLite file. A sidecar records checksums, counts, warnings, import time and distribution status. Import stages a complete directory before renaming it into place. Activation records the published version and replaces the active pointer atomically. A running process keeps its selected versions until restart.

## Dataset operations

```sh
pnpm data:import --file ./data/raw/psgc.xlsx --version 2026-Q3
pnpm data:compare --from 2026-Q2 --to 2026-Q3
pnpm data:export --version 2026-Q3
pnpm data:activate --version 2026-Q3
```

Comparison requires both snapshots. It produces JSON and Markdown in `data/metadata`. It records additions, removals, name, class, parent and attribute changes. Matching historical identifiers can flag possible recodes for review. The importer accepts `--sha256` to verify expected bytes. All data commands accept `--data-dir`. Reimporting the same source and version reuses its validated snapshot. A different file cannot overwrite that version.

To roll back, activate an earlier validated version, then restart the API. The snapshots directory contains large generated artifacts and stays outside version control. Keep the whole data directory when backing up or transferring a deployment. Source and redistribution notes are in [DATA.md](DATA.md).

## API surface

| Base path under /api/v1                                             | Available operations                                                          |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| /, /health, /ready, /metadata, /statistics                          | Service identity, liveness, readiness and dataset information                 |
| /island-groups                                                      | List, get and list regions per island group                                   |
| /regions, /provinces                                                | List, get, and list relevant administrative descendants                       |
| /cities, /municipalities, /cities-municipalities                    | List, get and list barangays                                                  |
| /barangays, /submunicipalities, /special-areas, /statistical-groups | Source-specific resources and supported child collections                     |
| /locations                                                          | List, get, parents, children, ancestors, descendants and root-first hierarchy |
| /search                                                             | Search current and previous names or exact PSGC codes                         |
| /datasets                                                           | Catalog, latest, version details, per-version statistics and changes          |
| /downloads                                                          | Availability and prebuilt JSON, CSV and SQLite files by version               |

Use `page`, `limit`, `sort`, `order`, geographic context filters and `datasetVersion` on geographic collections. Default limit is 25 and maximum is 500. See [the API guide](apps/docs/src/content/docs/guides/api.md) and [query examples](apps/docs/src/content/docs/guides/queries.md).

## Development

| Command                                                          | Result                                                                          |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| pnpm dev, pnpm dev:api, pnpm dev:docs                            | Run both applications or start one                                              |
| pnpm build, pnpm build:api, pnpm build:docs, pnpm build:sdk      | Produce all outputs or a selected artifact                                      |
| pnpm start                                                       | Serve the built production API                                                  |
| pnpm lint, pnpm lint:fix                                         | Check or repair ESLint findings                                                 |
| pnpm format, pnpm format:check                                   | Write or verify Prettier formatting                                             |
| pnpm typecheck                                                   | Check strict TypeScript and Astro components                                    |
| pnpm test, pnpm test:unit, pnpm test:integration, pnpm test:data | Run Vitest coverage by area                                                     |
| pnpm check:openapi                                               | Validate the live generated schema and exercise every documented GET route      |
| pnpm db:generate, pnpm db:migrate                                | Generate schema migrations or apply them to the disposable development database |
| pnpm benchmark                                                   | Start an isolated loopback API and run five autocannon workloads                |
| pnpm check                                                       | Format check, lint, type checks, tests and production builds                    |

Set `PSGC_TEST_FILE` to the path of the reviewed Q3 workbook to include a fresh full import in Vitest. Local Q3 edge-case checks run when its snapshot is installed. Synthetic fixtures are limited to the test suite. The production API requires an explicitly activated, validated snapshot. Set `BENCH_SECONDS` and `BENCH_CONNECTIONS` to change benchmark duration and concurrency.

## Self-hosting

After a successful local import and activation, run:

```sh
docker compose up -d --build
docker compose logs -f
docker compose down
```

Open `http://127.0.0.1:8080` for the local HTTP site. The API reads the host dataset mount in read-only mode. For a public deployment, use the production overlay with HTTPS, scanned CI images, and trusted dataset manifests. [Deployment guide](infrastructure/DEPLOYMENT.md)

## Contributing and licensing

Follow [CONTRIBUTING.md](CONTRIBUTING.md) for conventional commits, review and release steps. The MIT license applies to project source. Geographic data is attributed to the Philippine Statistics Authority and governed by the publication's own terms. OpenGeoPH is an independent project and is not an official PSA service. [MIT license](LICENSE) · [PSA source and data terms](DATA.md)
