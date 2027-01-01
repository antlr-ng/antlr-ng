/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { CodeGenerator } from "../../src/codegen/CodeGenerator.js";
import { OutputModelController } from "../../src/codegen/OutputModelController.js";
import { ParserFactory } from "../../src/codegen/ParserFactory.js";
import type { LexerFile } from "../../src/codegen/model/LexerFile.js";
import type { Parser } from "../../src/codegen/model/Parser.js";
import type { ParserFile } from "../../src/codegen/model/ParserFile.js";
import { PredicateBinaryExpression } from "../../src/codegen/model/PredicateBinaryExpression.js";
import { PredicateBooleanLiteral } from "../../src/codegen/model/PredicateBooleanLiteral.js";
import { PredicateExpressionNode } from "../../src/codegen/model/PredicateExpression.js";
import { PredicateFunction } from "../../src/codegen/model/PredicateFunction.js";
import { PredicateFunctionCall } from "../../src/codegen/model/PredicateFunctionCall.js";
import { PredicateNumberLiteral } from "../../src/codegen/model/PredicateNumberLiteral.js";
import { PredicateTextLiteral } from "../../src/codegen/model/PredicateTextLiteral.js";
import { PredicateUnaryExpression } from "../../src/codegen/model/PredicateUnaryExpression.js";
import { PredicateVariableRef } from "../../src/codegen/model/PredicateVariableRef.js";
import { PrecedencePredicate } from "../../src/codegen/model/PrecedencePredicate.js";
import { SemPred } from "../../src/codegen/model/SemPred.js";
import { OutputModelObjects } from "../../src/index.js";
import { defineConfig, type IGenerationOptions, type PredicateSyntax } from "../../src/config/config.js";
import { Grammar } from "../../src/tool/index.js";
import { TestTargetGenerator } from "../support/TestTargetGenerator.js";

const testGenerator = new TestTargetGenerator(false);
testGenerator.setUp();

const createOptions = (predicateSyntax?: PredicateSyntax): IGenerationOptions => {
    return defineConfig({
        grammarFiles: [],
        generationOptions: { outputDirectory: "/tmp", predicateSyntax },
    }).generationOptions;
};

const processGrammar = (grammar: string, predicateSyntax?: PredicateSyntax): Grammar => {
    const g = new Grammar(grammar);
    g.fileName = "T.g4";
    g.tool.process({
        g,
        configuration: defineConfig({
            grammarFiles: [],
            generationOptions: { outputDirectory: "/tmp", predicateSyntax },
        }),
        genCode: false,
    });
    expect(g.tool.getNumErrors()).toBe(0);

    return g;
};

const createController = (g: Grammar): OutputModelController => {
    const options = createOptions();
    const gen = new CodeGenerator({ grammar: g, targetGenerator: testGenerator, generationOptions: options });
    const factory = new ParserFactory({ gen, grammar: g });
    const controller = new OutputModelController({ factory, errorManager: g.tool.errorManager, grammar: g });
    factory.controller = controller;

    return controller;
};

const buildParserModel = (g: Grammar): ParserFile => {
    const options = createOptions();

    return createController(g).buildParserOutputModel(false, options);
};

const buildLexerModel = (g: Grammar): LexerFile => {
    return createController(g).buildLexerOutputModel(false);
};

const collectSemPreds = (value: unknown): SemPred[] => {
    const result = new Array<SemPred>();
    const seen = new Set<unknown>();
    const walk = (node: unknown): void => {
        if (!node || typeof node !== "object" || seen.has(node)) {
            return;
        }

        seen.add(node);
        if (node instanceof SemPred) {
            result.push(node);
        }

        if (Array.isArray(node)) {
            for (const item of node) {
                walk(item);
            }

            return;
        }

        const container = node as { ops?: unknown; alts?: unknown; preamble?: unknown; };
        walk(container.ops);
        walk(container.alts);
        walk(container.preamble);
    };

    walk(value);

    return result;
};

const getRuleSemPreds = (parser: Parser, ruleName: string): SemPred[] => {
    const func = parser.sempredFuncs.get(parser.rules.find((rule) => {
        return rule.name === ruleName;
    })!);

    return func ? [...func.actions.values()] : [];
};

