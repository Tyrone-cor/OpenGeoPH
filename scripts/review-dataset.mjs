import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
async function review(version, source, digest) {
    if (!/^\d{4}-Q[1-4]$/.test(version) || !/^[a-f0-9]{64}$/i.test(digest))
        throw Error("Invalid quarter or checksum");
    const url = new URL(source);
    if (
        url.origin !== "https://psa.gov.ph" ||
        url.username ||
        url.password ||
        !url.pathname.endsWith(".xlsx")
    )
        throw Error("Expected an HTTPS PSA workbook");
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw Error("PSA returned " + res.status);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (createHash("sha256").update(bytes).digest("hex") !== digest.toLowerCase())
        throw Error("PSA workbook checksum mismatch");
    const file = join("data/raw", version + ".xlsx");
    await writeFile(file, bytes);
    run("import", "--file", file, "--version", version, "--sha256", digest);
    run("validate", "--version", version);
    await copyFile(
        join("data/snapshots", version, "metadata.json"),
        join("data/metadata", version + ".json"),
    );
}
function run(...args) {
    execFileSync(process.execPath, ["--import", "tsx", "scripts/data.ts", ...args], { stdio: "inherit" });
}
await mkdir("data/raw", { recursive: true });
await mkdir("data/metadata", { recursive: true });
const e = process.env;
if (e.PREVIOUS_VERSION) await review(e.PREVIOUS_VERSION, e.PREVIOUS_SOURCE, e.PREVIOUS_SHA256);
await review(e.VERSION, e.SOURCE, e.SHA256);
if (e.PREVIOUS_VERSION) run("compare", "--from", e.PREVIOUS_VERSION, "--to", e.VERSION);
