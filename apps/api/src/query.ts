import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import { normalize, projection, type Kind, type Metadata, type PublicUnit } from "@opengeoph/database";
export type Query = {
    page?: number;
    limit?: number;
    sort?: "name" | "code";
    order?: "asc" | "desc";
    datasetVersion?: string;
    q?: string;
    type?: Kind;
    classification?: string;
    regionCode?: string;
    provinceCode?: string;
    cityCode?: string;
    municipalityCode?: string;
    parentCode?: string;
};
export const resources = {
    regions: ["region"],
    provinces: ["province"],
    cities: ["city"],
    municipalities: ["municipality"],
    "cities-municipalities": ["city", "municipality"],
    barangays: ["barangay"],
    submunicipalities: ["submunicipality"],
    "special-areas": ["special-area"],
    "statistical-groups": ["statistical-group"],
    locations: [],
} satisfies Record<string, Kind[]>;
export function fail(status: number, code: string, message: string): never {
    throw Object.assign(new Error(message), { statusCode: status, publicCode: code });
}
export function pagination(url: string, query: Query, total: number, defaultSize: number, version: string) {
    const page = query.page ?? 1,
        limit = query.limit ?? defaultSize,
        totalPages = Math.ceil(total / limit);
    const link = (n: number) => {
        const u = new URL(url, "http://localhost");
        u.searchParams.set("page", String(n));
        u.searchParams.set("limit", String(limit));
        return u.pathname + u.search;
    };
    return {
        meta: { page, limit, total, totalPages, datasetVersion: version },
        links: {
            first: link(1),
            last: link(Math.max(1, totalPages)),
            next: page < totalPages ? link(page + 1) : null,
            prev: page > 1 ? link(page - 1) : null,
        },
    };
}
export interface Scope {
    types?: readonly Kind[];
    field?: "regionCode" | "provinceCode" | "cityCode" | "municipalityCode" | "parentCode" | "groupingCode";
    code?: string;
    lineage?: "ancestors" | "descendants" | "hierarchy" | "parents";
    regions?: string[];
}
export function list(db: DatabaseSync, q: Query, scope: Scope, defaultSize: number, dataset: Metadata) {
    const where: string[] = [],
        values: SQLInputValue[] = [];
    let cte = "",
        rank = "";
    const rankValues: string[] = [];
    if (scope.types?.length) {
        where.push("u.type IN (" + scope.types.map(() => "?").join(",") + ")");
        values.push(...scope.types);
    }
    if (scope.regions) {
        where.push("u.code IN (" + scope.regions.map(() => "?").join(",") + ")");
        values.push(...scope.regions);
    }
    if (scope.field) {
        where.push("u." + scope.field + " = ? AND u.code <> ?");
        values.push(scope.code!, scope.code!);
    }
    let depthOrder = "";
    if (scope.lineage) {
        const down = scope.lineage === "descendants";
        cte =
            "WITH RECURSIVE chain(code,parentCode,depth) AS (SELECT code,parentCode,0 FROM units WHERE code=? UNION ALL SELECT n.code,n.parentCode,c.depth+1 FROM units n JOIN chain c ON " +
            (down ? "n.parentCode=c.code" : "n.code=c.parentCode") +
            ") ";
        values.unshift(scope.code!);
        where.push(
            "u.code IN (SELECT code FROM chain WHERE " +
                (scope.lineage === "parents"
                    ? "depth=1"
                    : scope.lineage === "hierarchy"
                      ? "depth>=0"
                      : "depth>0") +
                ")",
        );
        if (!down) depthOrder = "(SELECT depth FROM chain WHERE code=u.code) DESC, ";
    }
    for (const key of [
        "regionCode",
        "provinceCode",
        "cityCode",
        "municipalityCode",
        "parentCode",
        "type",
        "classification",
    ] as const) {
        if (q[key]) {
            where.push("u." + key + "=?");
            values.push(q[key]!);
        }
    }
    if (q.q !== undefined) {
        const needle = normalize(q.q);
        if (!needle) fail(400, "INVALID_QUERY", "Enter a name or PSGC code.");
        const like = "%" + needle + "%";
        if (needle.length >= 3) {
            where.push(
                "(u.code=? OR u.rowid IN (SELECT rowid FROM search_index WHERE search_index MATCH ?))",
            );
            values.push(needle, '"' + needle + '"');
        } else {
            where.push("(u.code=? OR u.normalizedName LIKE ? OR u.normalizedAliases LIKE ?)");
            values.push(needle, like, like);
        }
        rank =
            "CASE WHEN u.code=? THEN 0 WHEN u.normalizedName=? THEN 1 WHEN u.normalizedName LIKE ? THEN 2 WHEN u.normalizedName LIKE ? THEN 3 ELSE 4 END, ";
        rankValues.push(needle, needle, needle + "%", like);
    }
    const from = " FROM units u" + (where.length ? " WHERE " + where.join(" AND ") : "");
    const unfiltered = where.length === (scope.types?.length ? 1 : 0);
    const total = unfiltered
        ? scope.types?.length
            ? scope.types.reduce((sum, type) => sum + (dataset.counts[type] ?? 0), 0)
            : dataset.total
        : Number(db.prepare(cte + "SELECT COUNT(*) AS n" + from).get(...values)?.n ?? 0);
    const order =
        (q.sort === "code" ? "u.code" : "u.normalizedName") +
        (q.order === "desc" ? " DESC" : " ASC") +
        ", u.code ASC";
    const limit = q.limit ?? defaultSize;
    const data = db
        .prepare(
            cte +
                "SELECT " +
                projection +
                from +
                " ORDER BY " +
                rank +
                depthOrder +
                order +
                " LIMIT ? OFFSET ?",
        )
        .all(...values, ...rankValues, limit, ((q.page ?? 1) - 1) * limit) as unknown as PublicUnit[];
    return { total, data };
}
