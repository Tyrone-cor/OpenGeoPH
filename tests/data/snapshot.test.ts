import { it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { verifySnapshot, openSnapshot, folder, active } from "@opengeoph/database";
import { fixture } from "../fixture.ts";
import { compare, activate, importWorkbook } from "../../scripts/snapshot.ts";
it("checks integrity, special groupings, exports, comparison and rollback", () => {
    const f = fixture();
    try {
        const m = verifySnapshot(f.root, "2099-Q2");
        const db = openSnapshot(f.root, m.version);
        try {
            const row = (code: string) => db.prepare("SELECT * FROM units WHERE code=?").get(code);
            expect(row("0101202000")).toMatchObject({ provinceCode: null, groupingCode: "0101200000" });
            expect(row("0130101001")).toMatchObject({ cityCode: "0130100000", parentCode: "0130101000" });
            expect(row("0199901000")?.parentCode).toBe("0199900000");
            expect(row("0190101000")).toMatchObject({
                groupingCode: "0190100000",
                parentCode: "0100000000",
            });
            expect(() => db.exec("DELETE FROM units")).toThrow();
            expect(db.prepare("pragma foreign_key_check").all()).toEqual([]);
        } finally {
            db.close();
        }
        const json = JSON.parse(readFileSync(join(folder(f.root, m.version), "locations.json"), "utf8"));
        expect(json.data).toHaveLength(m.total);
        expect(compare(f.root, "2099-Q1", "2099-Q2").modified).toBe(1);
        activate(f.root, "2099-Q1");
        expect(active(f.root).version).toBe("2099-Q1");
    } finally {
        f.dispose();
    }
});
it.skipIf(!existsSync("data/snapshots/2026-Q3/metadata.json"))(
    "checks the installed PSA release against known geographic edge cases",
    () => {
        const m = verifySnapshot("data", "2026-Q3");
        const db = openSnapshot("data", m.version);
        try {
            const row = (code: string) => db.prepare("SELECT * FROM units WHERE code=?").get(code);
            expect(row("1381701000")).toMatchObject({
                name: "Pateros",
                provinceCode: null,
                parentCode: "1300000000",
            });
            expect(row("0431200000")?.note).toContain("statistical purposes");
            expect(row("0990101000")?.groupingCode).toBe("0990100000");
            expect(row("1999900000")?.type).toBe("special-area");
            expect(row("0100000000")?.type).toBe("region");
            expect(row("1206313000")?.name).toBe("Surallah");
        } finally {
            db.close();
        }
    },
);
it.skipIf(!process.env.PSGC_TEST_FILE)(
    "re-imports the original Excel publication into an independent directory",
    async () => {
        const f = fixture();
        try {
            const m = await importWorkbook(f.root, process.env.PSGC_TEST_FILE!, "2026-Q3");
            expect(verifySnapshot(f.root, m.version).sourceSha256).toBe(m.sourceSha256);
            expect(
                (await importWorkbook(f.root, process.env.PSGC_TEST_FILE!, m.version)).snapshotSha256,
            ).toBe(m.snapshotSha256);
            expect(active(f.root).version).toBe("2099-Q2");
        } finally {
            f.dispose();
        }
    },
    90000,
);
