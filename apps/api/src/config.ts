import { resolve } from "node:path";
import { isIP } from "node:net";
export function config(env: NodeJS.ProcessEnv = process.env) {
    const int = (key: string, fallback: number, maximum: number) => {
        const v = env[key] ?? String(fallback);
        if (!/^\d+$/.test(v) || Number(v) < 1 || Number(v) > maximum) throw Error("Invalid " + key);
        return Number(v);
    };
    const level = env.LOG_LEVEL ?? "info";
    if (!["trace", "debug", "info", "warn", "error", "fatal", "silent"].includes(level))
        throw Error("Invalid LOG_LEVEL");
    const origin = env.CORS_ORIGIN ?? "*";
    if (origin !== "*")
        for (const s of origin.split(",")) {
            if (!/^https?:\/\//.test(s) || new URL(s).origin !== s) throw Error("Invalid CORS_ORIGIN");
        }
    const proxy = env.TRUST_PROXY?.split(",");
    if (proxy?.some((ip) => !isIP(ip))) throw Error("TRUST_PROXY requires explicit proxy IP addresses");
    const max = int("MAX_PAGE_SIZE", 500, 5000),
        defaultSize = int("DEFAULT_PAGE_SIZE", 25, max);
    const mode = env.NODE_ENV ?? "development";
    if (!["test", "development", "production"].includes(mode)) throw Error("Invalid NODE_ENV");
    const rate = int("RATE_LIMIT_MAX", 120, 1000000);
    return {
        root: resolve(env.DATA_DIR ?? "data"),
        manifests: env.SNAPSHOT_MANIFEST_DIR ? resolve(env.SNAPSHOT_MANIFEST_DIR) : undefined,
        host: env.HOST ?? "0.0.0.0",
        port: int("PORT", 3000, 65535),
        level,
        origin: origin === "*" ? "*" : origin.split(","),
        proxy: proxy ?? false,
        max,
        defaultSize,
        rate,
        queryRate: Math.min(rate, int("QUERY_RATE_LIMIT_MAX", 30, 1000000)),
        downloadRate: Math.min(rate, int("DOWNLOAD_RATE_LIMIT_MAX", 10, 1000000)),
        window: int("RATE_LIMIT_WINDOW", 60000, 86400000),
    };
}
export type Config = ReturnType<typeof config>;
