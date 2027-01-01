/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { fileSystem } from "../support/TestHelper.js";
import { ToolTestUtils } from "../support/ToolTestUtils.js";
import { compositeTestCases } from "../targets/TargetTestCases.js";

// The tests capture the console, so they must not run concurrently.
describe("Composite grammar execution", { concurrent: false }, () => {
    it("testImportLargeGrammar", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrComposite-"));
        mkdirSync(tempDir, { recursive: true });

        try {
            const sourcePath = fileURLToPath(new URL("../../../antlr-ng/tests/grammars/Java.g4", import.meta.url));
            const slave = readFileSync(sourcePath, "utf-8");
            const master =
                "grammar NewJava;\n" +
                "import Java;\n";

            // Use the same folder in the virtual file system. It doesn't matter where we store the files.
            fileSystem.mkdirSync(tempDir, { recursive: true });
            fileSystem.writeFileSync(join(tempDir, "Java.g4"), slave);

            const originalLog = console.log;
            try {
                let output = "";
                console.log = (str) => {
                    output += str;
                };

                const queue = await ToolTestUtils.execParser("NewJava.g4", master, "NewJavaParser", "NewJavaLexer",
                    "compilationUnit", "package Foo;", false, false, tempDir);

                expect(output).toBe("");
                expect(queue.errors).toHaveLength(0);
            } finally {
                console.log = originalLog;
            }
        } finally {
            rmSync(tempDir, { recursive: true });
            fileSystem.rmSync(tempDir, { recursive: true });
        }
    });

    // These tests run with all targets (see tests/targets).
    for (const testCase of compositeTestCases) {
        it(testCase.name, async () => {
            const tempDir = mkdtempSync(join(tmpdir(), "AntlrComposite-"));
            try {
                const output = await ToolTestUtils.execTestCase(testCase, tempDir);
                expect(output.output).toBe(testCase.output);
                expect(output.error).toBe(testCase.errors);
            } finally {
                rmSync(tempDir, { recursive: true });
            }
        });
    }
});
