/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IRenderTestFileParameters, ITargetGenerator, TestPredicateEntries } from "@antlr-ng/antlr-ng";

import type { IGrammarSource } from "../support/CodeGenerationHelper.js";

/**
 * A test case that runs with every target. It contains no target specific code: the grammars use no actions, and
 * the test driver of the target (`renderTestFile`) produces the output. A lexer test prints the token stream, a
 * parser test prints nothing but syntax errors.
 */
export interface ITargetTestCase {
    /** A unique name, which is also used as folder name for the generated files. */
    name: string;

    /** The grammars to generate. Grammars, which another grammar imports as token vocabulary, come first. */
    grammars: IGrammarSource[];

    lexerName: string;

    /** The parser to run. If not given, the driver runs only the lexer and prints the tokens. */
    parserName?: string;

    startRule?: string;

    input: string;

    /** The expected standard output. */
    output: string;

    /** The expected error output. */
    errors: string;

    /**
     * Target-specific expected error output (folder name in tests/targets). Used when a runtime formats its error
     * messages differently. For example, the C++ runtime prints a failed predicate without the surrounding `{}?`.
     */
    errorsByTarget?: Record<string, string>;

    /** The syntax of the predicates in the grammars. Default is "legacy". */
    predicateSyntax?: "legacy" | "expression";

    /** Entries for the predicate contexts of the generated recognizers (see `renderTestFile`). */
    predicateContext?: IRenderTestFileParameters["predicateContext"];

    /**
     * Targets (folder names in tests/targets), which cannot run this case. For example, the Go lexer swallows a
     * panic of a semantic predicate and then matches the same input forever.
     */
    skipTargets?: string[];
}

const lexerCommandsGrammar = (hashRule: string): IGrammarSource[] => {
    return [{
        name: "L.g4",
        content: "lexer grammar L;\nI : '0'..'9'+ ;\n" + hashRule,
    }];
};

const stringModeGrammar = (stringStart: string, stringEnd: string): IGrammarSource[] => {
    return [{
        name: "L.g4",
        content: "lexer grammar L;\n" +
            `STRING_START : '"' -> ${stringStart}, more ;\n` +
            "WS : (' '|'\\n') -> skip ;\n" +
            "mode STRING_MODE;\n" +
            `STRING : '"' -> ${stringEnd} ;\n` +
            "ANY : . -> more ;\n",
    }];
};

const stringModeOutput =
    "[@0,0:4='\"abc\"',<2>,1:0]\n" +
    "[@1,6:9='\"ab\"',<2>,1:6]\n" +
    "[@2,10:9='<EOF>',<-1>,1:10]\n";

const setWithEOFGrammar: IGrammarSource[] = [{
    name: "T.g4",
    content: "grammar T;\n" +
        "s : A (EOF | B | C) ;\n" +
        "A : 'a' ;\n" +
        "B : 'b' ;\n" +
        "C : 'c' ;\n",
}];

/** Lexer tests, taken from TestLexerActions. */
export const lexerTestCases: ITargetTestCase[] = [
    {
        name: "SkipCommand",
        grammars: lexerCommandsGrammar("WS : (' '|'\\n') -> skip ;\n"),
        lexerName: "L",
        input: "34 34",
        output: "[@0,0:1='34',<1>,1:0]\n" +
            "[@1,3:4='34',<1>,1:3]\n" +
            "[@2,5:4='<EOF>',<-1>,1:5]\n",
        errors: "",
    },
    {
        name: "MoreCommand",
        grammars: lexerCommandsGrammar("WS : '#' -> more ;\n"),
        lexerName: "L",
        input: "34#10",
        output: "[@0,0:1='34',<1>,1:0]\n" +
            "[@1,2:4='#10',<1>,1:2]\n" +
            "[@2,5:4='<EOF>',<-1>,1:5]\n",
        errors: "",
    },
    {
        name: "TypeCommand",
        grammars: lexerCommandsGrammar("HASH : '#' -> type(HASH) ;\n"),
        lexerName: "L",
        input: "34#",
        output: "[@0,0:1='34',<1>,1:0]\n" +
            "[@1,2:2='#',<2>,1:2]\n" +
            "[@2,3:2='<EOF>',<-1>,1:3]\n",
        errors: "",
    },
    {
        name: "CombinedCommand",
        grammars: lexerCommandsGrammar("HASH : '#' -> type(100), skip, more ;\n"),
        lexerName: "L",
        input: "34#11",
        output: "[@0,0:1='34',<1>,1:0]\n" +
            "[@1,2:4='#11',<1>,1:2]\n" +
            "[@2,5:4='<EOF>',<-1>,1:5]\n",
        errors: "",
    },
    {
        name: "LexerPushPopMode",
        grammars: stringModeGrammar("pushMode(STRING_MODE)", "popMode"),
        lexerName: "L",
        input: "\"abc\" \"ab\"",
        output: stringModeOutput,
        errors: "",
    },
    {
        name: "LexerModeAction",
        grammars: stringModeGrammar("mode(STRING_MODE)", "mode(DEFAULT_MODE)"),
        lexerName: "L",
        input: "\"abc\" \"ab\"",
        output: stringModeOutput,
        errors: "",
    },
];

