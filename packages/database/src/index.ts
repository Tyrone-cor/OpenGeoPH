import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { getTableColumns } from "drizzle-orm";
import { units, type Kind } from "./schema.ts";
export * from "./schema.ts";
export const versionPattern = "^[0-9]{4}-Q[1-4]$";
export const sourceUrl = "https://psa.gov.ph/classification/psgc";
export const fields = Object.keys(getTableColumns(units)).filter((k) => !k.startsWith("normalized"));
export const projection = fields.map((k) => 'u."' + k + '"').join(", ");
export function normalize(s: string) {
    return s
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}
export function assertVersion(value: string) {
    if (!new RegExp(versionPattern).test(value))
        throw Error("Expected dataset version YYYY-Q1 through YYYY-Q4");
    return value;
}
export function folder(root: string, version: string) {
    return resolve(root, "snapshots", assertVersion(version));
}
export function sha256(bytes: Buffer | string) {
    return createHash("sha256").update(bytes).digest("hex");
}
export interface Metadata {
    version: string;
    publicationDate: string;
    importedAt: string;
    sourceUrl: string;
    sourceFilename: string;
    sourceSha256: string;
    snapshotSha256: string;
    counts: Partial<Record<Kind, number>>;
    total: number;
    validationStatus: "passed";
    attribution: string;
    useConstraints: string | null;
    downloads: boolean;
    warnings: string[];
}
export function metadata(root: string, v: string): Metadata {
    return JSON.parse(readFileSync(join(folder(root, v), "metadata.json"), "utf8"));
}
export function snapshotManifest(root: string, v: string) {
    const dir = folder(root, v);
    const names = ["metadata.json", "locations.sqlite"];
    if (metadata(root, v).downloads) names.push("locations.csv", "locations.json");
    const files = Object.fromEntries(names.map((name) => [name, sha256(readFileSync(join(dir, name)))]));
    return { version: v, files };
}
export function verifySnapshotManifest(root: string, v: string, manifestFile: string) {
    const expected: unknown = JSON.parse(readFileSync(manifestFile, "utf8"));
    if (!isDeepStrictEqual(expected, snapshotManifest(root, v)))
        throw Error("Snapshot manifest mismatch for " + v);
}
export function active(root: string): { version: string; activatedAt: string } {
    return JSON.parse(readFileSync(join(root, "active.json"), "utf8"));
}
export function published(root: string) {
    const base = join(root, "snapshots");
    return existsSync(base)
        ? readdirSync(base)
              .filter((v) => new RegExp(versionPattern).test(v) && existsSync(join(base, v, "published")))
              .sort()
              .reverse()
        : [];
}
export function openSnapshot(root: string, v: string) {
    return new DatabaseSync(join(folder(root, v), "locations.sqlite"), { readOnly: true });
}
export function orm(db: DatabaseSync) {
    return drizzle(async (sql, params, method) => {
        const stmt = db.prepare(sql);
        if (method === "run") {
            stmt.run(...params);
            return { rows: [] };
        }
        if (method === "get") {
            const row = stmt.get(...params);
            return { rows: row ? Object.values(row) : [] };
        }
        return { rows: stmt.all(...params).map(Object.values) };
    });
}
export function verifySnapshot(root: string, v: string) {
    const meta = metadata(root, v);
    const dir = folder(root, v);
    if (
        meta.version !== v ||
        meta.validationStatus !== "passed" ||
        sha256(readFileSync(join(dir, "locations.sqlite"))) !== meta.snapshotSha256
    )
        throw Error("Invalid snapshot checksum or metadata for " + v);
    const db = openSnapshot(root, v);
    try {
        const source = db.prepare("SELECT * FROM dataset").get();
        if (
            source?.version !== v ||
            source.sourceSha256 !== meta.sourceSha256 ||
            db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
            db.prepare("PRAGMA foreign_key_check").get()
        )
            throw Error("Snapshot integrity check failed");
        const counts = db.prepare("SELECT type,count(*) AS n FROM units GROUP BY type").all();
        if (
            !counts.length ||
            counts.length !== Object.keys(meta.counts).length ||
            counts.some((r) => meta.counts[r.type as Kind] !== r.n) ||
            meta.total !== counts.reduce((n, r) => n + Number(r.n), 0)
        )
            throw Error("Snapshot totals disagree");
    } finally {
        db.close();
    }
    return meta;
}
export const islands: Record<string, string[]> = {
    luzon: ["01", "02", "03", "04", "05", "13", "14", "17"],
    visayas: ["06", "07", "08", "18"],
    mindanao: ["09", "10", "11", "12", "16", "19"],
};
