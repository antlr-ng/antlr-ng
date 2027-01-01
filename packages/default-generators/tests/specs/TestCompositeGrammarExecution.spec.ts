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

describe("Composite grammar execution", () => {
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

    it("testImportLeftRecursiveGrammar", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrComposite-"));
        mkdirSync(tempDir, { recursive: true });

        try {
            const slave =
                "grammar Java;\n" +
                "e : '(' e ')'\n" +
                "  | e '=' e\n" +
                "  | ID\n" +
                "  ;\n" +
                "ID : [a-z]+ ;\n";
            const master =
                "grammar T;\n" +
                "import Java;\n" +
                "s : e ;\n";

            fileSystem.mkdirSync(tempDir, { recursive: true });
            fileSystem.writeFileSync(join(tempDir, "Java.g4"), slave);

            const originalLog = console.log;
            try {
                let output = "";
                console.log = (str) => {
                    output += str;
                };

                const queue = await ToolTestUtils.execParser("T.g4", master, "TParser", "TLexer", "s", "a=b", false,
                    false, tempDir);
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

    it("testCircularGrammarInclusion", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrComposite-"));
        mkdirSync(tempDir, { recursive: true });

        try {
            const g1 =
                "grammar G1;\n" +
                "import  G2;\n" +
                "r : 'R1';";

            const g2 =
                "grammar G2;\n" +
                "import  G1;\n" +
                "r : 'R2';";

            fileSystem.mkdirSync(tempDir, { recursive: true });
            fileSystem.writeFileSync(join(tempDir, "G1.g4"), g1);
            const queue = await ToolTestUtils.execParser("G2.g4", g2, "G2Parser", "G2Lexer", "r", "R2", false, false,
                tempDir);
            expect(queue.errors).toHaveLength(0);
        } finally {
            rmSync(tempDir, { recursive: true });
            fileSystem.rmSync(tempDir, { recursive: true });
        }
    });
});
