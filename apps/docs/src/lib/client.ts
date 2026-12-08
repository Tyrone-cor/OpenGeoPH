export const apiBase = (import.meta.env.PUBLIC_API_BASE_URL ?? "/api/v1").replace(/\/$/, "");
export const apiOrigin = () => new URL(apiBase, window.location.origin).origin;
export function apiUrl(path: string, params: URLSearchParams = new URLSearchParams()) {
    const url = new URL(apiBase + "/" + path.replace(/^\//, ""), window.location.origin);
    if (url.origin !== apiOrigin()) throw Error("Invalid API origin");
    url.search = params.toString();
    return url;
}
export const languages = ["cURL", "JavaScript", "TypeScript", "Python", "PHP"] as const;
export type Language = (typeof languages)[number];
export function snippet(url: string, lang: Language) {
    const s = JSON.stringify(url);
    switch (lang) {
        case "cURL":
            return "curl --fail-with-body '" + url.replaceAll("'", "'%27'") + "'";
        case "JavaScript":
            return (
                "const response = await fetch(" +
                s +
                ");\nconst { data } = await response.json();\nconsole.log(data);"
            );
        case "TypeScript":
            return (
                "const response = await fetch(" +
                s +
                ");\nconst result: { data: unknown } = await response.json();\nconsole.log(result.data);"
            );
        case "Python":
            return (
                "import json\nfrom urllib.request import urlopen\n\nwith urlopen(" +
                s +
                ") as response:\n    print(json.load(response))"
            );
        case "PHP":
            return (
                "$response = file_get_contents('" +
                url.replaceAll("'", "%27") +
                "');\n$data = json_decode($response, true, flags: JSON_THROW_ON_ERROR);\nprint_r($data);"
            );
    }
}
export async function copy(text: string, button: HTMLButtonElement) {
    try {
        await navigator.clipboard.writeText(text);
        const label = button.textContent;
        button.textContent = "Copied";
        setTimeout(() => {
            button.textContent = label;
        }, 1200);
    } catch {
        button.textContent = "Select text to copy";
    }
}
