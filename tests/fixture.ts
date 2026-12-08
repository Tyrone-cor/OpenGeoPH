import { mkdtempSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { folder, sha256, type Metadata } from "@opengeoph/database";
import { extract } from "../scripts/transform.ts";
import { writeDatabase, activate, atomicJson, exportFiles } from "../scripts/snapshot.ts";
export const header = [
    "10-digit PSGC",
    "Name",
    "Geographic Level",
    "City Class",
    "Old names",
    "Correspondence Code",
    "2024 Population",
    "Status",
];
// Invented names in isolated test snapshots. Codes illustrate structural cases.
export const rows = [
    header,
    ["0100000000", "Fixture Region", "Reg"],
    ["0101200000", "Fixture Province", "Prov"],
    ["0101201000", "Fixture Town", "Mun", null, "Viejo"],
    ["0101201001", "Peña-Test", "Bgy"],
    ["0101202000", "Fixture Independent", "City", "ICC"],
    ["0130100000", "Fixture Metro", "City", "HUC"],
    ["0130101000", "Fixture District", "SubMun"],
    ["0130101001", "Fixture Ward", "Bgy"],
    ["0199900000", "Special Geographic Area", null],
    ["0199901000", "Fixture Area Town", "Mun"],
    ["0190100000", "City of Isabela (Not a Province)", null],
    ["0190101000", "Fixture Component", "City", "CC"],
];
export function fixture() {
    const root = mkdtempSync(join(tmpdir(), "opengeoph-vitest-"));
    for (const v of ["2099-Q1", "2099-Q2"]) {
        const dir = folder(root, v);
        mkdirSync(dir, { recursive: true });
        const { records } = extract(rows);
        if (v === "2099-Q2") records[1].name = "Fixture Province II";
        const counts: Metadata["counts"] = {};
        for (const u of records) counts[u.type] = (counts[u.type] ?? 0) + 1;
        const info = {
            version: v,
            publicationDate: "2099-01-01",
            sourceUrl: "https://example.invalid/test-fixture",
            sourceSha256: sha256("synthetic " + v),
        };
        writeDatabase(join(dir, "locations.sqlite"), info, records);
        const m: Metadata = {
            ...info,
            importedAt: "2026-01-01T00:00:00Z",
            sourceFilename: "synthetic-test-only",
            snapshotSha256: sha256(readFileSync(join(dir, "locations.sqlite"))),
            total: records.length,
            counts,
            validationStatus: "passed",
            downloads: true,
            attribution: "Synthetic Vitest fixture",
            useConstraints: null,
            warnings: [],
        };
        atomicJson(join(dir, "metadata.json"), m);
        exportFiles(dir, m);
        activate(root, v);
    }
    return { root, dispose: () => rmSync(root, { recursive: true, force: true }) };
}
