import { buildApp } from "../apps/api/src/app.ts";
import { config } from "../apps/api/src/config.ts";
const benchmarkLimit = 1000000;
const app = await buildApp({
    ...config(),
    level: "silent",
    rate: benchmarkLimit,
    queryRate: benchmarkLimit,
    downloadRate: benchmarkLimit,
});
const address = await app.listen({ host: "127.0.0.1", port: 0 });
const sample = (await app.inject("/api/v1/municipalities?limit=1")).json().data[0];
if (!sample) throw Error("Benchmark needs a municipality record");
process.send?.({ address, code: sample.code, name: sample.name });
process.on("message", async (m) => {
    if (m === "memory") process.send?.({ rss: process.memoryUsage().rss });
    if (m === "close") {
        await app.close();
        process.disconnect?.();
    }
});
