import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["tests/**/*.spec.ts"],

        // The target tests need Docker and run with their own configuration (npm run test:targets).
        exclude: [...configDefaults.exclude, "tests/targets/**"],
        environment: "node",
        pool: "threads",
        isolate: false,
        reporters: [["default", { summary: false }]],
        slowTestThreshold: 5000,
        sequence: {
            concurrent: true,
        },
        testTimeout: 10000,
        coverage: {
            provider: "v8",
            include: ["src/**/*.ts"],
            reporter: ["text-summary", "html", "json-summary", "lcov"],
            reportsDirectory: "coverage",
        },
    },
});
