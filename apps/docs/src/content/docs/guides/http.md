---
title: Errors, rate limits and caching
sidebar:
    order: 5
---

Failures use `application/problem+json` with `status`, `title`, `detail`, `instance` and a machine-readable `code`. Invalid parameters return 400, missing records 404, unsupported methods 405 and rate limits 429. Retry a limited request after the interval in the `Retry-After` header. Check readiness after 503.

The default budget is 120 requests per client per 60 seconds per API process. Multiple replicas maintain separate counters. IPv4 and IPv6 clients can use a credential-free API with configurable CORS origins.

Keep the ETag from successful reads. Send it in `If-None-Match` to revalidate a representation with a 304. Fixed geographic results also support `If-Modified-Since`. Search responses have a shorter lifetime. Health checks and errors carry `no-store`. Retain the entire query string in cache keys.
