import { describe, it, expect } from "vitest";
import { extract, verifySummary } from "../../scripts/transform.ts";
import { assertVersion, normalize } from "@opengeoph/database";
import { config } from "../../apps/api/src/config.ts";
import { rows, header } from "../fixture.ts";
describe("normalization", () => {
    it("folds accents, case and punctuation for search", () =>
        expect(normalize("  PEÑA--Test ")).toBe("pena test"));
    it("retains string codes and reconstructs numeric source cells of known width", () => {
        const u = extract([header, [100000000, " Fixture  Region ", "Reg", null, null, 10000000]])
            .records[0];
        expect(u).toMatchObject({
            code: "0100000000",
            name: "Fixture Region",
            correspondenceCode: "010000000",
        });
    });
    it.each([
        ["invalid code", ["x", "Place", "Mun"]],
        ["unknown class", ["0101201002", "Place", "Mystery"]],
        ["duplicate", rows[1]],
        ["missing parent", ["0101101001", "Place", "Bgy"]],
    ])("rejects %s", (_, row) => expect(() => extract([...rows, row as string[]])).toThrow());
    it("rejects a summary discrepancy", () =>
        expect(() =>
            verifySummary(
                [
                    ["CODE", "REGION", "PROV.", "CITIES", "MUN.", "BGY."],
                    [null, "PHILIPPINES", 0, 0, 0, 0],
                ],
                extract(rows).records,
            ),
        ).toThrow(/mismatch/));
    it("requires a quarter and safe startup limits", () => {
        expect(() => assertVersion("../2026-Q0")).toThrow();
        expect(() => config({ MAX_PAGE_SIZE: "0" })).toThrow();
        expect(() => config({ TRUST_PROXY: "true" })).toThrow();
        expect(() => config({ CORS_ORIGIN: "https://example.test/path" })).toThrow();
    });
});
