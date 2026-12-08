# @opengeoph/sdk

A typed, dependency-free Fetch client for Node LTS and modern browsers. Build from the workspace with `pnpm build:sdk`. The distribution contains ESM JavaScript, declarations and the MIT license.

```ts
import { OpenGeoPH, OpenGeoPHError } from "@opengeoph/sdk";
const geo = new OpenGeoPH({ baseUrl: "http://localhost:3000/api/v1", timeoutMs: 5000 });
const { data } = await geo.regions.list({ limit: 5, datasetVersion: "2026-Q3" });
console.log(data);
```

Use `search({query, ...filters})`, `relatives(code, relation, options)`, `metadata()` or `datasets()` for additional services. Every request accepts cancellation. Non-success HTTP responses throw `OpenGeoPHError` with status, problem and retryAfter. A timeout or caller cancellation rejects with the native Fetch error.

Run `pnpm test:unit` and `pnpm build:sdk`. Use `pnpm --filter @opengeoph/sdk pack` to inspect or install a local tarball. Before an explicitly authorized npm release, check `npm view @opengeoph/sdk`, npm scope ownership and the package version. Inspect the dry run with `npm publish --dry-run` inside this package, then have the authorized maintainer publish with public access. No automated npm publication is configured.
