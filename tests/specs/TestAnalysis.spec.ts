/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { ATN, ATNDeserializer, CharStream, CommonTokenStream } from "antlr4ng";

import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";
import { defineConfig, type DeepPartial, type IToolConfiguration } from "../../src/config/config.js";
import { grammarSyntax } from "../../src/grammar-syntax.js";
import { MemoryFileSystem } from "../../src/support/MemoryFileSystem.js";
import { Tool, type IAnalysisResult } from "../../src/Tool.js";
import { Grammar } from "../../src/tool/index.js";
import { IssueCode } from "../../src/tool/Issues.js";

interface IAnalysisRun {
    fileSystem: MemoryFileSystem;
    tool: Tool;
    result: IAnalysisResult;
}

const writeFiles = (files: Record<string, string>): MemoryFileSystem => {
    const fileSystem = new MemoryFileSystem();
    for (const [name, content] of Object.entries(files)) {
        const fileName = `/project/${name}`;
        const lastSlash = fileName.lastIndexOf("/");
        if (lastSlash > 0) {
            fileSystem.mkdirSync(fileName.substring(0, lastSlash), { recursive: true });
        }

        fileSystem.writeFileSync(fileName, content);
    }

    return fileSystem;
};

const analyze = (files: Record<string, string>, grammarFiles?: string[],
    options: DeepPartial<IToolConfiguration> = {}): IAnalysisRun => {
    const fileSystem = writeFiles(files);
    const tool = new Tool(fileSystem);
    const result = tool.analyze(defineConfig({
        grammarFiles: grammarFiles ?? Object.keys(files).map((name) => { return `/project/${name}`; }),
        ...options,
    }));

    return { fileSystem, tool, result };
};

