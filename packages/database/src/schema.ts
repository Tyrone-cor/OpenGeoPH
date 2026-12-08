import { sqliteTable, text, integer, index, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
export const kinds = [
    "region",
    "province",
    "city",
    "municipality",
    "barangay",
    "submunicipality",
    "special-area",
    "statistical-group",
] as const;
export type Kind = (typeof kinds)[number];
export const units = sqliteTable(
    "units",
    {
        code: text().primaryKey(),
        name: text().notNull(),
        type: text({ enum: kinds }).notNull(),
        parentCode: text().references((): AnySQLiteColumn => units.code),
        regionCode: text()
            .notNull()
            .references((): AnySQLiteColumn => units.code),
        provinceCode: text().references((): AnySQLiteColumn => units.code),
        cityCode: text().references((): AnySQLiteColumn => units.code),
        municipalityCode: text().references((): AnySQLiteColumn => units.code),
        groupingCode: text().references((): AnySQLiteColumn => units.code),
        correspondenceCode: text(),
        oldNames: text(),
        classification: text(),
        incomeClassification: text(),
        urbanRural: text(),
        population: integer(),
        populationYear: integer(),
        status: text(),
        note: text(),
        normalizedName: text().notNull(),
        normalizedAliases: text().notNull(),
    },
    (t) => [
        index("units_type_name").on(t.type, t.normalizedName, t.code),
        index("units_name").on(t.normalizedName, t.code),
        ...(
            [
                t.parentCode,
                t.regionCode,
                t.provinceCode,
                t.cityCode,
                t.municipalityCode,
                t.groupingCode,
                t.correspondenceCode,
            ] as const
        ).map((c) => index("units_" + c.name).on(c)),
    ],
);
export const dataset = sqliteTable("dataset", {
    version: text().primaryKey(),
    publicationDate: text().notNull(),
    sourceUrl: text().notNull(),
    sourceSha256: text().notNull(),
});
export type Unit = typeof units.$inferSelect;
export type PublicUnit = Omit<Unit, "normalizedName" | "normalizedAliases">;
