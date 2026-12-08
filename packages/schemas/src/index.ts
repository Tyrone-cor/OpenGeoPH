import { Type as T, type TSchema, type Static } from "@sinclair/typebox";
export const code = T.String({ pattern: "^[0-9]{10}$", examples: ["0100000000"] }),
    version = T.String({ pattern: "^[0-9]{4}-Q[1-4]$" });
export const kind = T.Union(
    [
        "region",
        "province",
        "city",
        "municipality",
        "barangay",
        "submunicipality",
        "special-area",
        "statistical-group",
    ].map((v) => T.Literal(v)),
);
const str = T.String(),
    num = T.Integer(),
    nullable = T.Union([str, T.Null()]);
export const unit = T.Object({
    code,
    name: str,
    type: kind,
    parentCode: nullable,
    regionCode: code,
    provinceCode: nullable,
    cityCode: nullable,
    municipalityCode: nullable,
    groupingCode: nullable,
    correspondenceCode: nullable,
    oldNames: nullable,
    classification: nullable,
    incomeClassification: nullable,
    urbanRural: nullable,
    population: T.Union([num, T.Null()]),
    populationYear: T.Union([num, T.Null()]),
    status: nullable,
    note: nullable,
});
export const metadataSchema = T.Object({
    version,
    publicationDate: str,
    importedAt: str,
    sourceUrl: str,
    sourceFilename: str,
    sourceSha256: str,
    snapshotSha256: str,
    counts: T.Record(str, num),
    total: num,
    validationStatus: T.Literal("passed"),
    attribution: str,
    useConstraints: nullable,
    downloads: T.Boolean(),
    warnings: T.Array(str),
});
export const problem = T.Object({
    type: str,
    title: str,
    status: num,
    detail: str,
    instance: str,
    code: str,
});
export const single = (data: TSchema) => T.Object({ data, meta: T.Object({ datasetVersion: version }) });
export const collection = (item: TSchema) =>
    T.Object({
        data: T.Array(item),
        meta: T.Object({ datasetVersion: version, page: num, limit: num, total: num, totalPages: num }),
        links: T.Object({ first: str, last: str, next: nullable, prev: nullable }),
    });
export const selected = T.Object({ datasetVersion: T.Optional(version) }, { additionalProperties: false });
export function querySchema(max: number, search = false) {
    return T.Object(
        {
            ...selected.properties,
            page: T.Optional(T.Integer({ minimum: 1, maximum: 100000000 })),
            limit: T.Optional(T.Integer({ minimum: 1, maximum: max })),
            sort: T.Optional(T.Union([T.Literal("name"), T.Literal("code")])),
            order: T.Optional(T.Union([T.Literal("asc"), T.Literal("desc")])),
            type: T.Optional(kind),
            classification: T.Optional(T.Union(["CC", "ICC", "HUC"].map((v) => T.Literal(v)))),
            ...Object.fromEntries(
                ["regionCode", "provinceCode", "cityCode", "municipalityCode", "parentCode"].map((k) => [
                    k,
                    T.Optional(code),
                ]),
            ),
            ...(search
                ? {
                      q: T.String({
                          minLength: 1,
                          maxLength: 120,
                          description: "Name, historical name or PSGC code",
                          examples: ["Surallah"],
                      }),
                  }
                : {}),
        },
        { additionalProperties: false },
    );
}
export type Problem = Static<typeof problem>;
