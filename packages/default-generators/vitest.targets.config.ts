import { defineConfig } from "vitest/config";

// Runs the generated code of the targets in containers. See tests/targets/TargetRunner.ts.
export default defineConfig({
    test: {
        include: ["tests/targets/**/*.spec.ts"],
        environment: "node",
        reporters: [["default", { summary: false }]],
        testTimeout: 10000,
    },
});
