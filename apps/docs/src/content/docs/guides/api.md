---
title: Endpoints and responses
sidebar:
    order: 3
---

Every geographic route starts at `/api/v1`. The generated specification lists all routes and parameters. A single record contains `data` and `meta.datasetVersion`. Paginated responses also include totals and navigation links.

| Routes                                                                             | Purpose                                       |
| ---------------------------------------------------------------------------------- | --------------------------------------------- |
| /regions, /provinces, /cities, /municipalities, /cities-municipalities, /barangays | List units, append a code for one record      |
| /submunicipalities, /special-areas, /statistical-groups                            | Other source classifications                  |
| /locations/{code}/parents, /children                                               | Immediate administrative relations            |
| /locations/{code}/ancestors, /descendants                                          | Transitive relationships                      |
| /locations/{code}/hierarchy                                                        | Root through selected unit in hierarchy order |
| /regions/{code}/barangays, /provinces/{code}/cities                                | Administrative collections within a parent    |
| /island-groups/{slug}/regions                                                      | Supplementary grouping                        |
| /search, /metadata, /statistics                                                    | Search and source information                 |
| /datasets, /downloads                                                              | Catalogs of versions and artifacts            |
| /health, /ready                                                                    | Service liveness and dataset readiness        |

[Interactive API reference](/reference/) · [Download the OpenAPI document](/openapi.json)