/** Parser tests, taken from TestParserExec. */
export const parserTestCases: ITargetTestCase[] = [
    {
        // Regression test for antlr/antlr4#563 "Inconsistent token handling in ANTLR4".
        name: "AlternateQuotes",
        grammars: [
            {
                name: "ModeTagsLexer.g4",
                content: "lexer grammar ModeTagsLexer;\n" +
                    "OPEN  : '«'     -> mode(ISLAND) ;\n" +
                    "TEXT  : ~'«'+ ;\n" +
                    "mode ISLAND;\n" +
                    "CLOSE : '»'     -> mode(DEFAULT_MODE) ;\n" +
                    "SLASH : '/' ;\n" +
                    "ID    : [a-zA-Z]+ ;\n",
            },
            {
                name: "ModeTagsParser.g4",
                content: "parser grammar ModeTagsParser;\n" +
                    "options { tokenVocab=ModeTagsLexer; }\n" +
                    "file: (tag | TEXT)* ;\n" +
                    "tag : '«' ID '»'\n" +
                    "    | '«' '/' ID '»'\n" +
                    "    ;\n",
            },
        ],
        lexerName: "ModeTagsLexer",
        parserName: "ModeTagsParser",
        startRule: "file",
        input: "",
        output: "",
        errors: "",
    },
    {
        name: "CaseInsensitiveInCombinedGrammar",
        grammars: [{
            name: "CaseInsensitiveGrammar.g4",
            content: "grammar CaseInsensitiveGrammar;\n" +
                "options { caseInsensitive = true; }\n" +
                "e\n" +
                "    : ID\n" +
                "    | 'not' e\n" +
                "    | e 'and' e\n" +
                "    | 'new' ID '(' e ')'\n" +
                "    ;\n" +
                "ID: [a-z_][a-z_0-9]*;\n" +
                "WS: [ \\t\\n\\r]+ -> skip;\n",
        }],
        lexerName: "CaseInsensitiveGrammarLexer",
        parserName: "CaseInsensitiveGrammarParser",
        startRule: "e",
        input: "NEW Abc (Not a AND not B)",
        output: "",
        errors: "",
    },

    // A set containing EOF (-1) gets a bitset with a negative offset, which must be applied to the token type.
    ...["a", "ab", "ac"].map((input) => {
        return {
            name: `SetContainingEOF-${input}`,
            grammars: setWithEOFGrammar,
            lexerName: "TLexer",
            parserName: "TParser",
            startRule: "s",
            input,
            output: "",
            errors: "",
        };
    }),
];

/** A grammar with optional, star and plus loops, whose decisions get FIRST set guards (TestPredictionGuard). */
export const guardGrammar = `grammar T;
start: optionalRule suffix starRule suffix plusRule suffix EOF;
optionalRule: ID argument?;
starRule: ID argument*;
plusRule: ID argument+;
argument: (LP | LB | LC) A (RP | RB | RC);
suffix: LP B RP | SEMI;
ID: 'i'; A: 'a'; B: 'b'; LP: '('; LB: '['; LC: '{'; RP: ')'; RB: ']'; RC: '}'; SEMI: ';';
WS: [ \\t\\r\\n]+ -> skip;
`;

