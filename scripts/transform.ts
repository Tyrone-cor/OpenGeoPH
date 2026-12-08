import { normalize, type Unit, type Kind } from "@opengeoph/database";
type Cell = unknown;
export function clean(v: Cell) {
    const s = String(v ?? "")
        .replace(/\s+/g, " ")
        .trim();
    return s || null;
}
const levels: Record<string, Kind> = {
    Reg: "region",
    Prov: "province",
    City: "city",
    Mun: "municipality",
    Bgy: "barangay",
    SubMun: "submunicipality",
};
export function extract(rows: Cell[][]) {
    const start = rows.findIndex(
        (r) =>
            r.some((c) => clean(c) === "10-digit PSGC") && r.some((c) => clean(c) === "Geographic Level"),
    );
    if (start < 0) throw Error("Missing PSGC header");
    const headers = rows[start].map((c) => clean(c) || "");
    const column = (pattern: RegExp) => headers.findIndex((v) => pattern.test(v));
    const keys = {
        code: column(/^10-digit PSGC$/i),
        name: column(/^Name$/i),
        level: column(/^Geographic Level$/i),
        correspondenceCode: column(/^Correspondence Code$/i),
        oldNames: column(/^Old names/i),
        classification: column(/^City Class/i),
        incomeClassification: column(/^Income Classification/i),
        urbanRural: column(/^Urban\s*\/\s*Rural/i),
        population: column(/^\d{4} Population$/i),
        status: column(/^Status$/i),
    };
    if (keys.name < 0) throw Error("Missing name column");
    const populationYear = Number(headers[keys.population]?.slice(0, 4)) || null;
    const records = new Map<string, Unit>();
    const warnings: string[] = [];
    const footnotes = new Map<string, string>();
    for (const row of rows.slice(start + 1)) {
        const marker = clean(row[keys.code - 1]);
        if (marker && /^[a-z]\/$/.test(marker)) {
            const text = clean(row[keys.code]);
            if (text) footnotes.set(marker, text);
        }
    }
    for (const [n, row] of rows.slice(start + 1).entries()) {
        const val = (k: keyof typeof keys) => clean(row[keys[k]]);
        const rawCode = row[keys.code];
        const code =
            typeof rawCode === "number" && Number.isSafeInteger(rawCode) && rawCode >= 0
                ? String(rawCode).padStart(10, "0")
                : val("code");
        let name = val("name");
        const level = val("level");
        if (!code && !name && !level) continue;
        if (footnotes.has(clean(row[keys.code - 1]) ?? "") && !name && !level) continue;
        if (!code || !/^\d{10}$/.test(code) || !name)
            throw Error("Invalid code or name at row " + (n + start + 2));
        if (records.has(code)) throw Error("Duplicate code " + code);
        const type = level
            ? levels[level]
            : name === "Special Geographic Area"
              ? "special-area"
              : name === "City of Isabela (Not a Province)"
                ? "statistical-group"
                : undefined;
        if (!type) throw Error("Unknown geographic classification for " + code);
        const marker = [...footnotes.keys()].find((m) => name!.endsWith(m));
        let note =
            keys.population >= 0 && !headers[keys.population + 1] ? clean(row[keys.population + 1]) : null;
        if (marker) {
            name = name.slice(0, -marker.length).trim();
            note = [note, footnotes.get(marker)].filter(Boolean).join(" ");
        }
        const raw = val("population");
        const population = raw === null || raw === "#N/A" ? null : Number(raw);
        if (population !== null && (!Number.isSafeInteger(population) || population < 0))
            throw Error("Invalid population at " + code);
        if (population === null && keys.population >= 0)
            warnings.push("Population unavailable for " + code);
        const classification = val("classification");
        if (type === "city" && !["CC", "ICC", "HUC"].includes(classification ?? ""))
            throw Error("Unknown city class for " + code);
        const oldNames = val("oldNames");
        const urbanRural = val("urbanRural");
        if (urbanRural && !["U", "R"].includes(urbanRural))
            throw Error("Unknown urban/rural classification for " + code);
        const rawCorrespondence = row[keys.correspondenceCode];
        const correspondenceCode =
            typeof rawCorrespondence === "number"
                ? String(rawCorrespondence).padStart(9, "0")
                : val("correspondenceCode");
        if (correspondenceCode && !/^\d{9}$/.test(correspondenceCode))
            throw Error("Invalid correspondence code for " + code);
        records.set(code, {
            code,
            name,
            type,
            parentCode: null,
            regionCode: "",
            provinceCode: null,
            cityCode: null,
            municipalityCode: null,
            groupingCode: null,
            correspondenceCode,
            oldNames,
            classification,
            incomeClassification: val("incomeClassification"),
            urbanRural,
            population,
            populationYear,
            status: val("status"),
            note,
            normalizedName: normalize(name),
            normalizedAliases: normalize(oldNames ?? ""),
        });
    }
    resolveRelationships(records);
    return { records: [...records.values()], warnings };
}
export function resolveRelationships(records: Map<string, Unit>) {
    const visited = new Set<string>(),
        path = new Set<string>();
    function visit(u: Unit) {
        if (visited.has(u.code)) return;
        if (path.has(u.code)) throw Error("Circular relationship at " + u.code);
        path.add(u.code);
        const at = (length: number) => records.get(u.code.slice(0, length).padEnd(10, "0"));
        const region = at(2),
            division = at(5);
        if (region?.type !== "region") throw Error("Missing region for " + u.code);
        let parent: Unit | undefined;
        switch (u.type) {
            case "region":
                break;
            case "province":
            case "special-area":
            case "statistical-group":
                parent = region;
                break;
            case "city":
            case "municipality":
                if (u.classification === "ICC" || u.classification === "HUC") {
                    parent = region;
                    if (division?.type === "province") u.groupingCode = division.code;
                } else if (division?.type === "statistical-group") {
                    parent = region;
                    u.groupingCode = division.code;
                } else if (division?.type === "province" || division?.type === "special-area")
                    parent = division;
                else if (region.code === "1300000000" && u.type === "municipality") parent = region;
                break;
            case "submunicipality":
                if (division?.type === "city") parent = division;
                break;
            case "barangay": {
                const local = at(7);
                if (local && ["city", "municipality", "submunicipality"].includes(local.type))
                    parent = local;
                break;
            }
        }
        if (u.type !== "region" && !parent) throw Error("Unresolved parent for " + u.code);
        if (parent) visit(parent);
        u.parentCode = parent?.code ?? null;
        u.regionCode = region.code;
        u.provinceCode = u.type === "province" ? u.code : (parent?.provinceCode ?? null);
        u.cityCode = u.type === "city" ? u.code : (parent?.cityCode ?? null);
        u.municipalityCode = u.type === "municipality" ? u.code : (parent?.municipalityCode ?? null);
        u.groupingCode ??= parent?.groupingCode ?? null;
        visited.add(u.code);
        path.delete(u.code);
    }
    for (const u of records.values()) visit(u);
}
export function verifySummary(rows: Cell[][], records: Unit[]) {
    const header = rows.findIndex(
        (r) => r.some((c) => clean(c) === "REGION") && r.some((c) => clean(c) === "BGY."),
    );
    if (header < 0) throw Error("Missing national summary");
    const idx = (s: string) => rows[header].findIndex((c) => clean(c) === s);
    const totals = new Map<string, Map<string, number>>();
    for (const r of records) {
        for (const key of ["PHILIPPINES", r.regionCode]) {
            const group = totals.get(key) ?? new Map<string, number>();
            group.set(r.type, (group.get(r.type) ?? 0) + 1);
            totals.set(key, group);
        }
    }
    const seen = new Set<string>();
    for (const row of rows.slice(header + 1)) {
        const key = clean(row[idx("REGION")]) === "PHILIPPINES" ? "PHILIPPINES" : clean(row[idx("CODE")]);
        if (!key || !/^\d{10}$|^PHILIPPINES$/.test(key)) continue;
        const group = totals.get(key);
        if (!group || seen.has(key)) throw Error("Unexpected summary code " + key);
        seen.add(key);
        for (const [col, type] of [
            ["PROV.", "province"],
            ["CITIES", "city"],
            ["MUN.", "municipality"],
            ["BGY.", "barangay"],
        ]) {
            const value = row[idx(col)];
            if (value == null || Number(value) !== (group.get(type) ?? 0))
                throw Error("Summary mismatch for " + key + " " + type);
        }
    }
    if (!seen.has("PHILIPPINES") || totals.size !== seen.size) throw Error("Incomplete regional summary");
}
