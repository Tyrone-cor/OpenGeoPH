import { it, expect } from "vitest";
import parser from "@apidevtools/swagger-parser";
import { buildApp } from "../../apps/api/src/app.ts";
import { config } from "../../apps/api/src/config.ts";
import { fixture } from "../fixture.ts";
it("validates the generated document and exercises every published GET route", async () => {
    const f = fixture();
    const app = await buildApp(config({ DATA_DIR: f.root, LOG_LEVEL: "silent", RATE_LIMIT_MAX: "5000" }));
    try {
        const spec = (await app.inject("/openapi.json")).json();
        await parser.validate(spec);
        for (const path of Object.keys(spec.paths)) {
            const family = path.split("/")[3];
            const codes: Record<string, string> = {
                regions: "0100000000",
                provinces: "0101200000",
                cities: "0130100000",
                municipalities: "0101201000",
                barangays: "0101201001",
                submunicipalities: "0130101000",
                "statistical-groups": "0190100000",
                "special-areas": "0199900000",
                "cities-municipalities": "0101201000",
                "island-groups": "luzon",
            };
            const url =
                path.replace("{code}", codes[family] ?? "0101201001").replace("{version}", "2099-Q2") +
                (path.endsWith("/search") ? "?q=fixture" : "");
            expect((await app.inject(url)).statusCode, url).toBe(200);
        }
        expect((await app.inject("/reference/")).body).toContain("Scalar.createApiReference");
    } finally {
        await app.close();
        f.dispose();
    }
}, 60000);