/** A guarded star loop, whose error recovery must not change (TestPredictionGuard). */
export const guardRecoveryGrammar = `grammar T;
start: A item* A EOF;
item: A B C;
A: 'a'; B: 'b'; C: 'c'; D: 'd'; WS: [ \\t\\r\\n]+ -> skip;
`;

const guardCase = (name: string, grammar: string, input: string, errors: string): ITargetTestCase => {
    return {
        name,
        grammars: [{ name: "T.g4", content: grammar }],
        lexerName: "TLexer",
        parserName: "TParser",
        startRule: "start",
        input,
        output: "",
        errors,
    };
};

/** Parser tests for the prediction guards, taken from TestPredictionGuard. */
export const predictionGuardTestCases: ITargetTestCase[] = [
    guardCase("PredictionGuard-1", guardGrammar, "i;i;i(a);", ""),
    guardCase("PredictionGuard-2", guardGrammar, "i(a);i(a);i(a)(a);", ""),
    guardCase("PredictionGuard-3", guardGrammar, "i;i(a)(a);i(a);", ""),
    guardCase("PredictionGuard-4", guardGrammar, "i[a}(b)i{a](b)i(a)[a]{a};", ""),
    guardCase("PredictionGuard-5", guardGrammar, "i;i;i;", "line 1:5 mismatched input ';' expecting {'(', '[', '{'}\n"),
    guardCase("PredictionGuard-6", guardGrammar, "i(a;i;i(a);", "line 1:3 missing {')', ']', '}'} at ';'\n"),
    ...[
        ["aa", ""],
        ["aabca", ""],
        ["aaca", "line 1:2 no viable alternative at input 'ac'\n"],
        ["aabcaabc", "line 1:5 no viable alternative at input 'aa'\n"],
        ["ad", "line 1:1 mismatched input 'd' expecting 'a'\n"],
    ].map(([input, errors]) => {
        return guardCase(`PredictionGuardRecovery-${input}`, guardRecoveryGrammar, input, errors);
    }),
];

/** Parser tests with imported grammars, taken from TestCompositeGrammarExecution. */
export const compositeTestCases: ITargetTestCase[] = [
    {
        name: "ImportLeftRecursiveGrammar",
        grammars: [
            {
                name: "Java.g4",
                content: "grammar Java;\n" +
                    "e : '(' e ')'\n" +
                    "  | e '=' e\n" +
                    "  | ID\n" +
                    "  ;\n" +
                    "ID : [a-z]+ ;\n",
                library: true,
            },
            {
                name: "T.g4",
                content: "grammar T;\n" +
                    "import Java;\n" +
                    "s : e ;\n",
            },
        ],
        lexerName: "TLexer",
        parserName: "TParser",
        startRule: "s",
        input: "a=b",
        output: "",
        errors: "",
    },
    {
        name: "CircularGrammarInclusion",
        grammars: [
            {
                name: "G1.g4",
                content: "grammar G1;\n" +
                    "import  G2;\n" +
                    "r : 'R1';",
                library: true,
            },
            {
                name: "G2.g4",
                content: "grammar G2;\n" +
                    "import  G1;\n" +
                    "r : 'R2';",
            },
        ],
        lexerName: "G2Lexer",
        parserName: "G2Parser",
        startRule: "r",
        input: "R2",
        output: "",
        errors: "",
    },
];

const predicateCase = (name: string, predicates: string, predicateContext: TestPredicateEntries,
    output: string, errors: string, errorsByTarget?: Record<string, string>): ITargetTestCase => {
    return {
        name,
        grammars: [{ name: "P.g4", content: `grammar P;\ns : ${predicates} ;\nID : [a-z]+ ;\n` }],
        lexerName: "PLexer",
        parserName: "PParser",
        startRule: "s",
        input: "abc",
        output,
        errors,
        errorsByTarget,
        predicateSyntax: "expression",
        predicateContext: { parser: predicateContext },
    };
};

const lexerPredicateCase = (name: string, predicateContext: TestPredicateEntries, output: string,
    errors: string, skipTargets?: string[]): ITargetTestCase => {
    return {
        name,
        grammars: [{ name: "L.g4", content: "lexer grammar L;\nID : [a-z]+ {count > 0}? ;\n" }],
        lexerName: "L",
        input: "abc",
        output,
        errors,
        predicateSyntax: "expression",
        predicateContext: { lexer: predicateContext },
        skipTargets,
    };
};

