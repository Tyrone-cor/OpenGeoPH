import Fastify, { type FastifyRequest, type FastifyReply } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import compress from "@fastify/compress";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import scalar from "@scalar/fastify-api-reference";
import { Type as T, type TSchema } from "@sinclair/typebox";
import { eq } from "drizzle-orm";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
    active,
    published,
    metadata,
    folder,
    openSnapshot,
    orm,
    units,
    verifySnapshot,
    verifySnapshotManifest,
    sha256,
    islands,
    projection,
} from "@opengeoph/database";
import {
    code,
    version,
    selected,
    unit as unitSchema,
    single,
    collection,
    querySchema,
    metadataSchema,
    problem,
} from "@opengeoph/schemas";
import { config, type Config } from "./config.ts";
import { resources, fail, pagination, list, type Query, type Scope } from "./query.ts";
const prefix = "/api/v1";
const costlyQueries = new Set([
    "/search",
    "/locations/:code/parents",
    "/locations/:code/ancestors",
    "/locations/:code/descendants",
    "/locations/:code/hierarchy",
    "/datasets/:version/changes",
]);
const empty = T.Object({}, { additionalProperties: false });
const map = T.Record(T.String(), T.Integer());
const islandSchema = T.Object({ code: T.String(), name: T.String(), sourceUrl: T.String() });
const islandList = Object.keys(islands).map((code) => ({
    code,
    name: code[0].toUpperCase() + code.slice(1),
    sourceUrl: "https://psa.gov.ph/classification/psgc/" + code,
}));
export async function buildApp(settings: Config = config()) {
    const app = Fastify({
        logger: settings.level === "silent" ? false : { level: settings.level },
        trustProxy: settings.proxy,
        bodyLimit: 8192,
        requestTimeout: 15000,
        ajv: { customOptions: { removeAdditional: false, coerceTypes: true } },
        routerOptions: { ignoreTrailingSlash: true },
    });
    const enabled = published(settings.root);
    if (!existsSync(join(settings.root, "active.json")))
        throw Error("No active PSGC snapshot. Run data:import and data:activate before starting the API.");
    const current = active(settings.root);
    if (!enabled.includes(current.version))
        throw Error("Activate a validated snapshot before starting OpenGeoPH");
    const manifests = settings.manifests;
    if (manifests)
        for (const v of enabled) verifySnapshotManifest(settings.root, v, join(manifests, v + ".json"));
    const snapshots = new Map<string, ReturnType<typeof openSnapshot>>();
    const get = (v = current.version) => {
        if (!enabled.includes(v)) fail(404, "DATASET_NOT_FOUND", "The requested dataset is unavailable.");
        if (!snapshots.has(v)) {
            verifySnapshot(settings.root, v);
            snapshots.set(v, openSnapshot(settings.root, v));
        }
        return snapshots.get(v)!;
    };
    const example = get()
        .prepare(
            "SELECT " + projection + " FROM units u WHERE u.type='municipality' ORDER BY u.code LIMIT 1",
        )
        .get();
    const unit = { ...unitSchema, examples: example ? [example] : [] };
    const metas = new Map(enabled.map((v) => [v, metadata(settings.root, v)]));
    app.addHook("onClose", async () => {
        for (const db of snapshots.values()) db.close();
    });
    const qs = (r: FastifyRequest) => r.query as Query;
    const params = (r: FastifyRequest) => r.params as Record<string, string>;
    const chosen = (r: FastifyRequest) => params(r)?.version ?? qs(r)?.datasetVersion ?? current.version;
    const resource = (data: unknown, v: string) => ({ data, meta: { datasetVersion: v } });
    app.addHook("onSend", async (r, reply, payload) => {
        const path = r.url.split("?")[0].replace(/\/+$/, "");
        if (reply.statusCode !== 200 || !path.startsWith(prefix) || /\/(health|ready)$/.test(path)) {
            reply.header("cache-control", "no-store");
            return payload;
        }
        const v = chosen(r),
            meta = metas.get(v);
        if (!meta) return payload;
        const fixed = Boolean(qs(r)?.datasetVersion || params(r)?.version);
        const volatile = path.includes("/datasets") || (path.includes("/downloads") && !params(r)?.version);
        const immutable = fixed && !volatile && !path.endsWith("/search");
        const ttl = immutable
            ? "public, max-age=31536000, immutable"
            : path.endsWith("/search")
              ? "public, max-age=30"
              : "public, max-age=60";
        const modified = new Date(fixed && !volatile ? meta.importedAt : current.activatedAt);
        const tag =
            'W/"' +
            sha256(meta.snapshotSha256 + r.url + (typeof payload === "string" ? payload : "file")).slice(
                0,
                32,
            ) +
            '"';
        reply
            .header("cache-control", ttl)
            .header("etag", tag)
            .header("last-modified", modified.toUTCString());
        const match = r.headers["if-none-match"];
        const time = r.headers["if-modified-since"];
        if (
            match
                ? match === "*" ||
                  match.split(",").some((s) => s.trim().replace(/^W\//, "") === tag.slice(2))
                : immutable && time && Math.floor(modified.getTime() / 1000) <= Date.parse(time) / 1000
        ) {
            if (payload instanceof Readable) payload.destroy();
            reply.code(304);
            return null;
        }
        return payload;
    });
    await app.register(cors, {
        origin: settings.origin,
        credentials: false,
        exposedHeaders: ["etag", "last-modified", "retry-after", "x-request-id", "x-ratelimit-remaining"],
    });
    await app.register(helmet, {
        contentSecurityPolicy: {
            directives: {
                "script-src": ["'self'", "'unsafe-inline'"],
                "style-src": ["'self'", "'unsafe-inline'"],
                "img-src": ["'self'", "data:", "blob:"],
                "font-src": ["'self'", "data:"],
            },
        },
    });
    await app.register(compress);
    await app.register(rateLimit, { max: settings.rate, timeWindow: settings.window });
    const limitQueries = app.createRateLimit({ max: settings.queryRate });
    const limitDownloads = app.createRateLimit({ max: settings.downloadRate });
    app.addHook("preHandler", async (r, reply) => {
        const path = r.routeOptions.url;
        if (!path?.startsWith(prefix + "/")) return;
        const resourcePath = path.slice(prefix.length);
        const isDownload = resourcePath.startsWith("/downloads/:version/");
        if (!isDownload && !costlyQueries.has(resourcePath)) return;
        const limit = isDownload ? limitDownloads : limitQueries;
        const result = await limit(r);
        if (!result.isAllowed && result.isExceeded) {
            reply
                .header("x-ratelimit-limit", result.max)
                .header("x-ratelimit-remaining", 0)
                .header("x-ratelimit-reset", result.ttlInSeconds)
                .header("retry-after", result.ttlInSeconds);
            fail(429, "RATE_LIMITED", "The rate limit for this resource was exceeded.");
        }
    });
    await app.register(swagger, {
        openapi: {
            openapi: "3.1.0",
            info: {
                title: "OpenGeoPH",
                version: "1.0.0",
                description:
                    "Philippine administrative geography from versioned PSA PSGC snapshots. Pagination links preserve filters.",
            },
        },
    });
    app.addHook("onRequest", async (r, reply) => {
        reply.header("x-request-id", r.id);
    });
    const titles: Record<number, string> = {
        400: "Invalid request",
        404: "Resource not found",
        405: "Method not allowed",
        413: "Body too large",
        415: "Unsupported media type",
        429: "Too many requests",
        500: "Internal server error",
        503: "Service unavailable",
    };
    function problemReply(
        r: FastifyRequest,
        reply: FastifyReply,
        status: number,
        errorCode: string,
        detail: string,
    ) {
        return reply
            .code(status)
            .type("application/problem+json")
            .header("cache-control", "no-store")
            .send({
                type: "about:blank",
                title: titles[status] ?? "Request error",
                status,
                code: errorCode,
                detail,
                instance: r.url.split("?")[0],
            });
    }
    app.setErrorHandler(
        (e: Error & { statusCode?: number; publicCode?: string; validation?: unknown }, r, reply) => {
            const status = e.statusCode ?? 500;
            if (status >= 500) r.log.error({ err: e }, "request failed");
            return problemReply(
                r,
                reply,
                status,
                e.publicCode ??
                    (status === 429
                        ? "RATE_LIMITED"
                        : status === 400
                          ? "INVALID_PARAMETERS"
                          : "REQUEST_ERROR"),
                e.publicCode || e.validation ? e.message : (titles[status] ?? "Request failed"),
            );
        },
    );
    app.setNotFoundHandler((r, reply) => {
        if (
            !["GET", "HEAD", "OPTIONS"].includes(r.method) &&
            app.findRoute({ method: "GET", url: r.url.split("?")[0] })
        ) {
            reply.header("allow", "GET, HEAD, OPTIONS");
            return problemReply(r, reply, 405, "METHOD_NOT_ALLOWED", "Use GET or HEAD for this resource.");
        }
        return problemReply(r, reply, 404, "NOT_FOUND", "The requested route does not exist.");
    });
    const route = (
        path: string,
        tag: string,
        summary: string,
        response: TSchema,
        query: TSchema,
        handler: (r: FastifyRequest, reply: FastifyReply) => unknown,
        paramSchema?: TSchema,
    ) =>
        app.get(
            prefix + path,
            {
                schema: {
                    tags: [tag],
                    summary,
                    querystring: query,
                    ...(paramSchema ? { params: paramSchema } : {}),
                    response: {
                        200: response,
                        default: {
                            description: "Request error",
                            content: { "application/problem+json": { schema: problem } },
                        },
                    },
                },
            },
            handler,
        );
    const byCode = T.Object({ code }),
        byVersion = T.Object({ version });
    const query = querySchema(settings.max);
    const collectionFor = (r: FastifyRequest, scope: Scope) => {
        const v = chosen(r),
            q = qs(r),
            { total, data } = list(get(v), q, scope, settings.defaultSize, metas.get(v)!);
        return { data, ...pagination(r.url, q, total, settings.defaultSize, v) };
    };
    const lookup = async (r: FastifyRequest, types: readonly string[]) => {
        const [u] = await orm(get(chosen(r)))
            .select()
            .from(units)
            .where(eq(units.code, params(r).code))
            .limit(1);
        if (!u || (types.length && !types.includes(u.type)))
            fail(404, "LOCATION_NOT_FOUND", "No matching geographic unit exists in this dataset.");
        return u;
    };
    route(
        "",
        "General",
        "API information",
        single(T.Object({ name: T.String(), apiVersion: T.String(), reference: T.String() })),
        empty,
        () => resource({ name: "OpenGeoPH", apiVersion: "v1", reference: "/reference/" }, current.version),
    );
    for (const key of ["health", "ready"]) {
        route(
            "/" + key,
            "General",
            key === "health" ? "Liveness" : "Database readiness",
            T.Object({ status: T.String() }),
            empty,
            () => {
                if (key === "ready") {
                    try {
                        if (
                            !existsSync(join(folder(settings.root, current.version), "locations.sqlite")) ||
                            !get().prepare("SELECT version FROM dataset").get()
                        )
                            throw Error();
                    } catch {
                        fail(503, "NOT_READY", "The geographic dataset is unavailable.");
                    }
                }
                return { status: key === "health" ? "ok" : "ready" };
            },
        );
    }
    for (const key of ["metadata", "statistics"])
        route(
            "/" + key,
            "General",
            "Dataset " + key,
            single(key === "metadata" ? metadataSchema : map),
            selected,
            (r) => {
                const v = chosen(r);
                get(v);
                return resource(key === "metadata" ? metas.get(v) : metas.get(v)!.counts, v);
            },
        );
    for (const [name, types] of Object.entries(resources)) {
        const tag = name === "locations" ? "Geographic Lookup" : name[0].toUpperCase() + name.slice(1);
        route("/" + name, tag, "List " + name, collection(unit), query, (r) => collectionFor(r, { types }));
        route(
            "/" + name + "/:code",
            tag,
            "Get a " + name + " record",
            single(unit),
            selected,
            async (r) => resource(await lookup(r, types), chosen(r)),
            byCode,
        );
    }
    for (const [parent, childList] of Object.entries({
        regions: ["provinces", "cities", "municipalities", "cities-municipalities", "barangays"],
        provinces: ["cities", "municipalities", "cities-municipalities", "barangays"],
        cities: ["barangays"],
        municipalities: ["barangays"],
        "cities-municipalities": ["barangays"],
        submunicipalities: ["barangays"],
        "special-areas": ["municipalities"],
    })) {
        for (const child of childList)
            route(
                "/" + parent + "/:code/" + child,
                "Geographic Lookup",
                "List " + child + " in " + parent,
                collection(unit),
                query,
                async (r) => {
                    const u = await lookup(r, resources[parent as keyof typeof resources]);
                    const field =
                        (
                            {
                                region: "regionCode",
                                province: "provinceCode",
                                city: "cityCode",
                                municipality: "municipalityCode",
                            } as const
                        )[u.type as "region"] ?? "parentCode";
                    return collectionFor(r, {
                        types: resources[child as keyof typeof resources],
                        field,
                        code: u.code,
                    });
                },
                byCode,
            );
    }
    for (const rel of ["parents", "children", "ancestors", "descendants", "hierarchy"] as const)
        route(
            "/locations/:code/" + rel,
            "Geographic Lookup",
            "Geographic " + rel,
            collection(unit),
            query,
            async (r) => {
                await lookup(r, []);
                return collectionFor(r, {
                    code: params(r).code,
                    ...(rel === "children" ? { field: "parentCode" } : { lineage: rel }),
                });
            },
            byCode,
        );
    route(
        "/search",
        "Search",
        "Search names, aliases and codes",
        collection(unit),
        querySchema(settings.max, true),
        (r) => collectionFor(r, {}),
    );
    const islandParam = T.Object({ code: T.String({ enum: Object.keys(islands) }) });
    route(
        "/island-groups",
        "Island groups",
        "Supplementary island groups",
        single(T.Array(islandSchema)),
        selected,
        (r) => {
            get(chosen(r));
            return resource(islandList, chosen(r));
        },
    );
    route(
        "/island-groups/:code",
        "Island groups",
        "Get island group",
        single(islandSchema),
        selected,
        (r) => {
            get(chosen(r));
            return resource(
                islandList.find((i) => i.code === params(r).code),
                chosen(r),
            );
        },
        islandParam,
    );
    route(
        "/island-groups/:code/regions",
        "Island groups",
        "Regions in island group",
        collection(unit),
        query,
        (r) => collectionFor(r, { regions: islands[params(r).code].map((s) => s.padEnd(10, "0")) }),
        islandParam,
    );
    route(
        "/datasets",
        "Datasets",
        "Published versions, newest first",
        single(T.Array(metadataSchema)),
        empty,
        () => resource([...metas.values()], current.version),
    );
    route(
        "/datasets/latest",
        "Datasets",
        "Most recent published quarter",
        single(metadataSchema),
        empty,
        () => resource(metas.get(enabled[0]), enabled[0]),
    );
    for (const key of ["", "/statistics", "/changes"])
        route(
            "/datasets/:version" + key,
            "Datasets",
            "Dataset " + (key.slice(1) || "metadata"),
            single(
                key === "/statistics"
                    ? map
                    : key === "/changes"
                      ? T.Array(
                            T.Object({
                                from: version,
                                to: version,
                                added: T.Array(unit),
                                removed: T.Array(unit),
                                modified: T.Array(
                                    T.Object({
                                        code,
                                        name: T.String(),
                                        differences: T.Record(
                                            T.String(),
                                            T.Object({ before: T.Unknown(), after: T.Unknown() }),
                                        ),
                                    }),
                                ),
                                codeChangeCandidates: T.Array(
                                    T.Object({ from: code, to: code, correspondenceCode: T.String() }),
                                ),
                            }),
                        )
                      : metadataSchema,
            ),
            empty,
            (r) => {
                const v = chosen(r);
                get(v);
                const m = metas.get(v)!;
                const reports = () =>
                    enabled
                        .filter((f) => f < v)
                        .map((f) => join(settings.root, "metadata", f + "--" + v + ".json"))
                        .filter((f) => existsSync(f))
                        .map((f) => JSON.parse(readFileSync(f, "utf8")));
                return resource(key === "/statistics" ? m.counts : key === "/changes" ? reports() : m, v);
            },
            byVersion,
        );
    route(
        "/downloads",
        "Downloads",
        "Available attributed dataset exports",
        single(T.Array(T.Object({ version, formats: T.Array(T.String()), attribution: T.String() }))),
        empty,
        () =>
            resource(
                [...metas.values()]
                    .filter((m) => m.downloads)
                    .map((m) => ({
                        version: m.version,
                        formats: ["json", "csv", "sqlite"],
                        attribution: m.attribution,
                    })),
                current.version,
            ),
    );
    for (const [ext, mime] of Object.entries({
        json: "application/json",
        csv: "text/csv",
        sqlite: "application/vnd.sqlite3",
    })) {
        app.get(
            prefix + "/downloads/:version/" + ext,
            {
                schema: {
                    tags: ["Downloads"],
                    summary: "Download " + ext.toUpperCase(),
                    params: byVersion,
                    querystring: empty,
                    response: {
                        200: {
                            description: "Attributed PSGC dataset file",
                            content: { [mime]: { schema: { type: "string", format: "binary" } } },
                        },
                    },
                },
            },
            (r, reply) => {
                const v = chosen(r);
                get(v);
                if (!metas.get(v)!.downloads)
                    fail(404, "DOWNLOAD_UNAVAILABLE", "Redistribution is unavailable for this dataset.");
                return reply
                    .type(mime)
                    .header("content-disposition", 'attachment; filename="OpenGeoPH-' + v + "." + ext + '"')
                    .header("link", '<https://psa.gov.ph/classification/psgc>; rel="describedby"')
                    .send(createReadStream(join(folder(settings.root, v), "locations." + ext)));
            },
        );
    }
    app.get("/openapi.json", { schema: { hide: true } }, () => app.swagger());
    await app.register(scalar, {
        routePrefix: "/reference",
        configuration: { title: "OpenGeoPH API Reference", url: "/openapi.json", withDefaultFonts: false },
    });
    await app.ready();
    return app;
}
