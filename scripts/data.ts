import { parseArgs } from "node:util";
import { resolve, join } from "node:path";
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { verifySnapshot } from "@opengeoph/database";
import { activate, compare, defaultVersion, exportVersion, importWorkbook, migrate } from "./snapshot.ts";
const [command, ...args] = process.argv.slice(2);
const { values } = parseArgs({
    args: args.filter((x) => x !== "--"),
    options: {
        file: { type: "string" },
        version: { type: "string" },
        from: { type: "string" },
        to: { type: "string" },
        sha256: { type: "string" },
        "data-dir": { type: "string" },
    },
});
const root = resolve(values["data-dir"] ?? process.env.DATA_DIR ?? "data");
const need = (v: string | undefined, name: string) => {
    if (!v) throw Error("Missing --" + name);
    return v;
};
async function run() {
    switch (command) {
        case "import":
            return importWorkbook(
                root,
                need(values.file, "file"),
                need(values.version, "version"),
                values.sha256,
            );
        case "validate":
            return verifySnapshot(root, values.version ?? defaultVersion(root));
        case "activate":
            return activate(root, need(values.version, "version"));
        case "export":
            return exportVersion(root, values.version ?? defaultVersion(root));
        case "compare":
            return compare(root, need(values.from, "from"), need(values.to, "to"));
        case "migrate": {
            mkdirSync(join(root, "processed"), { recursive: true });
            const db = new DatabaseSync(join(root, "processed", "development.sqlite"));
            try {
                migrate(db);
            } finally {
                db.close();
            }
            return { migrated: "development.sqlite" };
        }
        default:
            throw Error("Unknown dataset command");
    }
}
try {
    console.log(JSON.stringify(await run(), null, 4));
} catch (e) {
    console.error(e instanceof Error ? e.message : "Dataset command failed");
    process.exitCode = 1;
}
