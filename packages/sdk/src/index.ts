export type LocationType =
    | "region"
    | "province"
    | "city"
    | "municipality"
    | "barangay"
    | "submunicipality"
    | "special-area"
    | "statistical-group";
export interface Location {
    code: string;
    name: string;
    type: LocationType;
    regionCode: string;
    parentCode: string | null;
    provinceCode: string | null;
    cityCode: string | null;
    municipalityCode: string | null;
    groupingCode: string | null;
    correspondenceCode: string | null;
    oldNames: string | null;
    classification: string | null;
    incomeClassification: string | null;
    urbanRural: string | null;
    population: number | null;
    populationYear: number | null;
    status: string | null;
    note: string | null;
}
export interface Resource<T> {
    data: T;
    meta: { datasetVersion: string };
}
export interface Collection<T> extends Resource<T[]> {
    meta: Resource<T[]>["meta"] & { page: number; limit: number; total: number; totalPages: number };
    links: { first: string; last: string; prev: string | null; next: string | null };
}
export interface ListOptions {
    page?: number;
    limit?: number;
    type?: LocationType;
    classification?: "HUC" | "ICC" | "CC";
    regionCode?: string;
    provinceCode?: string;
    cityCode?: string;
    municipalityCode?: string;
    parentCode?: string;
    sort?: "code" | "name";
    order?: "asc" | "desc";
    datasetVersion?: string;
    signal?: AbortSignal;
}
export interface Dataset {
    version: string;
    sourceUrl: string;
    publicationDate: string;
    importedAt: string;
    sourceFilename: string;
    sourceSha256: string;
    snapshotSha256: string;
    counts: Partial<Record<LocationType, number>>;
    total: number;
    validationStatus: "passed";
    attribution: string;
    useConstraints: string | null;
    downloads: boolean;
    warnings: string[];
}
export interface ApiProblem {
    type: string;
    title: string;
    detail: string;
    code: string;
    status: number;
    instance: string;
}
export class OpenGeoPHError extends Error {
    readonly status: number;
    readonly problem: ApiProblem;
    readonly retryAfter: string | null;
    constructor(status: number, problem: ApiProblem, retryAfter: string | null) {
        super(problem.detail);
        this.name = "OpenGeoPHError";
        this.status = status;
        this.problem = problem;
        this.retryAfter = retryAfter;
    }
}
export interface ClientOptions {
    baseUrl: string;
    datasetVersion?: string;
    timeoutMs?: number;
    fetch?: typeof fetch;
}
export class OpenGeoPH {
    private readonly options: ClientOptions;
    constructor(options: ClientOptions) {
        const base = new URL(options.baseUrl);
        if (!["http:", "https:"].includes(base.protocol) || base.search || base.hash)
            throw Error("Expected an HTTP API base URL");
        if (
            options.timeoutMs !== undefined &&
            (!Number.isSafeInteger(options.timeoutMs) || options.timeoutMs < 1)
        )
            throw Error("timeoutMs must be a positive integer");
        this.options = { ...options, baseUrl: base.href.replace(/\/$/, "") };
    }
    private async request<T>(
        path: string,
        options: ListOptions & { q?: string } = {},
        pinned = true,
    ): Promise<T> {
        const url = new URL(this.options.baseUrl + "/" + path);
        const { signal, ...params } = options;
        for (const [k, v] of Object.entries({
            ...(pinned ? { datasetVersion: this.options.datasetVersion } : {}),
            ...params,
        }))
            if (v !== undefined) url.searchParams.set(k, String(v));
        const timeout = AbortSignal.timeout(this.options.timeoutMs ?? 10000);
        const res = await (this.options.fetch ?? fetch)(url, {
            headers: { accept: "application/json" },
            signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
        });
        if (!res.ok) {
            const body = await res.json().catch(() => null);
            throw new OpenGeoPHError(
                res.status,
                body?.detail
                    ? body
                    : {
                          type: "about:blank",
                          title: res.statusText,
                          status: res.status,
                          code: "HTTP_ERROR",
                          detail: "Request failed with HTTP " + res.status,
                          instance: url.pathname,
                      },
                res.headers.get("retry-after"),
            );
        }
        return res.json() as Promise<T>;
    }
    private group(path: string) {
        return {
            list: (options: ListOptions = {}) => this.request<Collection<Location>>(path, options),
            get: (code: string, options: Pick<ListOptions, "signal" | "datasetVersion"> = {}) =>
                this.request<Resource<Location>>(path + "/" + encodeURIComponent(code), options),
        };
    }
    readonly regions = this.group("regions");
    readonly provinces = this.group("provinces");
    readonly cities = this.group("cities");
    readonly municipalities = this.group("municipalities");
    readonly barangays = this.group("barangays");
    readonly submunicipalities = this.group("submunicipalities");
    readonly specialAreas = this.group("special-areas");
    readonly citiesMunicipalities = this.group("cities-municipalities");
    readonly locations = this.group("locations");
    search({ query, ...options }: ListOptions & { query: string }) {
        return this.request<Collection<Location>>("search", { ...options, q: query });
    }
    relatives(
        code: string,
        relation: "parents" | "children" | "ancestors" | "descendants" | "hierarchy",
        options: ListOptions = {},
    ) {
        return this.request<Collection<Location>>(
            "locations/" + encodeURIComponent(code) + "/" + relation,
            options,
        );
    }
    datasets(signal?: AbortSignal) {
        return this.request<Resource<Dataset[]>>("datasets", { signal }, false);
    }
    metadata(options: Pick<ListOptions, "datasetVersion" | "signal"> = {}) {
        return this.request<Resource<Dataset>>("metadata", options);
    }
}
