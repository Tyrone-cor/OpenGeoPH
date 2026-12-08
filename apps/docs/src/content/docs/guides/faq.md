---
title: Frequently asked questions
sidebar:
    order: 10
---

### Do I need an API key?

No. Public endpoints use per-client rate limits.

### Why is a city's province null?

An independent city may have a region as its immediate parent. Use the parent and grouping fields on the record. The explorer follows the administrative parent field.

### Can I reproduce an earlier result?

Record the quarter and use `datasetVersion` for future requests. The instance must have that quarter published. Compare the source and snapshot checksums in metadata.

### What happens if a publication changes format?

The importer checks the worksheet headers, supported classifications, parent records and source totals. An unrecognized publication fails validation before it can become active.

### Is OpenGeoPH an official PSA service?

OpenGeoPH is an independent open-source project. PSA publishes the underlying PSGC.
