/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { CodeGenerator } from "../../src/codegen/CodeGenerator.js";
import { defineConfig } from "../../src/config/config.js";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";
import { Grammar } from "../../src/tool/index.js";
import { ToolTestUtils } from "../ToolTestUtils.js";

const tsGenerator = new TypeScriptTargetGenerator();
tsGenerator.setUp();

/**
 * Test parser execution.
 *
 *  For the non-greedy stuff, the rule is that .* or any other non-greedy loop
 *  (any + or * loop that has an alternative with '.' in it is automatically
 *  non-greedy) never sees past the end of the rule containing that loop.
 *  There is no automatic way to detect when the exit branch of a non-greedy
 *  loop has seen enough input to determine how much the loop should consume
 *  yet still allow matching the entire input. Of course, this is extremely
 *  inefficient, particularly for things like
 *
 *     block : '{' (block|.)* '}' ;
 *
 *  that need only see one symbol to know when it hits a '}'. So, I
 *  came up with a practical solution.  During prediction, the ATN
 *  simulator never fall off the end of a rule to compute the global
 *  FOLLOW. Instead, we terminate the loop, choosing the exit branch.
 *  Otherwise, we predict to reenter the loop.  For example, input
 *  "{ foo }" will allow the loop to match foo, but that's it. During
 *  prediction, the ATN simulator will see that '}' reaches the end of a
 *  rule that contains a non-greedy loop and stop prediction. It will choose
 *  the exit branch of the inner loop. So, the way in which you construct
 *  the rule containing a non-greedy loop dictates how far it will scan ahead.
 *  Include everything after the non-greedy loop that you know it must scan
 *  in order to properly make a prediction decision. these beasts are tricky,
 *  so be careful. don't liberally sprinkle them around your code.
 *
 *  To simulate filter mode, use ( .* (pattern1|pattern2|...) )*
 *
 *  Nongreedy loops match as much input as possible while still allowing
 *  the remaining input to match.
 */
