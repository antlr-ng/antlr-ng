/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

// cspell: ignore MULT

import { beforeAll, describe, expect, it } from "vitest";

import { CharStream, CommonTokenStream, DecisionInfo } from "antlr4ng";

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "../../src/config/config.js";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";
import { Grammar, LexerGrammar } from "../../src/tool/index.js";
import { ToolTestUtils, xpathTestGrammar } from "../ToolTestUtils.js";

const tsGenerator = new TypeScriptTargetGenerator();

describe("TestParserProfiler", () => {
    let lg: LexerGrammar;

    beforeAll(() => {
        lg = new LexerGrammar(
            "lexer grammar L;\n" +
            "WS : [ \\r\\t\\n]+ -> channel(HIDDEN) ;\n" +
            "SEMI : ';' ;\n" +
            "DOT : '.' ;\n" +
            "ID : [a-zA-Z]+ ;\n" +
            "INT : [0-9]+ ;\n" +
            "PLUS : '+' ;\n" +
            "MULT : '*' ;\n");

        const parameters = defineConfig({
            grammarFiles: ["L.g4"],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        lg.tool.process({ g: lg, configuration: parameters, genCode: false });
    });

    const interpAndGetDecisionInfo = (lg: LexerGrammar, g: Grammar, startRule: string,
        ...input: string[]): DecisionInfo[] => {

        const lexEngine = lg.createLexerInterpreter(CharStream.fromString(""));
        const tokens = new CommonTokenStream(lexEngine);
        const parser = g.createParserInterpreter(tokens);
        parser.setProfile(true);

        for (const s of input) {
            lexEngine.reset();
            parser.reset();
            lexEngine.inputStream = CharStream.fromString(s);
            const tokens = new CommonTokenStream(lexEngine);
            parser.inputStream = tokens;
            const r = g.rules.get(startRule);
            if (!r) {
                return parser.getParseInfo()!.getDecisionInfo();
            }
            parser.parse(r.index);
        }

        return parser.getParseInfo()!.getDecisionInfo();
    };

    it("testLL1", () => {
        const g = new Grammar(
            "parser grammar T;\n" +
            "s : ';'{}\n" +
            "  | '.'\n" +
            "  ;\n",
            lg);

        const parameters = defineConfig({
            grammarFiles: ["L.g4"],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        const info = interpAndGetDecisionInfo(lg, g, "s", ";");
        expect(info.length).toBe(1);
        const expecting =
            "{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=1, " +
            "sllATNTransitions=1, sllDFATransitions=0, llFallback=0, llLookahead=0, llATNTransitions=0}";
        expect(info[0].toString()).toBe(expecting);
    });

    it("testLL2", () => {
        const g = new Grammar(
            "parser grammar T;\n" +
            "s : ID ';'{}\n" +
            "  | ID '.'\n" +
            "  ;\n",
            lg);

        const parameters = defineConfig({
            grammarFiles: ["L.g4"],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        const info = interpAndGetDecisionInfo(lg, g, "s", "xyz;");
        expect(info.length).toBe(1);
        const expecting =
            "{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=2, " +
            "sllATNTransitions=2, sllDFATransitions=0, llFallback=0, llLookahead=0, llATNTransitions=0}";
        expect(info[0].toString()).toBe(expecting);
    });

    it("testRepeatedLL2", () => {
        const g = new Grammar(
            "parser grammar T;\n" +
            "s : ID ';'{}\n" +
            "  | ID '.'\n" +
            "  ;\n",
            lg);

        const parameters = defineConfig({
            grammarFiles: ["L.g4"],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        const info = interpAndGetDecisionInfo(lg, g, "s", "xyz;", "abc;");
        expect(info.length).toBe(1);
        const expecting =
            "{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=4, " +
            "sllATNTransitions=2, sllDFATransitions=2, llFallback=0, llLookahead=0, llATNTransitions=0}";
        expect(info[0].toString()).toBe(expecting);
    });

    it("test3xLL2", () => {
        const g = new Grammar(
            "parser grammar T;\n" +
            "s : ID ';'{}\n" +
            "  | ID '.'\n" +
            "  ;\n",
            lg);

        const parameters = defineConfig({
            grammarFiles: ["L.g4"],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        // The '.' vs ';' causes another ATN transition
        const info = interpAndGetDecisionInfo(lg, g, "s", "xyz;", "abc;", "z.");
        expect(info.length).toBe(1);
        const expecting =
            "{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=6, " +
            "sllATNTransitions=3, sllDFATransitions=3, llFallback=0, llLookahead=0, llATNTransitions=0}";
        expect(info[0].toString()).toBe(expecting);
    });

    it("testOptional", () => {
        const g = new Grammar(
            "parser grammar T;\n" +
            "s : ID ('.' ID)? ';'\n" +
            "  | ID INT \n" +
            "  ;\n",
            lg);

        const parameters = defineConfig({
            grammarFiles: ["L.g4"],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        const info = interpAndGetDecisionInfo(lg, g, "s", "a.b;");
        expect(info.length).toBe(2);

        const expecting =
            "[{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=1, " +
            "sllATNTransitions=1, sllDFATransitions=0, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=1, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=2, " +
            "sllATNTransitions=2, sllDFATransitions=0, llFallback=0, llLookahead=0, llATNTransitions=0}]";
        expect(`[${info.join(", ")}]`).toBe(expecting);
    });

    it("test2xOptional", () => {
        const g = new Grammar(
            "parser grammar T;\n" +
            "s : ID ('.' ID)? ';'\n" +
            "  | ID INT \n" +
            "  ;\n",
            lg);

        const parameters = defineConfig({
            grammarFiles: ["L.g4"],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        const info = interpAndGetDecisionInfo(lg, g, "s", "a.b;", "a.b;");
        expect(info.length).toBe(2);
        const expecting =
            "[{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=2, " +
            "sllATNTransitions=1, sllDFATransitions=1, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=1, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=4, " +
            "sllATNTransitions=2, sllDFATransitions=2, llFallback=0, llLookahead=0, llATNTransitions=0}]";
        expect(`[${info.join(", ")}]`).toBe(expecting);
    });

    it("testContextSensitivity", () => {
        const g = new Grammar(
            "parser grammar T;\n" +
            "a : '.' e ID \n" +
            "  | ';' e INT ID ;\n" +
            "e : INT | ;\n",
            lg);

        const parameters = defineConfig({
            grammarFiles: [],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        const info = interpAndGetDecisionInfo(lg, g, "a", "; 1 x");
        expect(info.length).toBe(2);
        const expecting =
            "{decision=1, contextSensitivities=1, errors=0, ambiguities=0, sllLookahead=3, sllATNTransitions=2, " +
            "sllDFATransitions=0, llFallback=1, llLookahead=3, llATNTransitions=2}";
        expect(info[1].toString()).toBe(expecting);
    });

    it("testSimpleLanguage", () => {
        const g = new Grammar(xpathTestGrammar);
        const parameters = defineConfig({
            grammarFiles: [],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        const input =
            "def f(x,y) { x = 3+4*1*1/5*1*1+1*1+1; y; ; }\n" +
            "def g(x,a,b,c,d,e) { return 1+2*x; }\n" +
            "def h(x) { a=3; x=0+1; return a*x; }\n";
        const info = interpAndGetDecisionInfo(g.implicitLexer!, g, "prog", input);
        const expecting =
            "[{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=3, " +
            "sllATNTransitions=2, sllDFATransitions=1, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=1, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=9, " +
            "sllATNTransitions=2, sllDFATransitions=7, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=2, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=7, " +
            "sllATNTransitions=4, sllDFATransitions=3, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=3, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=11, " +
            "sllATNTransitions=5, sllDFATransitions=6, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=4, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=13, " +
            "sllATNTransitions=3, sllDFATransitions=10, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=5, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=32, " +
            "sllATNTransitions=11, sllDFATransitions=21, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=6, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=19, " +
            "sllATNTransitions=2, sllDFATransitions=17, llFallback=0, llLookahead=0, llATNTransitions=0}]";

        expect(`[${info.join(", ")}]`).toBe(expecting);
        expect(info.length).toBe(7);
    });

    it("testDeepLookahead", () => {
        const g = new Grammar(
            "parser grammar T;\n" +
            "s : e ';'\n" +
            "  | e '.' \n" +
            "  ;\n" +
            "e : (ID|INT) ({true}? '+' e)*\n" +
            "  ;\n",
            lg);

        const parameters = defineConfig({
            grammarFiles: [],
            outputDirectory: ".",
            generators: [tsGenerator],
        });
        g.tool.process({ g, configuration: parameters, genCode: false });

        // The grammar is ambiguous for this input: "a+b+c" can be parsed as "a+(b+c)" (entering the inner loop) or
        // as "(a+b)+c" (leaving the inner rule and continuing the outer loop). Decision 1 therefore reports an
        // ambiguity and falls back to full LL prediction.
        const info = interpAndGetDecisionInfo(lg, g, "s", "a+b+c;");
        expect(info.length).toBe(2);
        const expecting =
            "[{decision=0, contextSensitivities=0, errors=0, ambiguities=0, sllLookahead=6, " +
            "sllATNTransitions=6, sllDFATransitions=0, llFallback=0, llLookahead=0, llATNTransitions=0}, " +
            "{decision=1, contextSensitivities=0, errors=0, ambiguities=1, sllLookahead=5, " +
            "sllATNTransitions=2, sllDFATransitions=3, llFallback=2, llLookahead=4, llATNTransitions=4}]";
        expect(`[${info.join(", ")}]`).toBe(expecting);
    });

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
