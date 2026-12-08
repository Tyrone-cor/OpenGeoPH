import { it, expect, vi } from "vitest";
import { OpenGeoPH, OpenGeoPHError } from "../../packages/sdk/src/index.ts";
it("encodes search, version selection and propagates cancellation", async () => {
    const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockImplementation(async () => Response.json({ data: [], meta: { datasetVersion: "2099-Q1" } }));
    const geo = new OpenGeoPH({
        baseUrl: "https://example.test/api/v1/",
        datasetVersion: "2099-Q1",
        fetch,
    });
    const controller = new AbortController();
    await geo.search({ query: "San & Juan", signal: controller.signal });
    const [url, init] = fetch.mock.calls[0];
    expect(new URL(String(url)).searchParams.get("q")).toBe("San & Juan");
    expect(new URL(String(url)).searchParams.get("datasetVersion")).toBe("2099-Q1");
    controller.abort();
    expect(init?.signal?.aborted).toBe(true);
    await geo.regions.get("0100000000", { datasetVersion: "2099-Q2" });
    expect(String(fetch.mock.calls[1][0])).toContain("datasetVersion=2099-Q2");
});
it("exposes typed HTTP errors and retry details", async () => {
    const geo = new OpenGeoPH({
        baseUrl: "https://example.test",
        fetch: async () =>
            Response.json(
                { code: "RATE_LIMITED", detail: "Wait" },
                { status: 429, headers: { "retry-after": "7" } },
            ),
    });
    await expect(geo.locations.list()).rejects.toBeInstanceOf(OpenGeoPHError);
    await expect(geo.locations.list()).rejects.toMatchObject({ status: 429, retryAfter: "7" });
});
it("times out an unresponsive request", async () => {
    const geo = new OpenGeoPH({
        baseUrl: "https://example.test",
        timeoutMs: 10,
        fetch: (_url, init) =>
            new Promise((_resolve, reject) =>
                init?.signal?.addEventListener("abort", () => reject(init.signal?.reason)),
            ),
    });
    await expect(geo.regions.list()).rejects.toMatchObject({ name: "TimeoutError" });
});
