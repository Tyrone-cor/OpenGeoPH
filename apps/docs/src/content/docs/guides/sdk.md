---
title: JavaScript SDK and integration examples
sidebar:
    order: 7
---

Build the workspace SDK with `pnpm build:sdk`. Applications can consume the local package or the tarball produced by `pnpm --filter @opengeoph/sdk pack`.

```ts
import { OpenGeoPH } from "@opengeoph/sdk";

const geo = new OpenGeoPH({
    baseUrl: "http://localhost:3000/api/v1",
    datasetVersion: "2026-Q3",
    timeoutMs: 5000,
});
const page = await geo.search({ query: "Surallah", type: "municipality" });
const place = page.data[0];
if (place) {
    const barangays = await geo.relatives(place.code, "children");
    console.log(barangays.data.map((unit) => unit.name));
}
```

Pass an AbortSignal as `signal` to cancel a request. HTTP failures throw `OpenGeoPHError` with status, problem detail and optional retry delay. Network and cancellation failures retain Fetch's native error types. The browser playground generates cURL, JavaScript, TypeScript, Python and PHP examples for the selected endpoint.

[Try an integration request](/playground/)
