---
title: Data sources, versioning and downloads
sidebar:
    order: 6
---

The Philippine Statistics Authority publishes the Philippine Standard Geographic Code. API version v1 describes the software contract. A dataset version such as 2026-Q3 identifies the quarter. Select a historical snapshot with `?datasetVersion=2026-Q3`. The default is the operator's active quarter. `/datasets/latest` returns the most recent published quarter, including after an operator rollback.

The supplied workbook's Metadata sheet dates the dataset to 30 September 2026. The accompanying PSA announcement was released on 12 October 2026. Its metadata lists no access constraints and requires acknowledgement of PSA. Retain PSA attribution and the source URL in derivative products. The workbook disclaims warranty and assigns interpretation to the user. The MIT software license covers project code.

The importer enables bulk distribution only for the reviewed workbook digest and terms. Review future publications independently. JSON includes attribution, CSV starts with a header row, and SQLite carries source metadata in its dataset table. Treat code columns as text when importing CSV into a spreadsheet.

The catalog includes available formats and checksums. The changes endpoint contains comparisons with earlier published quarters when generated. An empty array means no comparison has been produced. Possible recodes require review.

[Dataset catalog](/datasets/) · [Official PSA publication](https://psa.gov.ph/classification/psgc)
