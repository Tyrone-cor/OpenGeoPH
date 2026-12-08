---
title: Pagination, filtering, sorting and search
sidebar:
    order: 4
---

Set `page` and `limit` to positive integers. Defaults are page 1 and 25 records, with a default maximum of 500. Follow `links.next` until it is null. Empty results have a total of zero.

Sort by `name` or `code` and choose `order=asc` or `order=desc`. The code breaks ties. Use `type`, `classification`, `regionCode`, `provinceCode`, `cityCode`, `municipalityCode` or `parentCode` on geographic collections. `parentCode` selects immediate children. An administrative province filter excludes independent cities.

```sh
curl 'http://localhost:3000/api/v1/locations?regionCode=0100000000&type=city&sort=code'
curl 'http://localhost:3000/api/v1/search?q=san%20isidro&limit=10'
```

Search folds case, accents, spacing and punctuation. It ranks exact codes, exact names, prefixes, other name matches and historical aliases. Enter up to 120 characters. Use a region or province filter to distinguish repeated names.
