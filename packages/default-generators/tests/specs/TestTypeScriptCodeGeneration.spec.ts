/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { defineConfig, LexerGrammar, MemoryFileSystem } from "@antlr-ng/antlr-ng";

import { TypeScriptTargetGenerator } from "../../src/TypeScriptTargetGenerator.js";

const fileSystem = new MemoryFileSystem();

const generateLexer = (grammarText: string): string => {
    const generator = new TypeScriptTargetGenerator(false);
    generator.setUp();

    const configuration = defineConfig({
        grammarFiles: [],
        generationOptions: {
            outputDirectory: "/out",
            predicateSyntax: "legacy",
        },
        generators: [generator],
    });

    const grammar = new LexerGrammar(grammarText, undefined, fileSystem);
    grammar.fileName = "L.g4";
    grammar.tool.process(grammar, configuration, true);
    expect(grammar.tool.getNumErrors()).toBe(0);

    const fileName = generator.getRecognizerFileName({
        forDeclarationFile: false, recognizerName: grammar.getRecognizerName(),
    });
    const code = fileSystem.readFileSync(`/out/${fileName}`);
    fileSystem.rmSync("/out", { recursive: true, force: true });

    return code;
};

const lexerGrammar = (withModes: boolean): string => {
    return "lexer grammar L;\n" +
        (withModes ? "OPEN : '<' -> pushMode(TAG);\n" : "") +
        "NUMBER : [0-9]+ { this.count++; } ;\n" +
        "PRED : 'pred' { this.nesting === 0 }? ;\n" +
        (withModes ? "mode TAG;\n" : "") +
        (withModes ? "CLOSE : '>' -> popMode;\n" : "");
};

describe("TestTypeScriptCodeGeneration", () => {
    it.each([
        ["without modes", false],
        ["with modes", true],
    ])("Lexer actions and predicates have nullable contexts (%s)", (_name, withModes) => {
        const code = generateLexer(lexerGrammar(withModes));

        expect(code).toContain("public override action(localContext: antlr.ParserRuleContext | null, " +
            "ruleIndex: number, actionIndex: number): void {");
        expect(code).toContain("this.NUMBER_action(localContext, actionIndex);");
        expect(code).not.toContain("NUMBER_action(localContext as");
        expect(code).toContain("private NUMBER_action(localContext: antlr.ParserRuleContext | null, " +
            "actionIndex: number): void {");
        expect(code).toContain("this.count++;");

        expect(code).toContain("public override sempred(localContext: antlr.ParserRuleContext | null, " +
            "ruleIndex: number, predIndex: number): boolean {");
        expect(code).toContain("return this.PRED_sempred(localContext, predIndex);");
        expect(code).not.toContain("PRED_sempred(localContext as");
        expect(code).toContain("private PRED_sempred(localContext: antlr.ParserRuleContext | null, " +
            "predIndex: number): boolean {");
        expect(code).toContain("return this.nesting === 0 ;");
    });
});