// Need to run the sequentially, as they use console output for verification.
describe("TestParserExec", { concurrent: false }, () => {
    /**
     * This is a regression test for antlr/antlr4#588 "ClassCastException during
     * semantic predicate handling".
     * https://github.com/antlr/antlr4/issues/588
     */
    // TODO: port to test framework (can we simplify the Psl grammar?)
    it("testFailedPredicateExceptionState", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrLexerActions"));
        try {
            const grammarPath = fileURLToPath(new URL("../grammars/Psl.g4", import.meta.url));
            const grammar = readFileSync(grammarPath, "utf8");

            let generationErrors = "";
            const output = await ToolTestUtils.captureTerminalOutput(async () => {
                const queue = await ToolTestUtils.execParser("Psl.g4", grammar,
                    "PslParser", "PslLexer", "floating_constant", " . 234", false, false, tempDir);

                for (const error of queue.errors) {
                    generationErrors += error.toString();
                }
            });

            expect(generationErrors).toBe("");
            expect(output.output).toEqual("");
            expect(output.error).toBe("line 1:6 rule floating_constant DEC:A floating-point constant cannot have " +
                "internal white space\n");
        } finally {
            rmSync(tempDir, { recursive: true });
        }
    });

    /**
     * This is a regression test for antlr/antlr4#563 "Inconsistent token handling in ANTLR4".
     * https://github.com/antlr/antlr4/issues/563
     */
    it("testAlternateQuotes", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrLexerActions"));
        try {
            const lexerGrammar =
                "lexer grammar ModeTagsLexer;\n" +
                "\n" +
                "// Default mode rules (the SEA)\n" +
                "OPEN  : '«'     -> mode(ISLAND) ;       // switch to ISLAND mode\n" +
                "TEXT  : ~'«'+ ;                         // clump all text together\n" +
                "\n" +
                "mode ISLAND;\n" +
                "CLOSE : '»'     -> mode(DEFAULT_MODE) ; // back to SEA mode \n" +
                "SLASH : '/' ;\n" +
                "ID    : [a-zA-Z]+ ;                     // match/send ID in tag to parser\n";
            const parserGrammar =
                "parser grammar ModeTagsParser;\n" +
                "\n" +
                "options { tokenVocab=ModeTagsLexer; } // use tokens from ModeTagsLexer.g4\n" +
                "\n" +
                "file: (tag | TEXT)* ;\n" +
                "\n" +
                "tag : '«' ID '»'\n" +
                "    | '«' '/' ID '»'\n" +
                "    ;";

            let generationErrors = "";
            await ToolTestUtils.captureTerminalOutput(async () => {
                let queue = await ToolTestUtils.execLexer("ModeTagsLexer.g4", lexerGrammar, "ModeTagsLexer", "",
                    tempDir);
                expect(queue.errors.length).toBe(0);

                queue = await ToolTestUtils.execParser("ModeTagsParser.g4", parserGrammar, "ModeTagsParser",
                    "ModeTagsLexer", "file", "", false, false, tempDir);
                generationErrors = queue.toString(true);
            });

            expect(generationErrors.length).toBe(0);
        } finally {
            rmSync(tempDir, { recursive: true });
        }
    });

    /**
     * This is a regression test for antlr/antlr4#672 "Initialization failed in locals".
     * https://github.com/antlr/antlr4/issues/672
     */
    it("testAttributeValueInitialization", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrLexerActions"));
        try {
            const grammar =
                "grammar Data; \n" +
                "\n" +
                "file : group+ EOF; \n" +
                "\n" +
                "group: INT sequence {console.log($sequence.values.length);} ; \n" +
                "\n" +
                "sequence returns [values: number[] = []] \n" +
                "  locals[localValues: number[] = []]\n" +
                "         : (INT {$localValues.push($INT.int);})* {$values.push(...$localValues);}\n" +
                "; \n" +
                "\n" +
                "INT : [0-9]+ ; // match integers \n" +
                "WS : [ \\t\\n\\r]+ -> skip ; // toss out all whitespace\n";

            const input = "2 9 10 3 1 2 3";
            let generationErrors = "";
            const output = await ToolTestUtils.captureTerminalOutput(async () => {
                const queue = await ToolTestUtils.execParser("Data.g4", grammar, "DataParser", "DataLexer", "file",
                    input, false, false, tempDir);
                generationErrors = queue.toString(true);
            });

            expect(generationErrors).toBe("");
            expect(output.output).toBe("6\n");
            expect(output.error).toBe("");
        } finally {
            rmSync(tempDir, { recursive: true });
        }
    });

    it("Bug #98 Labels on the wildcard", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrLabeledWildcard"));
        try {
            // A label in a non-greedy wildcard loop (as in the Teradata grammar) and a list label on the wildcard.
            const grammar =
                "grammar T;\n" +
                "s : '(' x=.+? ')' y+=. y+=. EOF\n" +
                "    {console.log($x.text + \" \" + $y.map((t) => t.text).join(\",\"));} ;\n" +
                "ID : [a-z]+ ;\n" +
                "WS : [ \\t\\n\\r]+ -> skip ;\n";

            let generationErrors = "";
            const output = await ToolTestUtils.captureTerminalOutput(async () => {
                const queue = await ToolTestUtils.execParser("T.g4", grammar, "TParser", "TLexer", "s",
                    "( a b c ) d e", false, false, tempDir);
                generationErrors = queue.toString(true);
            });

            expect(generationErrors).toBe("");
            expect(output.output).toBe("c d,e\n");
            expect(output.error).toBe("");
        } finally {
            rmSync(tempDir, { recursive: true });
        }
    });

    it("testLeftRecursiveRuleWithReturnValue", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrLeftRecursion"));
        try {
            const grammar =
                "grammar Calc;\n" +
                "s : e EOF {console.log($e.v);} ;\n" +
                "e returns [v: number]\n" +
                "    : a=e '*' b=e {$v = $a.v * $b.v;}\n" +
                "    | a=e '+' b=e {$v = $a.v; $v = $v + $b.v;}\n" +
                "    | '(' e ')' {$v = $e.v;}\n" +
                "    | INT {$v = $INT.int;}\n" +
                "    ;\n" +
                "INT : [0-9]+ ;\n" +
                "WS : [ \\t\\n\\r]+ -> skip ;\n";

            let generationErrors = "";
            const output = await ToolTestUtils.captureTerminalOutput(async () => {
                const queue = await ToolTestUtils.execParser("Calc.g4", grammar, "CalcParser", "CalcLexer", "s",
                    "2 + 3 * 4 + (1 + 1) * 5", false, false, tempDir);
                generationErrors = queue.toString(true);
            });

            expect(generationErrors).toBe("");
            expect(output.output).toBe("24\n");
            expect(output.error).toBe("");
        } finally {
            rmSync(tempDir, { recursive: true });
        }
    });

    it("testCaseInsensitiveInCombinedGrammar", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrLexerActions"));
        try {
            const grammar =
                "grammar CaseInsensitiveGrammar;\n" +
                "options { caseInsensitive = true; }\n" +
                "e\n" +
                "    : ID\n" +
                "    | 'not' e\n" +
                "    | e 'and' e\n" +
                "    | 'new' ID '(' e ')'\n" +
                "    ;\n" +
                "ID: [a-z_][a-z_0-9]*;\n" +
                "WS: [ \\t\\n\\r]+ -> skip;";

            const input = "NEW Abc (Not a AND not B)";
            let generationErrors = "";
            const output = await ToolTestUtils.captureTerminalOutput(async () => {
                const queue = await ToolTestUtils.execParser("CaseInsensitiveGrammar.g4", grammar,
                    "CaseInsensitiveGrammarParser", "CaseInsensitiveGrammarLexer", "e", input, false, false, tempDir);
                generationErrors = queue.toString(true);
            });

            expect(generationErrors).toBe("");
            expect(output.output).toBe("");
            expect(output.error).toBe("");
        } finally {
            rmSync(tempDir, { recursive: true });
        }
    });

    // A set containing EOF (-1) gets a bitset with a negative offset, which must be applied to the token type.
    it("Set containing EOF", async () => {
        const tempDir = mkdtempSync(join(tmpdir(), "AntlrParserExec"));
        try {
            const grammar = "grammar T;\n" +
                "s : A (EOF | B | C) ;\n" +
                "A : 'a' ;\n" +
                "B : 'b' ;\n" +
                "C : 'c' ;\n";

            for (const input of ["a", "ab", "ac"]) {
                let generationErrors = "";
                const output = await ToolTestUtils.captureTerminalOutput(async () => {
                    const queue = await ToolTestUtils.execParser("T.g4", grammar, "TParser", "TLexer", "s", input,
                        false, false, tempDir);
                    generationErrors = queue.toString(true);
                });

                expect(generationErrors).toBe("");
                expect(output.output).toBe("");
                expect(output.error).toBe("");
            }
        } finally {
            rmSync(tempDir, { recursive: true });
        }
    });

    it("Fail Element Option", () => {
        const parameters = defineConfig({
            grammarFiles: ["T.g4"],
            generationOptions: {
                outputDirectory: ".",
            },
            generators: [tsGenerator],
        });

        const grammarText = `grammar T;
            s : a ;
            a : a ID {false}?<fail='custom message'>
            | ID
            ;
            ID : 'a'..'z'+ ;
            WS : (' '|'\\n') -> skip ;`;
        const g = new Grammar(grammarText);
        g.tool.process({ g, configuration: parameters, genCode: false });

        const gen = new CodeGenerator({
            grammar: g, targetGenerator: tsGenerator, generationOptions: parameters.generationOptions,
        });
        const outputFile = gen.generateParser(parameters.generationOptions);
        expect(outputFile).toContain("createFailedPredicateException(\"false\", \"custom message\");");
    });
});
