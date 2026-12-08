import js from "@eslint/js";
import tseslint from "typescript-eslint";
export default tseslint.config(
    {
        ignores: [
            "**/dist/**",
            "**/.astro/**",
            ".tooling/**",
            "data/**",
            "**/node_modules/**",
            "**/migrations/**",
            ".husky/_/**",
        ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        files: ["**/*.{js,mjs}"],
        languageOptions: {
            globals: {
                process: "readonly",
                console: "readonly",
                URL: "readonly",
                fetch: "readonly",
                setTimeout: "readonly",
                performance: "readonly",
                Buffer: "readonly",
                AbortSignal: "readonly",
            },
        },
    },
);