describe("Tool.analyze", () => {
    it("analyzes a combined grammar without generating files", () => {
        const { fileSystem, tool, result } = analyze({
            "Expr.g4": "grammar Expr;\n" +
                "s : e EOF ;\n" +
                "e : e '*' e | e '+' e | INT ;\n" +
                "INT : [0-9]+ ;\n" +
                "WS : [ \\t\\r\\n]+ -> skip ;\n",
        }, undefined, {
            generators: [new TypeScriptTargetGenerator()],
            generationOptions: {
                outputDirectory: "/project/out",
                atn: true,
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
            },
        });

        expect(result.issues).toEqual([]);
        expect(result.grammars.map((g) => { return g.name; })).toEqual(["Expr", "ExprLexer"]);

        const parser = result.grammars[0];
        const lexer = result.grammars[1];
        expect(parser.isCombined()).toBe(true);
        expect(lexer.isLexer()).toBe(true);
        expect(parser.implicitLexer).toBe(lexer);
        expect(parser.fileName).toBe("/project/Expr.g4");
        expect(lexer.fileName).toBe("/project/Expr.g4");
        expect(parser.getRuleNames()).toEqual(["s", "e"]);
        expect(parser.atn).toBeDefined();
        expect(lexer.atn).toBeDefined();

        // The configured generator and output directory are ignored: nothing is written.
        expect(fileSystem.existsSync("/project/out")).toBe(false);
        expect(fileSystem.readdirSync("/project")).toEqual(["Expr.g4"]);

        expect(tool.getAnalyzedTokenVocab("Expr")).toContain("INT");
        expect(tool.getAnalyzedTokenVocab("ExprLexer")).toContain("INT");
        expect(tool.getAnalyzedTokenVocab("Unknown")).toBeUndefined();

        const tokens = new CommonTokenStream(lexer.createLexerInterpreter(CharStream.fromString("1 + 2 * 3")));
        const interpreter = parser.createGrammarParserInterpreter(tokens);
        const tree = interpreter.parse(parser.getRule("s")!.index);
        expect(tree.toStringTree(interpreter))
            .toBe("(s:1 (e:2 (e:1 1) + (e:1 (e:1 2) * (e:1 3))) <EOF>)");
    });

    it("provides interpreter data and token vocabularies in memory", () => {
        const { tool, result } = analyze({
            "Lexer.g4": "lexer grammar Lexer;\n" +
                "channels { NOTE }\n" +
                "A : 'a' ;\n" +
                "B : 'b' -> channel(NOTE) ;\n" +
                "mode M;\n" +
                "C : 'c' ;\n",
            "Parser.g4": "parser grammar Parser;\n" +
                "options { tokenVocab = Lexer; }\n" +
                "s : A EOF ;\n",
        }, ["/project/Parser.g4", "/project/Lexer.g4"]);

        expect(result.issues).toEqual([]);
        expect(result.grammars.map((g) => { return g.name; })).toEqual(["Lexer", "Parser"]);

        const lexer = result.grammars[0];
        const parser = result.grammars[1];

        const lexerData = lexer.createInterpreterData();
        expect(lexerData.atn).toBe(lexer.atn);
        expect(lexerData.ruleNames).toEqual(["A", "B", "C"]);
        expect(lexerData.channels).toEqual(expect.arrayContaining(["DEFAULT_TOKEN_CHANNEL", "HIDDEN", "NOTE"]));
        expect(lexerData.modes).toEqual(["DEFAULT_MODE", "M"]);
        expect(lexerData.vocabulary.getSymbolicName(1)).toBe("A");
        expect(lexerData.vocabulary.getLiteralName(1)).toBe("'a'");
        expect(lexerData.serializedATN.length).toBeGreaterThan(0);
        expect(new ATNDeserializer().deserialize([...lexerData.serializedATN]).states.length).toBeGreaterThan(0);

        const parserData = parser.createInterpreterData();
        expect(parserData.ruleNames).toEqual(["s"]);
        expect(parserData.channels).toEqual([]);
        expect(parserData.modes).toEqual([]);
        expect(parserData.vocabulary.getSymbolicName(parser.getTokenType("A"))).toBe("A");
        expect(parserData.vocabulary.getLiteralName(parser.getTokenType("A"))).toBe("'a'");
        expect(parserData.serializedATN.length).toBeGreaterThan(0);

        expect(lexer.getTokenVocabOutput()).toBe("A   = 1\nB   = 2\nC   = 3\n'a' = 1\n'b' = 2\n'c' = 3");
        expect(tool.getAnalyzedTokenVocab("Lexer")).toBe(lexer.getTokenVocabOutput());
        expect(tool.getAnalyzedTokenVocab("Parser")).toBe(parser.getTokenVocabOutput());
        expect(tool.getAnalyzedTokenVocab("Unknown")).toBeUndefined();

        const lexerInterpreter = lexer.createLexerInterpreter(CharStream.fromString("a"));
        const parserInterpreter = parser.createParserInterpreter(new CommonTokenStream(lexerInterpreter));
        const tree = parserInterpreter.parse(parser.getRule("s")!.index);
        expect(tree.toStringTree(parserInterpreter)).toBe("(s a <EOF>)");

        expect(() => {
            return new Grammar("grammar U;\ns : ID ;\nID : [a-z]+ ;\n").createInterpreterData();
        }).toThrow("The ATN must be created");
    });

    it("resolves token vocabularies of grammars analyzed in the same run", () => {
        const { fileSystem, result } = analyze({
            "ExprLexer.g4": "lexer grammar ExprLexer;\n" +
                "PLUS : '+' ;\n" +
                "INT : [0-9]+ ;\n" +
                "WS : [ \\t\\r\\n]+ -> skip ;\n",
            "ExprParser.g4": "parser grammar ExprParser;\n" +
                "options { tokenVocab = ExprLexer; }\n" +
                "s : INT (PLUS INT)* EOF ;\n",
        }, ["/project/ExprParser.g4", "/project/ExprLexer.g4"]);

        expect(result.issues).toEqual([]);
        expect(result.grammars.map((g) => { return g.name; })).toEqual(["ExprLexer", "ExprParser"]);

        const lexer = result.grammars[0];
        const parser = result.grammars[1];
        expect(parser.getTokenType("INT")).toBe(lexer.getTokenType("INT"));
        expect(parser.getTokenType("PLUS")).toBe(lexer.getTokenType("PLUS"));
        expect(lexer.getTokenVocabOutput()).toContain("PLUS = 1");
        expect(fileSystem.readdirSync("/project")).toEqual(["ExprLexer.g4", "ExprParser.g4"]);

        const tokens = new CommonTokenStream(lexer.createLexerInterpreter(CharStream.fromString("12+3")));
        const interpreter = parser.createParserInterpreter(tokens);
        const tree = interpreter.parse(parser.getRule("s")!.index);
        expect(tree.toStringTree(interpreter)).toBe("(s 12 + 3 <EOF>)");
    });

    it("reports a missing token vocabulary", () => {
        const { tool, result } = analyze({
            "Parser.g4": "parser grammar Parser;\n" +
                "options { tokenVocab = Missing; }\n" +
                "s : A ;\n",
        });

        expect(result.issues.map((issue) => { return issue.code; })).toEqual([
            IssueCode.CannotFindTokensFileRefdInGrammar,
            IssueCode.ImplicitTokenDefinition,
        ]);
        expect(result.issues[0].fileName).toBe("/project/Parser.g4");
        expect(result.issues[0].line).toBe(2);
        expect(result.issues[0].column).toBe(23);
        expect(result.grammars.map((g) => { return g.name; })).toEqual(["Parser"]);
        expect(tool.getAnalyzedTokenVocab("Parser")).toBeUndefined();
    });

    it("analyzes imports by path and name", () => {
        const { tool, result } = analyze({
            "main/M.g4": "grammar M;\n" +
                "import '../shared/A.g4', Common, './../lib/Common.g4';\n" +
                "s : a common ;\n" +
                "X : 'x' ;\n",
            "shared/A.g4": "parser grammar A;\nimport 'Nested.g4';\na : nested ;\n",
            "shared/Nested.g4": "parser grammar Nested;\nnested : X ;\n",
            "lib/Common.g4": "parser grammar Common;\ncommon : X ;\n",
        }, ["/project/main/M.g4"], { lib: "/project/lib" });

        expect(result.issues).toEqual([]);
        expect(result.grammars.map((g) => { return g.name; }))
            .toEqual(["M", "MLexer", "A", "Nested", "Common"]);
        expect(result.grammars.map((g) => { return g.fileName; })).toEqual([
            "/project/main/M.g4",
            "/project/main/M.g4",
            "/project/shared/A.g4",
            "/project/shared/Nested.g4",
            "/project/lib/Common.g4",
        ]);
        expect(result.grammars[0].getRuleNames()).toEqual(["s", "a", "nested", "common"]);
        expect(tool.getAnalyzedTokenVocab("M")).toContain("X");
    });

    it("keeps imported grammars with the same name in different files apart", () => {
        const { result } = analyze({
            "M.g4": "grammar M;\n" +
                "import 'x/Common.g4', 'y/Common.g4';\n" +
                "s : a b ;\n" +
                "X : 'x' ;\n",
            "x/Common.g4": "parser grammar Common;\na : X ;\n",
            "y/Common.g4": "parser grammar Common;\nb : X ;\n",
        }, ["/project/M.g4"]);

        expect(result.issues).toEqual([]);
        expect(result.grammars.map((g) => { return g.name; })).toEqual(["M", "MLexer", "Common", "Common"]);
        const commonFiles = result.grammars.filter((g) => { return g.name === "Common"; })
            .map((g) => { return g.fileName; });
        expect([...commonFiles].sort()).toEqual(["/project/x/Common.g4", "/project/y/Common.g4"]);
        expect(result.grammars[0].getRuleNames()).toEqual(["s", "a", "b"]);
    });

    it("ignores circular imports", () => {
        const { result } = analyze({
            "M.g4": "grammar M;\n" +
                "import 'A.g4', './M.g4';\n" +
                "s : a ;\n" +
                "X : 'x' ;\n",
            "A.g4": "parser grammar A;\nimport 'B.g4';\na : b ;\n",
            "B.g4": "parser grammar B;\nimport 'A.g4', 'M.g4';\nb : X ;\n",
        }, ["/project/M.g4"]);

        expect(result.issues).toEqual([]);
        expect(result.grammars.map((g) => { return g.name; })).toEqual(["M", "MLexer", "A", "B"]);
    });

    it("collects warnings with their location and continues", () => {
        const { tool, result } = analyze({
            "A.g4": "parser grammar A;\na : FOO ;\n",
            "B.g4": "parser grammar B;\nb : BAR ;\n",
        }, undefined, {
            messageFormatOptions: { locationFormat: "<file>:<line>", messageFormat: "<severity>:<message>" },
        });

        expect(result.grammars.map((g) => { return g.name; })).toEqual(["A", "B"]);
        expect(result.issues.map((issue) => { return issue.toString(); })).toEqual([
            "warning:implicit definition of token FOO in parser",
            "warning:implicit definition of token BAR in parser",
        ]);
        expect(result.issues[0].code).toBe(IssueCode.ImplicitTokenDefinition);
        expect(result.issues[0].fileName).toMatch(/A\.g4$/);
        expect(result.issues[0].line).toBe(2);
        expect(result.issues[0].column).toBe(4);
        expect(result.issues).toHaveLength(2);
        expect(tool.errorManager.errors).toBe(0);
    });

    it("treats warnings as errors when configured", () => {
        const { tool, result } = analyze({
            "A.g4": "parser grammar A;\na : FOO ;\n",
        }, undefined, {
            messageFormatOptions: { warningsAreErrors: true },
        });

        expect(result.issues.map((issue) => { return issue.code; })).toEqual([
            IssueCode.ImplicitTokenDefinition,
            IssueCode.WarningTreatedAsErrors,
        ]);
        expect(tool.errorManager.errors).toBe(1);
    });

    it("collects semantic errors and stops before later grammars", () => {
        const { tool, result } = analyze({
            "Bad.g4": "grammar Bad;\ns : missing ;\n",
            "Good.g4": "grammar Good;\ns : ID ;\nID : [a-z]+ ;\n",
        }, ["/project/Bad.g4", "/project/Good.g4"]);

        expect(result.issues).toHaveLength(1);
        expect(result.issues[0].code).toBe(IssueCode.UndefinedRuleRef);
        expect(result.issues[0].fileName).toMatch(/Bad\.g4$/);
        expect(result.issues[0].line).toBe(2);
        expect(result.issues[0].column).toBe(4);
        expect(result.grammars.map((g) => { return g.name; })).toEqual(["Bad"]);
        expect(result.grammars[0].atn).toBeUndefined();
        expect(tool.errorManager.errors).toBe(1);
        expect(tool.getAnalyzedTokenVocab("Bad")).toBeUndefined();
    });

    it("returns syntax errors without processing grammars", () => {
        const { tool, result } = analyze({
            "A.g4": "grammar A;\na : ID ;;\nb : B ;",
        });

        expect(result.issues).toHaveLength(1);
        expect(result.issues[0].code).toBe(IssueCode.SyntaxError);
        expect(result.issues[0].fileName).toMatch(/A\.g4$/);
        expect(result.issues[0].line).toBe(2);
        expect(result.issues[0].column).toBe(8);
        expect(result.issues[0].endColumn).toBe(9);
        expect(result.grammars).toEqual([]);
        expect(tool.errorManager.errors).toBe(1);
    });

    it("reports missing grammar files and unreadable files", () => {
        const empty = analyze({}, []);
        expect(empty.result.issues).toHaveLength(1);
        expect(empty.result.issues[0].code).toBe(IssueCode.NoGrammarsFound);
        expect(empty.result.issues[0].toString()).toBe("fatal(0): <unknown>::: no grammars found");
        expect(empty.result.grammars).toEqual([]);

        const missing = analyze({}, ["/project/Missing.g4"]);
        expect(missing.result.issues).toHaveLength(1);
        expect(missing.result.issues[0].code).toBe(IssueCode.CannotOpenFile);
        expect(missing.result.issues[0].message).toBe("cannot find or open file: /project/Missing.g4");
        expect(missing.result.issues[0].line).toBe(-1);
        expect(missing.result.grammars).toEqual([]);
    });

    it("reports duplicate grammar names and mismatching file names", () => {
        const duplicate = analyze({
            "A.g4": "grammar A;\ns : X ;\nX : 'x' ;\n",
            "B.g4": "grammar A;\ns : X ;\nX : 'x' ;\n",
        }, ["/project/A.g4", "/project/B.g4"]);
        expect(duplicate.result.issues.map((issue) => { return issue.code; }))
            .toEqual([IssueCode.DuplicateGrammarName]);
        expect(duplicate.result.issues[0].message)
            .toBe("grammar A is already defined in /project/A.g4; grammar names must be unique in a build");
        expect(duplicate.result.grammars).toEqual([]);

        const mismatch = analyze({
            "Other.g4": "grammar A;\ns : X ;\nX : 'x' ;\n",
        });
        expect(mismatch.result.issues.map((issue) => { return issue.code; }))
            .toEqual([IssueCode.FileAndGrammarNameDiffer]);
        expect(mismatch.result.issues[0].fileName).toMatch(/Other\.g4$/);
        expect(mismatch.result.grammars.map((g) => { return g.name; })).toEqual(["A", "ALexer"]);
    });

    it("lists the same grammar file only once", () => {
        const { result } = analyze({
            "M.g4": "grammar M;\ns : ID ;\nID : [a-z]+ ;\n",
        }, ["/project/M.g4", "/project/M.g4"]);

        expect(result.issues).toEqual([]);
        expect(result.grammars.map((g) => { return g.name; })).toEqual(["M", "MLexer"]);
    });

    it("applies grammar options from the configuration", () => {
        const { result } = analyze({
            "T.g4": "grammar T;\noptions { superClass = Base; }\ns : ID ;\nID : [a-z]+ ;\n",
        }, undefined, {
            grammarOptions: { superClass: "MyBase", language: "None" },
        });

        expect(result.issues).toEqual([]);
        expect(result.grammars[0].getOptionString("superClass")).toBe("MyBase");
        expect(result.grammars[0].getOptionString("language")).toBe("None");
    });

    it("clears its state between analysis runs", () => {
        const fileSystem = new MemoryFileSystem();
        fileSystem.writeFileSync("/A.g4", "grammar A;\ns : X ;\nX : 'x' ;\n");
        fileSystem.writeFileSync("/B.g4", "parser grammar B;\nb : FOO ;\n");
        const tool = new Tool(fileSystem);

        const first = tool.analyze(defineConfig({ grammarFiles: ["/A.g4"] }));
        expect(first.issues).toEqual([]);
        expect(tool.getAnalyzedTokenVocab("A")).toBeDefined();
        expect(tool.getAnalyzedTokenVocab("ALexer")).toBeDefined();

        const second = tool.analyze(defineConfig({ grammarFiles: ["/B.g4"] }));
        expect(second.issues.map((issue) => { return issue.code; })).toEqual([IssueCode.ImplicitTokenDefinition]);
        expect(tool.getAnalyzedTokenVocab("A")).toBeUndefined();
        expect(tool.getAnalyzedTokenVocab("ALexer")).toBeUndefined();
        expect(tool.getAnalyzedTokenVocab("B")).toBeDefined();
        expect(tool.errorManager.errors).toBe(0);
        expect(tool.errorManager.warnings).toBe(1);
    });
});

