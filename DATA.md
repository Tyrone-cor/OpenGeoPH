# Dataset provenance

The supplied third-quarter 2026 PSGC workbook is the baseline for this adapter. Its Metadata sheet names the Philippine Statistics Authority as originator and gives 30 September 2026 as the publication date. The PSA release announcement is dated 12 October 2026. The local source digest is SHA-256 `8aad47f84e4f6317dc4222b9fe35d36b5d71f2b74ad8f0c7622289c131dc9a59`.

[PSA PSGC publication catalog](https://psa.gov.ph/classification/psgc) · [Official workbook attachment](https://psa.gov.ph/system/files/scd/PSGC-3Q-2026-Publication-Datafile.xlsx)

## Distribution

The Metadata sheet lists no access constraints. Its use constraint requires acknowledgement of the Philippine Statistics Authority as source. PSA provides the PSGC without warranty and assigns responsibility for interpretation to the user. Distribute the attribution and this provenance with exports. The MIT license applies to OpenGeoPH software. Each new publication needs a terms review before enabling bulk downloads. Unknown workbook digests default to local analysis with bulk downloads disabled. The CI dataset workflow accepts only a PSA-hosted workbook whose bytes match a supplied digest.

## Adapter and checks

The importer locates the masterlist by its headers and cross-checks the separate National Summary by region and nationwide. The 10-digit coding structure in the workbook provides region, province-level, municipality-level and barangay segments of 2, 3, 2 and 3 digits. The adapter resolves these candidates against the actual row classification. HUCs, ICCs, province-level groupings and Manila districts have distinct parent rules. It retains each explicitly coded grouping row and skips the explanatory footer. Text and numeric Excel cells are converted to fixed-width string identifiers. A classification or required relationship outside supported layouts fails the import.

Population year comes from the source header. Empty cells remain null. Lucena's attached footnote becomes a separate note. The Isabela grouping has no reliable population. Codes that occur in historical formats are preserved as correspondence values, including leading zeros. Context fields carry the unit's own code at its own level.

Island groups are supplementary. The region membership map uses the PSA catalog. Its slugs have no PSGC identifier status. [Luzon](https://psa.gov.ph/classification/psgc/luzon) · [Visayas](https://psa.gov.ph/classification/psgc/visayas) · [Mindanao](https://psa.gov.ph/classification/psgc/mindanao)

## Review a quarter

1. Retrieve the workbook from the PSA release. Record its URL and checksum, inspect metadata and terms, and review changes in column definitions or coding structure.
2. Import using the intended quarter and expected digest. Inspect warnings and compare the generated counts with the source summary.
3. Compare to the prior imported version. Review name changes, reorganizations, independent-city assignments and possible recodes against the official change tables.
4. Review any new distribution grant, then enable the corresponding digest in the importer if appropriate. Activate only after review. Restart the API to expose the selected catalog.

JSON and CSV use UTF-8. Read PSGC columns as text when loading CSV into a spreadsheet program. The API and JSON retain the original string types.
