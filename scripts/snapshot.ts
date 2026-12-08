import { DatabaseSync } from "node:sqlite";
import {
    closeSync,
    openSync,
    writeSync,
    existsSync,
    readFileSync,
    readdirSync,
    writeFileSync,
    renameSync,
    mkdtempSync,
    mkdirSync,
    rmSync,
} from "node:fs";
import { join, basename, dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import readExcel from "read-excel-file/node";
import {
    active,
    assertVersion,
    fields,
    folder,
    openSnapshot,
    projection,
    sha256,
    sourceUrl,
    verifySnapshot,
    type Metadata,
    type Unit,
    type PublicUnit,
} from "@opengeoph/database";
import { clean, extract, verifySummary } from "./transform.ts";
export function migrate(db: DatabaseSync) {
    db.exec("CREATE TABLE IF NOT EXISTS migrations (file TEXT PRIMARY KEY)");
    const dir = resolve("packages/database/migrations");
    for (const file of readdirSync(dir)
        .filter((f) => f.endsWith(".sql"))
        .sort()) {
        if (db.prepare("SELECT 1 FROM migrations WHERE file=?").get(file)) continue;
        db.exec("BEGIN");
        try {
            db.exec(readFileSync(join(dir, file), "utf8"));
            db.prepare("INSERT INTO migrations VALUES (?)").run(file);
            db.exec("COMMIT");
        } catch (error) {
            db.exec("ROLLBACK");
            throw error;
        }
    }
    db.exec(
        "CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(normalizedName, normalizedAliases, tokenize='trigram')",
    );
}
export function writeDatabase(
    file: string,
    info: Pick<Metadata, "version" | "publicationDate" | "sourceUrl" | "sourceSha256">,
    records: Unit[],
) {
    const db = new DatabaseSync(file);
    try {
        migrate(db);
        db.exec("PRAGMA foreign_keys=ON; BEGIN; PRAGMA defer_foreign_keys=ON;");
        db.prepare("INSERT INTO dataset VALUES (?,?,?,?)").run(
            info.version,
            info.publicationDate,
            info.sourceUrl,
            info.sourceSha256,
        );
        const cols = [...fields, "normalizedName", "normalizedAliases"] as (keyof Unit)[];
        const insert = db.prepare(
            "INSERT INTO units (" + cols.join(",") + ") VALUES (" + cols.map(() => "?").join(",") + ")",
        );
        for (const u of records) insert.run(...cols.map((k) => u[k]));
        db.exec(
            "INSERT INTO search_index(rowid,normalizedName,normalizedAliases) SELECT rowid,normalizedName,normalizedAliases FROM units; COMMIT; ANALYZE;",
        );
        if (
            db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
            db.prepare("PRAGMA foreign_key_check").get()
        )
            throw Error("Invalid generated database");
    } finally {
        db.close();
    }
}
export function atomicJson(file: string, value: unknown) {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = file + "." + randomUUID() + ".tmp";
    try {
        writeFileSync(tmp, JSON.stringify(value, null, 4) + "\n");
        renameSync(tmp, file);
    } finally {
        rmSync(tmp, { force: true });
    }
}
export function exportFiles(dir: string, meta: Metadata) {
    if (!meta.downloads) throw Error("Redistribution has not been verified for this workbook.");
    const db = new DatabaseSync(join(dir, "locations.sqlite"), { readOnly: true });
    const tmp = mkdtempSync(join(dir, ".export-"));
    try {
        const json = openSync(join(tmp, "locations.json"), "w");
        const csv = openSync(join(tmp, "locations.csv"), "w");
        try {
            const writeCsv = (row: unknown[]) =>
                writeSync(
                    csv,
                    row.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(",") + "\r\n",
                );
            writeSync(
                json,
                JSON.stringify({
                    datasetVersion: meta.version,
                    source: meta.sourceUrl,
                    attribution: meta.attribution,
                }).slice(0, -1) + ',"data":[',
            );
            writeCsv(fields);
            let first = true;
            for (const u of db.prepare("SELECT " + projection + " FROM units u ORDER BY code").iterate()) {
                writeSync(json, (first ? "" : ",") + JSON.stringify(u));
                first = false;
                writeCsv(fields.map((k) => u[k]));
            }
            writeSync(json, "]}\n");
        } finally {
            closeSync(json);
            closeSync(csv);
        }
        for (const ext of ["csv", "json"])
            renameSync(join(tmp, "locations." + ext), join(dir, "locations." + ext));
    } finally {
        db.close();
        rmSync(tmp, { recursive: true, force: true });
    }
}
export async function importWorkbook(root: string, file: string, version: string, expected?: string) {
    const dir = folder(root, version);
    mkdirSync(dirname(dir), { recursive: true });
    const bytes = readFileSync(file),
        digest = sha256(bytes);
    if (expected && digest !== expected.toLowerCase()) throw Error("Source SHA-256 mismatch");
    if (existsSync(dir)) {
        const cached = verifySnapshot(root, version);
        if (cached.sourceSha256 !== digest) throw Error("Version already belongs to another source");
        return cached;
    }
    const sheets = await readExcel(bytes, { worker: false });
    const has = (rows: unknown[][], label: string) =>
        rows.slice(0, 40).some((row) => row.some((c) => clean(c) === label));
    const master = sheets.filter((s) => has(s.data, "10-digit PSGC") && has(s.data, "Geographic Level"));
    const summary = sheets.find((s) => has(s.data, "NATIONAL SUMMARY"));
    const facts = sheets.find((s) => has(s.data, "Originator:"))?.data;
    if (master.length !== 1 || !summary || !facts)
        throw Error(
            "Unrecognized publication layout. Expected a masterlist, national summary and metadata.",
        );
    const fact = (label: string) => clean(facts.find((r) => clean(r[0]) === label)?.[1]);
    if (fact("Originator:") !== "Philippine Statistics Authority (PSA)")
        throw Error("Unexpected publication originator");
    const date = new Date((fact("Publication date:") ?? "") + " 00:00:00 GMT");
    if (
        !Number.isFinite(date.valueOf()) ||
        date.getUTCFullYear() + "-Q" + (Math.floor(date.getUTCMonth() / 3) + 1) !== version
    )
        throw Error("Dataset version disagrees with workbook publication date");
    const { records, warnings } = extract(master[0].data);
    verifySummary(summary.data, records);
    const staging = mkdtempSync(join(dirname(dir), ".import-"));
    try {
        const info = {
            version,
            publicationDate: date.toISOString().slice(0, 10),
            sourceUrl,
            sourceSha256: digest,
        };
        const dbfile = join(staging, "locations.sqlite");
        writeDatabase(dbfile, info, records);
        const counts: Metadata["counts"] = {};
        for (const u of records) counts[u.type] = (counts[u.type] ?? 0) + 1;
        const meta: Metadata = {
            ...info,
            importedAt: new Date().toISOString(),
            sourceFilename: basename(file),
            snapshotSha256: sha256(readFileSync(dbfile)),
            counts,
            total: records.length,
            validationStatus: "passed",
            attribution: "Philippine Statistics Authority (PSA), Philippine Standard Geographic Code",
            useConstraints: fact("Use constraints:"),
            downloads:
                digest === "8aad47f84e4f6317dc4222b9fe35d36b5d71f2b74ad8f0c7622289c131dc9a59" &&
                fact("Access constraints:") === "None" &&
                fact("Use constraints:") ===
                    "Acknowledgement of the Philippine Statistics Authority (PSA) as the source",
            warnings,
        };
        if (meta.downloads) exportFiles(staging, meta);
        atomicJson(join(staging, "metadata.json"), meta);
        renameSync(staging, dir);
        return meta;
    } finally {
        rmSync(staging, { recursive: true, force: true });
    }
}
export function activate(root: string, v: string) {
    const meta = verifySnapshot(root, v);
    if (
        meta.downloads &&
        ["json", "csv"].some((ext) => !existsSync(join(folder(root, v), "locations." + ext)))
    )
        throw Error("Missing export artifacts");
    writeFileSync(join(folder(root, v), "published"), "");
    atomicJson(join(root, "active.json"), { version: v, activatedAt: new Date().toISOString() });
    return { active: v };
}
export function compare(root: string, from: string, to: string) {
    if (from === to) throw Error("Choose two different dataset versions");
    const read = (v: string) => {
        const db = openSnapshot(root, v);
        try {
            return db
                .prepare("SELECT " + projection + " FROM units u ORDER BY code")
                .all() as unknown as PublicUnit[];
        } finally {
            db.close();
        }
    };
    const before = new Map(read(from).map((u) => [u.code, u])),
        after = new Map(read(to).map((u) => [u.code, u]));
    const added = [...after.values()].filter((u) => !before.has(u.code));
    const removed = [...before.values()].filter((u) => !after.has(u.code));
    const modified = [];
    for (const [code, u] of after) {
        const prior = before.get(code);
        if (!prior) continue;
        const differences = Object.fromEntries(
            (fields as (keyof PublicUnit)[])
                .filter((k) => u[k] !== prior[k])
                .map((k) => [k, { before: prior[k], after: u[k] }]),
        );
        if (Object.keys(differences).length) modified.push({ code, name: u.name, differences });
    }
    const codeChangeCandidates = removed.flatMap((old) =>
        old.correspondenceCode
            ? added
                  .filter(
                      (u) =>
                          u.correspondenceCode === old.correspondenceCode &&
                          u.type === old.type &&
                          u.name === old.name,
                  )
                  .map((u) => ({ from: old.code, to: u.code, correspondenceCode: u.correspondenceCode }))
            : [],
    );
    const report = {
        from: assertVersion(from),
        to: assertVersion(to),
        added,
        removed,
        modified,
        codeChangeCandidates,
    };
    const path = join(root, "metadata", from + "--" + to);
    atomicJson(path + ".json", report);
    writeFileSync(
        path + ".md",
        [
            "# " + from + " → " + to,
            "",
            added.length + " added, " + removed.length + " removed, " + modified.length + " modified.",
            ...added.map((u) => "- Added " + u.code + " " + u.name),
            ...removed.map((u) => "- Removed " + u.code + " " + u.name),
            ...modified.map(
                (u) => "- Updated " + u.code + " " + u.name + " " + JSON.stringify(u.differences),
            ),
            ...codeChangeCandidates.map(
                (u) => "- Possible code change requiring review " + u.from + " → " + u.to,
            ),
        ].join("\n") + "\n",
    );
    return { from, to, added: added.length, removed: removed.length, modified: modified.length, path };
}
export function exportVersion(root: string, v: string) {
    exportFiles(folder(root, v), verifySnapshot(root, v));
    return { exported: v };
}
export function defaultVersion(root: string) {
    return active(root).version;
}
