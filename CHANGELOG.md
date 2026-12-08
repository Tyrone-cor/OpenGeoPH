# Changelog

## [0.2.1](https://github.com/Tyrone-cor/OpenGeoPH/compare/v0.2.0...v0.2.1) (2026-12-08)


### Bug Fixes

* harden production deployment and verify dataset snapshots ([1c8c869](https://github.com/Tyrone-cor/OpenGeoPH/commit/1c8c8690a68d9cc1ed30c4249288e603ec02b1f3))
* harden production deployment and verify dataset snapshots ([e21ada3](https://github.com/Tyrone-cor/OpenGeoPH/commit/e21ada3358137fdc37dae9c4f39ccd3d341b43f9))
* patch API and Caddy container vulnerabilities ([0c48cd1](https://github.com/Tyrone-cor/OpenGeoPH/commit/0c48cd16f5b17fecb1bb2b053ed4a6b066004b62))

## [0.2.0](https://github.com/Tyrone-cor/OpenGeoPH/compare/v0.1.0...v0.2.0) (2026-12-08)


### Features

* start OpenGeoPH automatically on VS Code workspace open ([a1f131a](https://github.com/Tyrone-cor/OpenGeoPH/commit/a1f131ab01e35e119cdec41fc1413f41d8d19f1d))


### Bug Fixes

* reserve Caddy’s static IP outside the Docker allocation range ([09fc9fe](https://github.com/Tyrone-cor/OpenGeoPH/commit/09fc9fec46a4b800daf528db00a89e259d762240))

## 0.1.0

- Added a versioned PSGC workbook importer, national and regional integrity checks, snapshot activation and historical comparison.
- Added the geographic REST API, indexed search, conditional requests, Scalar API reference and JavaScript/TypeScript SDK.
- Added searchable documentation, interactive playground, geographic explorer and dataset downloads.
- Added local test suites, benchmark, container deployment and review workflows.

Geographic release changes are reported by dataset quarter under `/api/v1/datasets/{version}/changes`.
