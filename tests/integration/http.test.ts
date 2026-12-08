import { beforeAll, afterAll, it, expect } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { folder, snapshotManifest } from "@opengeoph/database";
import { buildApp } from "../../apps/api/src/app.ts";
import { config } from "../../apps/api/src/config.ts";
import { fixture } from "../fixture.ts";
let f: ReturnType<typeof fixture>, app: Awaited<ReturnType<typeof buildApp>>;
const url = "/api/v1";
beforeAll(async () => {
    f = fixture();
    app = await buildApp(
        config({ DATA_DIR: f.root, LOG_LEVEL: "silent", CORS_ORIGIN: "https://allowed.test" }),
    );
});
afterAll(async () => {
    await app.close();
    f.dispose();
});
it("paginates, sorts and pins results", async () => {
    const r = (
        await app.inject(
            url + "/locations?regionCode=0100000000&sort=code&order=desc&limit=2&datasetVersion=2099-Q1",
        )
    ).json();
    expect(r.data).toHaveLength(2);
    expect(r.data[0].code > r.data[1].code).toBe(true);
    expect(r.meta.datasetVersion).toBe("2099-Q1");
    expect((await app.inject(r.links.next)).json().data[0].code).not.toBe(r.data[0].code);
    expect((await app.inject(url + "/provinces/0101200000?datasetVersion=2099-Q1")).json().data.name).toBe(
        "Fixture Province",
    );
});
it.each(["penA", "ña-te", "0101201001", "viejo"])(
    "searches normalized names, codes and aliases %s",
    async (q) => {
        expect(
            (await app.inject(url + "/search?q=" + encodeURIComponent(q))).json().meta.total,
        ).toBeGreaterThan(0);
    },
);
it("follows multi-level ancestry in root-first order", async () =>
    expect(
        (await app.inject(url + "/locations/0130101001/hierarchy"))
            .json()
            .data.map((r: { type: string }) => r.type),
    ).toEqual(["region", "city", "submunicipality", "barangay"]));
it.each([
    ["/regions?limit=0", 400],
    ["/regions?limit=501", 400],
    ["/regions?sort=bad", 400],
    ["/regions?other=x", 400],
    ["/regions?datasetVersion=2099-Q4", 404],
    ["/locations/9999999999", 404],
    ["/locations/bad", 400],
    ["/search?q=%21%21", 400],
])("formats errors for %s", async (path, status) => {
    const r = await app.inject(url + path);
    expect(r.statusCode).toBe(status);
    expect(r.headers["content-type"]).toMatch(/application\/problem\+json/);
    expect(r.json().status).toBe(status);
    expect(r.headers["cache-control"]).toBe("no-store");
});
it("supports revalidation, safe CORS and head requests", async () => {
    const path = url + "/regions?datasetVersion=2099-Q1";
    const r = await app.inject({ url: path, headers: { origin: "https://allowed.test" } });
    expect(r.headers["access-control-allow-origin"]).toBe("https://allowed.test");
    expect(r.headers["cache-control"]).toContain("immutable");
    for (const [header, value] of [
        ["if-none-match", r.headers.etag],
        ["if-modified-since", r.headers["last-modified"]],
    ]) {
        const conditional = await app.inject({ url: path, headers: { [header as string]: String(value) } });
        expect(conditional.statusCode).toBe(304);
        expect(conditional.body).toBe("");
    }
    expect((await app.inject({ method: "HEAD", url: path })).body).toBe("");
    expect((await app.inject({ method: "POST", url: url + "/regions" })).statusCode).toBe(405);
    expect(
        (await app.inject({ url: path, headers: { origin: "https://untrusted.test" } })).headers[
            "access-control-allow-origin"
        ],
    ).toBeUndefined();
});
it("returns retry information when limited", async () => {
    const limited = await buildApp(config({ DATA_DIR: f.root, LOG_LEVEL: "silent", RATE_LIMIT_MAX: "1" }));
    try {
        await limited.inject(url + "/regions");
        const r = await limited.inject(url + "/regions");
        expect(r.statusCode).toBe(429);
        expect(r.headers["retry-after"]).toBeDefined();
        expect(r.json().status).toBe(429);
    } finally {
        await limited.close();
    }
});
it("shares separate query and download budgets while keeping the global limit", async () => {
    const limited = await buildApp(
        config({
            DATA_DIR: f.root,
            LOG_LEVEL: "silent",
            RATE_LIMIT_MAX: "5",
            QUERY_RATE_LIMIT_MAX: "1",
            DOWNLOAD_RATE_LIMIT_MAX: "1",
        }),
    );
    try {
        expect((await limited.inject(url + "/search?q=Fixture")).statusCode).toBe(200);
        const query = await limited.inject(url + "/locations/0100000000/descendants");
        expect(query.statusCode).toBe(429);
        expect(query.headers["retry-after"]).toBeDefined();
        expect((await limited.inject(url + "/downloads/2099-Q2/csv")).statusCode).toBe(200);
        expect((await limited.inject(url + "/downloads/2099-Q1/json")).statusCode).toBe(429);
        expect((await limited.inject(url + "/regions")).statusCode).toBe(200);
        expect((await limited.inject(url + "/regions")).statusCode).toBe(429);
    } finally {
        await limited.close();
    }
});
it("verifies every published snapshot manifest before starting when configured", async () => {
    const isolated = fixture();
    const manifests = join(isolated.root, "manifests");
    const settings = config({
        DATA_DIR: isolated.root,
        SNAPSHOT_MANIFEST_DIR: manifests,
        LOG_LEVEL: "silent",
    });
    try {
        mkdirSync(manifests);
        for (const version of ["2099-Q1", "2099-Q2"])
            writeFileSync(
                join(manifests, version + ".json"),
                JSON.stringify(snapshotManifest(isolated.root, version)),
            );
        const verified = await buildApp(settings);
        await verified.close();
        writeFileSync(join(folder(isolated.root, "2099-Q1"), "locations.csv"), "unexpected export data\n");
        await expect(buildApp(settings)).rejects.toThrow("Snapshot manifest mismatch for 2099-Q1");
    } finally {
        isolated.dispose();
    }
});
