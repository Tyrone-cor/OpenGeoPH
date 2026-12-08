import { fork } from "node:child_process";
import { once } from "node:events";
import autocannon from "autocannon";
const duration = Number(process.env.BENCH_SECONDS ?? 5),
    connections = Number(process.env.BENCH_CONNECTIONS ?? 8);
if (
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 300 ||
    !Number.isInteger(connections) ||
    connections < 1 ||
    connections > 100
)
    throw Error("Use 1–300 seconds and 1–100 connections");
const server = fork("scripts/benchmark-server.ts", {
    execArgv: ["--import", "tsx"],
    stdio: ["ignore", "inherit", "inherit", "ipc"],
});
async function message() {
    return new Promise((resolve, reject) => {
        const done = (m) => {
            server.off("exit", exit);
            resolve(m);
        };
        const exit = (code) => {
            server.off("message", done);
            reject(Error("Benchmark server exited " + code));
        };
        server.once("exit", exit);
        server.once("message", done);
    });
}
try {
    const { address, code, name } = await message();
    const reports = [];
    for (const [workload, path] of [
        ["regions", "regions"],
        ["barangays", "barangays"],
        ["lookup", "locations/" + code],
        ["search", "search?q=" + encodeURIComponent(name)],
        ["hierarchy", "locations/" + code + "/hierarchy"],
    ]) {
        const times = [];
        const run = autocannon({ url: address + "/api/v1/" + path, duration, connections, pipelining: 1 });
        run.on("response", (_client, _status, _bytes, ms) => times.push(ms));
        const [r] = await once(run, "done");
        const pending = message();
        server.send("memory");
        const { rss } = await pending;
        times.sort((a, b) => a - b);
        const percentile = (n) => times[Math.max(0, Math.ceil(times.length * n) - 1)] ?? null;
        const failed = r.errors + r.non2xx;
        reports.push({
            workload,
            requests: r.requests.total,
            requestsPerSecond: r.requests.average,
            meanMs: r.latency.average,
            p50Ms: percentile(0.5),
            p95Ms: percentile(0.95),
            p99Ms: percentile(0.99),
            errorRate: failed / Math.max(1, r.requests.total + r.errors),
            serverRssMiB: Math.round(rss / 1048576),
        });
        if (failed || !r.requests.total) process.exitCode = 1;
    }
    console.log(
        JSON.stringify(
            { node: process.version, durationSecondsPerWorkload: duration, connections, reports },
            null,
            4,
        ),
    );
} finally {
    if (server.connected) server.send("close");
}
