---
title: Geographic hierarchy and PSGC codes
sidebar:
    order: 2
---

A PSGC identifier is a ten-digit string. Some begin with zero. The optional nine-digit correspondence code refers to an earlier coding system. Treat both as opaque identifiers in applications.

Use `locations/{code}/children` to build an address picker. An NCR region can have a city or municipality directly beneath it. Manila has submunicipalities between its city and barangays. The Special Geographic Area contains municipalities. Independent component cities have a regional parent and can have a separate provincial statistical grouping.

| Field                                                | Interpretation                                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| parentCode                                           | Immediate published hierarchy used by the explorer                                             |
| regionCode, provinceCode, cityCode, municipalityCode | Administrative context, including the unit itself at its own level                             |
| groupingCode                                         | Separate PSGC grouping where established, including Isabela City's special province-level code |
| classification                                       | CC, ICC or HUC as recorded for cities                                                          |
| oldNames, status, note                               | Historical names, status and source annotations                                                |
| population, populationYear                           | Count and census year from the publication                                                     |
| urbanRural                                           | U or R when classified                                                                         |
| incomeClassification                                 | Source value, including qualification marks                                                    |

Lucena's HUC designation is statistical. The source footnote is retained on its record. The City of Isabela is in Region IX and does not acquire a Basilan provincial parent. Island-group IDs are supplementary slugs drawn from the PSA's Luzon, Visayas and Mindanao region lists. They sit outside the PSGC parent chain.

[PSA island groups](https://psa.gov.ph/classification/psgc/visayas)