describe("Predicate output model", () => {
    it("builds the predicate context from the inferred variables", () => {
        const g = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {flag}? A | {count >= 1}? B ;\n");
        const parser = buildParserModel(g).parser;

        expect(parser.predicateContext).toBeDefined();
        expect(parser.predicateContext!.variables.map((variable) => {
            return [variable.name, variable.type];
        })).toEqual([
            ["flag", "boolean"],
            ["count", "number"],
        ]);
    });

    it("builds all expression node types", () => {
        const g = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B, C }\n" +
            "a : {not flag}? A\n" +
            "  | {flag and count + 1 >= 2}? B\n" +
            "  | {true or -1 < 0}? C\n" +
            "  ;\n");
        const parser = buildParserModel(g).parser;
        const sempredFuncPredicates = getRuleSemPreds(parser, "a");
        const inlinePredicates = parser.funcs.flatMap((func) => {
            return collectSemPreds(func.code);
        });
        expect(inlinePredicates).toHaveLength(3);
        expect(inlinePredicates.every((predicate) => {
            return predicate.expression !== undefined;
        })).toBe(true);

        const expressions = sempredFuncPredicates.map((predicate) => {
            return predicate.expression;
        });
        expect(expressions).toHaveLength(3);

        const negation = expressions[0];
        expect(negation).toBeInstanceOf(PredicateUnaryExpression);
        expect((negation as PredicateUnaryExpression).operator).toBe("not");
        expect((negation as PredicateUnaryExpression).operand).toBeInstanceOf(PredicateVariableRef);
        expect(((negation as PredicateUnaryExpression).operand as PredicateVariableRef).type).toBe("boolean");

        const conjunction = expressions[1] as PredicateBinaryExpression;
        expect(conjunction).toBeInstanceOf(PredicateBinaryExpression);
        expect(conjunction.operator).toBe("and");
        expect(conjunction.left).toBeInstanceOf(PredicateVariableRef);
        expect((conjunction.left as PredicateVariableRef).name).toBe("flag");

        const comparison = conjunction.right as PredicateBinaryExpression;
        expect(comparison).toBeInstanceOf(PredicateBinaryExpression);
        expect(comparison.operator).toBe("greaterEqual");

        const sum = comparison.left as PredicateBinaryExpression;
        expect(sum.operator).toBe("add");
        expect(sum.left).toBeInstanceOf(PredicateVariableRef);
        expect((sum.left as PredicateVariableRef).type).toBe("number");
        expect(sum.right).toBeInstanceOf(PredicateNumberLiteral);
        expect((sum.right as PredicateNumberLiteral).text).toBe("1");
        expect(comparison.right).toBeInstanceOf(PredicateNumberLiteral);

        const disjunction = expressions[2] as PredicateBinaryExpression;
        expect(disjunction).toBeInstanceOf(PredicateBinaryExpression);
        expect(disjunction.operator).toBe("or");
        expect(disjunction.left).toBeInstanceOf(PredicateBooleanLiteral);
        expect((disjunction.left as PredicateBooleanLiteral).value).toBe(true);

        const less = disjunction.right as PredicateBinaryExpression;
        expect(less.operator).toBe("less");
        expect(less.left).toBeInstanceOf(PredicateUnaryExpression);
        expect((less.left as PredicateUnaryExpression).operator).toBe("minus");
        expect((less.left as PredicateUnaryExpression).operand).toBeInstanceOf(PredicateNumberLiteral);
        expect(less.right).toBeInstanceOf(PredicateNumberLiteral);
    });

    it("creates no predicate context without expression predicates", () => {
        const g = processGrammar("parser grammar P;\ntokens { A }\na : A ;\n");

        expect(buildParserModel(g).parser.predicateContext).toBeUndefined();
    });

    it("creates a predicate context for the lexer and parser separately", () => {
        const g = processGrammar(
            "grammar S;\n" +
            "a : {flag}? A ;\n" +
            "A : 'a' {count >= 1}? ;\n");
        const parser = buildParserModel(g).parser;
        const lexer = buildLexerModel(g.implicitLexer!).lexer;

        expect(parser.predicateContext!.variables.map((variable) => {
            return [variable.name, variable.type];
        })).toEqual([["flag", "boolean"]]);
        expect(lexer.predicateContext!.variables.map((variable) => {
            return [variable.name, variable.type];
        })).toEqual([["count", "number"]]);
    });

    it("keeps legacy action chunks in legacy mode", () => {
        const g = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {this.flag}? A ;\n", "legacy");
        const parser = buildParserModel(g).parser;
        const predicates = getRuleSemPreds(parser, "a");

        expect(parser.predicateContext).toBeUndefined();
        expect(predicates).toHaveLength(1);
        expect(predicates[0]).toBeInstanceOf(SemPred);
        expect(predicates[0].expression).toBeUndefined();
        expect(predicates[0].chunks.length).toBeGreaterThan(0);
    });

    it("uses precedence predicate nodes for left-recursive rules", () => {
        const g = processGrammar(
            "grammar P;\n" +
            "s : e ;\n" +
            "e : e '*' e | ID ;\n" +
            "ID : [a-z]+ ;\n");
        const parser = buildParserModel(g).parser;
        const sempredFuncPredicates = getRuleSemPreds(parser, "e");
        const inlinePredicates = parser.funcs.flatMap((func) => {
            return collectSemPreds(func.code);
        });

        expect(sempredFuncPredicates).toHaveLength(1);
        expect(sempredFuncPredicates[0].expression).toBeInstanceOf(PrecedencePredicate);
        expect((sempredFuncPredicates[0].expression as PrecedencePredicate).precedence).toBe(2);
        expect(sempredFuncPredicates[0].chunks).toHaveLength(0);
        expect(inlinePredicates.some((predicate) => {
            return predicate.expression instanceof PrecedencePredicate
                && predicate.expression.precedence === 2;
        })).toBe(true);
    });

    it("builds text literals and text equality operators", () => {
        const g = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {mode = \"fast\"}? A\n" +
            "  | {label <> \"slow\"}? B\n" +
            "  ;\n");
        const parser = buildParserModel(g).parser;
        const predicates = getRuleSemPreds(parser, "a");
        const equal = predicates[0].expression as PredicateBinaryExpression;

        expect(equal).toBeInstanceOf(PredicateBinaryExpression);
        expect(equal.operator).toBe("textEqual");
        expect(equal.left).toBeInstanceOf(PredicateVariableRef);
        expect((equal.left as PredicateVariableRef).type).toBe("text");
        expect(equal.right).toBeInstanceOf(PredicateTextLiteral);
        expect((equal.right as PredicateTextLiteral).value).toBe("fast");

        const notEqual = predicates[1].expression as PredicateBinaryExpression;
        expect(notEqual).toBeInstanceOf(PredicateBinaryExpression);
        expect(notEqual.operator).toBe("textNotEqual");
        expect(notEqual.right).toBeInstanceOf(PredicateTextLiteral);
        expect((notEqual.right as PredicateTextLiteral).value).toBe("slow");
    });

    it("builds function calls and lists context members in order of first use", () => {
        const g = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B, C }\n" +
            "a : {flag}? A\n" +
            "  | {isReady(\"x\", 2)}? B\n" +
            "  | {check(flag)}? C\n" +
            "  ;\n");
        const parser = buildParserModel(g).parser;

        expect(parser.predicateContext!.variables.map((variable) => {
            return [variable.name, variable.type];
        })).toEqual([["flag", "boolean"]]);
        expect(parser.predicateContext!.functions.map((fn) => {
            return [fn.name, fn.parameters, fn.returnType];
        })).toEqual([
            ["isReady", ["text", "number"], "boolean"],
            ["check", ["boolean"], "boolean"],
        ]);

        const predicates = getRuleSemPreds(parser, "a");
        const call = predicates[1].expression as PredicateFunctionCall;
        expect(call).toBeInstanceOf(PredicateFunctionCall);
        expect(call.name).toBe("isReady");
        expect(call.type).toBe("boolean");
        expect(call.arguments).toHaveLength(2);
        expect(call.arguments[0]).toBeInstanceOf(PredicateTextLiteral);
        expect((call.arguments[0] as PredicateTextLiteral).value).toBe("x");
        expect(call.arguments[1]).toBeInstanceOf(PredicateNumberLiteral);
        expect((call.arguments[1] as PredicateNumberLiteral).text).toBe("2");
    });

    it("exports the predicate model through OutputModelObjects", () => {
        const type: OutputModelObjects.PredicateType = "boolean";
        const operator: OutputModelObjects.PredicateBinaryOperator = "textEqual";
        expect(type).toBe("boolean");
        expect(operator).toBe("textEqual");
        expect(OutputModelObjects.PredicateContext).toBeDefined();
        expect(OutputModelObjects.PredicateVariable).toBeDefined();
        expect(OutputModelObjects.PredicateExpressionNode).toBe(PredicateExpressionNode);
        expect(OutputModelObjects.PredicateNumberLiteral).toBeDefined();
        expect(OutputModelObjects.PredicateBooleanLiteral).toBeDefined();
        expect(OutputModelObjects.PredicateTextLiteral).toBe(PredicateTextLiteral);
        expect(OutputModelObjects.PredicateVariableRef).toBeDefined();
        expect(OutputModelObjects.PredicateFunctionCall).toBe(PredicateFunctionCall);
        expect(OutputModelObjects.PredicateFunction).toBe(PredicateFunction);
        expect(OutputModelObjects.PredicateUnaryExpression).toBeDefined();
        expect(OutputModelObjects.PredicateBinaryExpression).toBeDefined();
        expect(OutputModelObjects.PrecedencePredicate).toBeDefined();
        expect(OutputModelObjects.SemPred).toBe(SemPred);
    });
});
