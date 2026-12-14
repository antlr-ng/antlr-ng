import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: {
            // Use the tool sources for generators during development, so they share the tool's model classes instead
            // of loading a second copy from the built package.
            "@antlr-ng/antlr-ng": fileURLToPath(new URL("./src/index.ts", import.meta.url)),
        },
    },
    test: {
        includeSource: ["src/**/*.{js,ts}"],
        logHeapUsage: true,
        isolate: false,
        environment: "node",
        pool: "threads",
        reporters: [["default", { summary: false }]],
        slowTestThreshold: 5000,
        sequence: {
            concurrent: true,
        },
        testTimeout: 10000,
        coverage: {
            provider: "v8",
            include: ["src/**/*.ts"],
            exclude: ["src/generated/**", "src/version.ts"],
            reporter: ["text-summary", "html", "json-summary", "lcov"],
            reportsDirectory: "coverage",
        },
    }
});