describe("Grammar syntax data", () => {
    it("provides the lexer and parser syntax of the grammar language", () => {
        expect(grammarSyntax.lexer.ruleNames).toContain("ACTION");
        expect(grammarSyntax.lexer.tokens.IMPORT).toBeGreaterThan(0);
        expect(grammarSyntax.lexer.symbolicNames[grammarSyntax.lexer.tokens.RULE_REF]).toBe("RULE_REF");
        expect(grammarSyntax.lexer.channels)
            .toEqual(expect.arrayContaining(["DEFAULT_TOKEN_CHANNEL", "HIDDEN", "COMMENT"]));
        expect(grammarSyntax.lexer.modes).toEqual(expect.arrayContaining(["DEFAULT_MODE", "Argument", "LexerCharSet"]));

        expect(grammarSyntax.parser.ruleNames).toContain("grammarSpec");
        expect(grammarSyntax.parser.tokens.RULE_grammarSpec)
            .toBe(grammarSyntax.parser.ruleNames.indexOf("grammarSpec"));
        expect(grammarSyntax.parser.channels).toEqual([]);
        expect(grammarSyntax.parser.modes).toEqual([]);

        const lexerATN = new ATNDeserializer().deserialize([...grammarSyntax.lexer.serializedATN]);
        expect(lexerATN.grammarType).toBe(ATN.LEXER);
        expect(lexerATN.ruleToStartState).toHaveLength(grammarSyntax.lexer.ruleNames.length);
        expect(lexerATN.states.length).toBeGreaterThan(0);

        const parserATN = new ATNDeserializer().deserialize([...grammarSyntax.parser.serializedATN]);
        expect(parserATN.grammarType).toBe(ATN.PARSER);
        expect(parserATN.ruleToStartState).toHaveLength(grammarSyntax.parser.ruleNames.length);
        expect(parserATN.states.length).toBeGreaterThan(0);
    });
});
