/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const cli = fileURLToPath(new URL("../../cli/runner.ts", import.meta.url));

// The tool runs in the test folder, where the tsx loader cannot be found by name.
const tsx = pathToFileURL(createRequire(import.meta.url).resolve("tsx")).href;

const configModule = new URL("../../src/config/config.ts", import.meta.url).href;
const testGeneratorModule = new URL("../support/TestTargetGenerator.ts", import.meta.url).href;

/** The tool runs on import, so it is tested as a separate process. */
describe("antlr-ng CLI", () => {
    // The tests run concurrently, so each one uses its own folder.
    const dirs: string[] = [];

    afterAll(() => {
        for (const dir of dirs) {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    /**
     * Runs the tool in a new folder, which contains the lexer grammar L.g4.
     *
     * @param args The command line arguments.
     *
     * @returns The exit code, the error output and the names of the files in the output folder "out".
     */
    const run = (...args: string[]): { status: number | null, stderr: string, files: string[]; } => {
        const dir = mkdtempSync(tmpdir() + "/AntlrRunnerCli-");
        dirs.push(dir);
        writeFileSync(dir + "/L.g4", "lexer grammar L;\nID : [a-z]+ ;\nWS : [ \\n]+ -> skip ;\n");

        const result = spawnSync(process.execPath, ["--import", tsx, cli, ...args], { cwd: dir, encoding: "utf-8" });
        const files = existsSync(dir + "/out") ? readdirSync(dir + "/out").sort() : [];

        return { status: result.status, stderr: result.stderr, files };
    };

    it("generates code with a configured local generator", () => {
        const dir = mkdtempSync(tmpdir() + "/AntlrRunnerCli-");
        dirs.push(dir);
        writeFileSync(dir + "/L.g4", "lexer grammar L;\nID : [a-z]+ ;\nWS : [ \\n]+ -> skip ;\n");
        writeFileSync(dir + "/antlr-ng.config.mjs",
            `import { defineConfig } from ${JSON.stringify(configModule)};\n` +
            `import { TestTargetGenerator } from ${JSON.stringify(testGeneratorModule)};\n` +
            "export default defineConfig({\n" +
            "    grammarFiles: [\"L.g4\"],\n" +
            "    generationOptions: { outputDirectory: \"out\", generateInterpreterData: true },\n" +
            "    generators: [new TestTargetGenerator()],\n" +
            "});\n");

        const result = spawnSync(process.execPath, ["--import", tsx, cli, "-c", "antlr-ng.config.mjs"],
            { cwd: dir, encoding: "utf-8" });
        const files = existsSync(dir + "/out") ? readdirSync(dir + "/out").sort() : [];

        expect(result.status, result.stderr).toBe(0);
        expect(files).toEqual(["L.interp", "L.tokens", "L.txt"]);
    }, 30000);

    it("generates metadata only with -Dlanguage=None", () => {
        const result = run("-Dlanguage=None", "-o", "out", "L.g4");
        expect(result.status).toBe(0);
        expect(result.files).toEqual(["L.interp", "L.tokens"]);
    }, 30000);

    it("loads imports from a relative lib folder", () => {
        const dir = mkdtempSync(tmpdir() + "/AntlrRunnerCli-");
        dirs.push(dir);
        writeFileSync(dir + "/M.g4", "grammar M;\nimport S;\ns : a ;\n");
        mkdirSync(dir + "/lib");
        writeFileSync(dir + "/lib/S.g4", "grammar S;\na : X ;\nX : 'x' ;\n");

        const result = spawnSync(process.execPath,
            ["--import", tsx, cli, "--lib", "lib", "-o", "out", "-Dlanguage=None", "M.g4"],
            { cwd: dir, encoding: "utf-8" });

        expect(result.status, result.stderr).toBe(0);
        expect(existsSync(dir + "/out/M.interp")).toBe(true);
    }, 30000);
});
