import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import tailwind from "@tailwindcss/vite";
const target = process.env.API_PROXY_ORIGIN ?? "http://127.0.0.1:3000";
export default defineConfig({
    site: process.env.PUBLIC_SITE_URL || undefined,
    integrations: [
        starlight({
            title: "OpenGeoPH",
            disable404Route: true,
            favicon: "/favicon.svg",
            description: "Documentation for the Philippine geographic API",
            sidebar: [{ label: "Documentation", items: [{ autogenerate: { directory: "guides" } }] }],
            customCss: ["./src/styles/docs.css"],
        }),
    ],
    devToolbar: { enabled: false },
    vite: {
        envDir: fileURLToPath(new URL("../../", import.meta.url)),
        plugins: [tailwind()],
        server: {
            proxy: Object.fromEntries(
                ["/api", "/openapi.json", "/reference"].map((path) => [
                    path,
                    { target, changeOrigin: true },
                ]),
            ),
        },
    },
});
