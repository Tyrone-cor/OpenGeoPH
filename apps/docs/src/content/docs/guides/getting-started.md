---
title: Getting started
sidebar:
    order: 1
---

OpenGeoPH serves Philippine administrative geography over HTTP. Choose a public instance operated by your organization, or run a copy locally. All examples here assume a local server on port 3000.

```sh
curl 'http://localhost:3000/api/v1/regions?limit=3'
curl 'http://localhost:3000/api/v1/search?q=Surallah&type=municipality'
```

Read the records in `data`. Keep the ten-character `code` string as the address identifier. Store `meta.datasetVersion` with it when addresses must be reproducible.

[API playground](/playground/) · [Geographic explorer](/explorer/) · [Installation and self-hosting](/guides/self-hosting/)