/** Tests for expression predicates, taken from TestPredicateExpressions. */
export const predicateTestCases: ITargetTestCase[] = [
    predicateCase("Predicate-Values", "{10 / count > 1 and flag}? ID", { flag: true, count: 5 }, "", ""),
    predicateCase("Predicate-ValuesFail", "{10 / count > 1 and flag}? ID", { flag: false, count: 5 }, "",
        "line 1:0 rule s failed predicate: {10 / count > 1 and flag}?\n",
        { cpp: "line 1:0 rule s failed predicate: 10 / count > 1 and flag?\n" }),
    predicateCase("Predicate-MissingValue", "{flag}? ID", {}, "", "Predicate value \"flag\" is not set\n"),
    predicateCase("Predicate-DivisionByZero", "{10 / count > 1}? ID", { count: 0 }, "",
        "Division by zero in predicate\n"),
    predicateCase("Predicate-AllValuesRequired", "{flag or count > 0}? ID", { flag: true }, "",
        "Predicate value \"count\" is not set\n"),
    predicateCase("Predicate-Or", "{flag or count > 0}? ID", { flag: false, count: 1 }, "", ""),
    predicateCase("Predicate-Text", "{mode = \"fast\"}? ID", { mode: "fast" }, "", ""),
    predicateCase("Predicate-TextMismatch", "{mode = \"slow\"}? ID", { mode: "fast" }, "",
        "line 1:0 rule s failed predicate: {mode = \"slow\"}?\n",
        { cpp: "line 1:0 rule s failed predicate: mode = \"slow\"?\n" }),
    predicateCase("Predicate-Function", "{mode = \"fast\" and isReady(\"x\", 2)}? ID",
        { mode: "fast", isReady: { parameters: ["text", "number"], result: true } }, "isReady(x, 2)\n", ""),
    predicateCase("Predicate-FunctionWithoutArguments", "{title() = \"fast\"}? ID",
        { title: { parameters: [], result: "fast" } }, "title()\n", ""),
    predicateCase("Predicate-MissingFunction", "{isReady(\"x\", 2)}? ID", {}, "",
        "Predicate function \"isReady\" is not set\n"),
    predicateCase("Predicate-Prediction", "{first()}? ID | {second()}? ID",
        { first: { parameters: [], result: false }, second: { parameters: [], result: true } },
        "first()\nsecond()\nsecond()\n", ""),
    lexerPredicateCase("LexerPredicate", { count: 1 }, "[@0,0:2='abc',<1>,1:0]\n[@1,3:2='<EOF>',<-1>,1:3]\n", ""),
    lexerPredicateCase("LexerPredicate-False", { count: 0 }, "[@0,3:2='<EOF>',<-1>,1:3]\n",
        "line 1:0 token recognition error at: 'abc'\n"),
    // The Go lexer runtime recovers from panics in its safeMatch, but handles only recognition exceptions. A panicking
    // predicate is swallowed and the lexer retries at the same position until it runs out of memory.
    lexerPredicateCase("LexerPredicate-MissingValue", {}, "", "Predicate value \"count\" is not set\n", ["go"]),
];

export const targetTestCases: ITargetTestCase[] = [
    ...lexerTestCases,
    ...parserTestCases,
    ...predictionGuardTestCases,
    ...compositeTestCases,
    ...predicateTestCases,
];

/**
 * Renders the test driver of a target for the given test case.
 *
 * @param generator The generator of the target.
 * @param testCase The test case to render the driver for.
 *
 * @returns The source code of the driver.
 */
export const renderTestDriver = (generator: ITargetGenerator, testCase: ITargetTestCase): string => {
    return generator.renderTestFile({
        grammarName: testCase.parserName?.replace(/Parser$/, "") ?? testCase.lexerName,
        lexerName: testCase.lexerName,
        parserName: testCase.parserName,
        parserStartRuleName: testCase.startRule,
        showDiagnosticErrors: false,
        traceATN: false,
        profile: false,
        showDFA: false,
        useListener: false,
        useVisitor: false,
        predictionMode: "LL",
        buildParseTree: true,
        predicateContext: testCase.predicateContext,
    });
};
