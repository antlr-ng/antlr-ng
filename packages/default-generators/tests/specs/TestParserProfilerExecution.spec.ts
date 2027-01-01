/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ToolTestUtils } from "../support/ToolTestUtils.js";

describe("Parser profiler execution", () => {
    it("testProfilerGeneratedCode", async () => {
        const grammar =
            "grammar T;\n" +
            "s : a+ ID EOF ;\n" +
            "a : ID ';'{}\n" +
            "  | ID '.'\n" +
            "  ;\n" +
            "WS : [ \\r\\t\\n]+ -> channel(HIDDEN) ;\n" +
            "SEMI : ';' ;\n" +
            "DOT : '.' ;\n" +
            "ID : [a-zA-Z]+ ;\n" +
            "INT : [0-9]+ ;\n" +
            "PLUS : '+' ;\n" +
            "MULT : '*' ;\n";

        const tempDirPath = mkdtempSync(join(tmpdir(), "AntlrParserProfiler"));
        try {
            let generationErrors = "";
            const output = await ToolTestUtils.captureTerminalOutput(async () => {
                const queue = await ToolTestUtils.execParser("T.g4", grammar, "TParser", "TLexer", "s", "xyz;abc;z.q",
                    true, false, tempDirPath);
                generationErrors = queue.toString(true);
            });

            const expecting =
                "[{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=6, sllATNTransitions=" +
                "4, sllDFATransitions=2, llFallback=0, llLookahead=0, llATNTransitions=0}," +
                " {decision=1, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=6, " +
                "sllATNTransitions=3, sllDFATransitions=3, llFallback=0, llLookahead=0, llATNTransitions=0}]\n";

            expect(generationErrors).toBe("");
            expect(output.output).toBe(expecting);
        } finally {
            rmSync(tempDirPath, { recursive: true });
        }
    });
});
