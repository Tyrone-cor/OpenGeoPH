import { apiBase, apiOrigin, copy, snippet, type Language } from "./client";
const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
type Parameter = {
    name: string;
    in: string;
    required?: boolean;
    schema?: { type?: string; enum?: string[]; minimum?: number; maximum?: number };
};
type Operation = { parameters?: Parameter[] };
const operations = new Map<string, Operation>();
const endpoint = get<HTMLSelectElement>("endpoint"),
    form = get<HTMLFormElement>("request-form"),
    params = get("parameters"),
    status = get("status"),
    body = get("body"),
    headers = get("headers"),
    run = get<HTMLButtonElement>("run");
let language: Language = "cURL";
function url() {
    let path = endpoint.value;
    const query = new URLSearchParams();
    for (const input of params.querySelectorAll<HTMLInputElement>("input")) {
        if (input.dataset.in === "path")
            path = path.replace("{" + input.name + "}", encodeURIComponent(input.value));
        else if (input.value) query.set(input.name, input.value);
    }
    const target = new URL(path, apiOrigin());
    if (
        target.origin !== apiOrigin() ||
        (!target.pathname.startsWith(new URL(apiBase, location.origin).pathname + "/") &&
            target.pathname !== new URL(apiBase, location.origin).pathname)
    )
        throw Error("Invalid API path");
    target.search = query.toString();
    return target;
}
function renderUrl() {
    if (!endpoint.value) return;
    get("url").textContent = url().href;
    get("snippet").textContent = snippet(url().href, language);
}
function controls() {
    params.replaceChildren();
    for (const p of operations.get(endpoint.value)?.parameters ?? []) {
        const label = document.createElement("label"),
            input = document.createElement("input");
        label.textContent = p.name + (p.required ? " *" : "");
        label.htmlFor = input.id = "param-" + p.name;
        input.name = p.name;
        input.required = Boolean(p.required);
        input.dataset.in = p.in;
        if (p.schema?.type === "integer") {
            input.type = "number";
            if (p.schema.minimum != null) input.min = String(p.schema.minimum);
            if (p.schema.maximum != null) input.max = String(p.schema.maximum);
        }
        if (p.name === "q") input.value = "Surallah";
        if (p.name === "code")
            input.placeholder = endpoint.value.includes("island-groups") ? "luzon" : "10-digit PSGC";
        if (p.name === "version") input.placeholder = "YYYY-Q1";
        params.append(label, input);
    }
    renderUrl();
}
endpoint.onchange = controls;
form.oninput = renderUrl;
document.querySelectorAll<HTMLButtonElement>("[data-language]").forEach(
    (b) =>
        (b.onclick = () => {
            language = b.dataset.language as Language;
            document
                .querySelectorAll<HTMLButtonElement>("[data-language]")
                .forEach((t) => t.setAttribute("aria-pressed", String(t === b)));
            renderUrl();
        }),
);
for (const [id, source] of [
    ["copy-url", "url"],
    ["copy-code", "snippet"],
    ["copy-result", "body"],
]) {
    const b = get<HTMLButtonElement>(id);
    b.onclick = () => copy(get(source).textContent ?? "", b);
}
form.onsubmit = async (e) => {
    e.preventDefault();
    run.disabled = true;
    status.textContent = "Sending request…";
    body.textContent = "";
    headers.textContent = "";
    const start = performance.now();
    try {
        const res = await fetch(url(), { signal: AbortSignal.timeout(15000), redirect: "error" });
        const text = await res.text();
        body.textContent = text ? JSON.stringify(JSON.parse(text), null, 4) : "Empty response";
        headers.textContent = Array.from(res.headers)
            .map(([k, v]) => k + ": " + v)
            .join("\n");
        status.textContent =
            "HTTP " +
            res.status +
            " · " +
            (performance.now() - start).toFixed(0) +
            " ms" +
            (res.status === 429
                ? " · Retry after " + (res.headers.get("retry-after") ?? "the rate-limit window")
                : "");
    } catch (e) {
        status.textContent = e instanceof Error ? e.message : "Request failed";
    } finally {
        run.disabled = false;
    }
};
try {
    const res = await fetch(new URL("/openapi.json", apiOrigin()));
    if (!res.ok) throw Error("HTTP " + res.status);
    const spec = await res.json();
    endpoint.replaceChildren();
    for (const [path, op] of Object.entries(spec.paths as Record<string, { get?: Operation }>)) {
        if (!op.get || path.includes("/downloads/{version}/")) continue;
        operations.set(path, op.get);
        endpoint.add(new Option("GET " + path, path));
    }
    endpoint.value = "/api/v1/search";
    controls();
    run.disabled = false;
} catch {
    status.textContent = "Unable to load the API specification. Check the API connection and reload.";
}
