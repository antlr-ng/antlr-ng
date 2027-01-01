/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { PredicateTransition } from "antlr4ng";

import { PredicateBinaryExpression } from "../../src/analysis/PredicateBinaryExpression.js";
import { defineConfig, type PredicateSyntax } from "../../src/config/config.js";
import { MemoryFileSystem } from "../../src/support/MemoryFileSystem.js";
import { Tool, type IAnalysisResult } from "../../src/Tool.js";
import { IssueCode } from "../../src/tool/Issues.js";
import { LeftRecursiveRule } from "../../src/tool/LeftRecursiveRule.js";
import { PrecedencePredicateAST } from "../../src/tool/ast/PrecedencePredicateAST.js";
import { Grammar } from "../../src/tool/index.js";
import { ErrorQueue } from "../support/ErrorQueue.js";

const processGrammar = (grammar: string, predicateSyntax?: PredicateSyntax): { g: Grammar; queue: ErrorQueue } => {
    const g = new Grammar(grammar);
    g.fileName = "T.g4";
    const queue = new ErrorQueue(g.tool.errorManager);
    g.tool.errorManager.addListener(queue);

    const configuration = defineConfig({
        grammarFiles: [],
        generationOptions: { outputDirectory: "/tmp", predicateSyntax },
    });
    g.tool.process({ g, configuration, genCode: false });

    return { g, queue };
};

const analyzeFiles = (files: Record<string, string>, grammarFiles?: string[]): IAnalysisResult => {
    const fileSystem = new MemoryFileSystem();
    fileSystem.mkdirSync("/project", { recursive: true });
    for (const [name, content] of Object.entries(files)) {
        fileSystem.writeFileSync(`/project/${name}`, content);
    }

    const tool = new Tool(fileSystem);

    return tool.analyze(defineConfig({
        grammarFiles: grammarFiles ?? Object.keys(files).map((name) => { return `/project/${name}`; }),
    }));
};

describe("Predicate semantics", () => {
    it("infers variable types and collects them", () => {
        const { g, queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {flag}? A\n" +
            "  | {serverVersion >= 80000 and count + 1 = 2}? B\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(0);

        const semantics = g.predicateSemantics!;
        expect(semantics.expressions.size).toBe(2);
        expect([...semantics.variables.entries()]).toEqual([
            ["flag", "boolean"],
            ["serverVersion", "number"],
            ["count", "number"],
        ]);

        for (const info of semantics.expressions.values()) {
            expect(info.type).toBe("boolean");
        }
    });

    it("reports conflicting variable types in one recognizer scope", () => {
        const { queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {flag}? A\n" +
            "  | {flag >= 1}? B\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(1);
        const issue = queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateTypeConflict);
        expect(issue.line).toBe(4);
        expect(issue.column).toBe(5);
        expect(issue.message).toBe("predicate variable flag is used as both boolean and number");
    });

    it("reports type mismatches at operator positions", () => {
        const { queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {1 + 2}? A ;\n");

        expect(queue.errors).toHaveLength(1);
        const issue = queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateTypeMismatch);
        expect(issue.line).toBe(3);
        expect(issue.column).toBe(7);
        expect(issue.message).toBe("predicate expression requires boolean, but found number");
    });

    it("reports syntax errors with absolute grammar positions", () => {
        const { queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {1 2}? A ;\n");

        expect(queue.errors).toHaveLength(1);
        const issue = queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateExpressionSyntaxError);
        expect(issue.line).toBe(3);
        expect(issue.column).toBe(7);
        expect(issue.message).toContain("invalid predicate expression:");
    });

    it("reports mixed operator sets with absolute grammar positions", () => {
        const { queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {x = 1 and y ≥ 2}? A ;\n");

        expect(queue.errors).toHaveLength(1);
        const issue = queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateOperatorSetMixed);
        expect(issue.line).toBe(3);
        expect(issue.column).toBe(17);
        expect(issue.message).toBe("predicate expression mixes ASCII and Unicode operators");
    });

    it("keeps lexer and parser predicate scopes separate", () => {
        const { g, queue } = processGrammar(
            "grammar S;\n" +
            "a : {flag}? A ;\n" +
            "A : 'a' {flag >= 1}? ;\n");

        expect(queue.errors).toHaveLength(0);
        expect(g.predicateSemantics!.variables.get("flag")).toBe("boolean");
        expect(g.implicitLexer!.predicateSemantics!.variables.get("flag")).toBe("number");
    });

    it("skips expression predicates in the action pipeline", () => {
        const { g, queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {flag}? A ;\n");

        expect(queue.errors).toHaveLength(0);
        const predicate = [...g.predicateSemantics!.expressions.keys()][0];
        expect(predicate.chunks).toBeUndefined();
    });

    it("creates context-independent predicate transitions in expression mode", () => {
        const { g, queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {flag}? A ;\n");

        expect(queue.errors).toHaveLength(0);
        const transitions = g.atn.states.flatMap((state) => {
            return state?.transitions ?? [];
        });
        const predicateTransition = transitions.find((transition) => {
            return transition instanceof PredicateTransition;
        });
        expect(predicateTransition).toBeInstanceOf(PredicateTransition);
        expect(predicateTransition?.isCtxDependent).toBe(false);
    });

    it("keeps legacy predicate handling opt-in", () => {
        const grammar =
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {this.flag}? A ;\n";

        const expression = processGrammar(grammar);
        expect(expression.queue.errors[0].code).toBe(IssueCode.PredicateExpressionSyntaxError);

        const legacy = processGrammar(grammar, "legacy");
        expect(legacy.queue.errors).toHaveLength(0);
        expect(legacy.g.predicateSemantics).toBeUndefined();
    });

    it("creates structured precedence predicates for left-recursive rules", () => {
        const { g, queue } = processGrammar(
            "grammar P;\n" +
            "e : e '*' e | ID ;\n" +
            "ID : [a-z]+ ;\n");

        expect(queue.errors).toHaveLength(0);
        const rule = g.getRule("e")!;
        expect(rule).toBeInstanceOf(LeftRecursiveRule);
        const leftRecursiveRule = rule as LeftRecursiveRule;
        const alt = [...leftRecursiveRule.recOpAlts.values()][0].altAST!;
        expect(alt.children[0]).toBeInstanceOf(PrecedencePredicateAST);
        expect((alt.children[0] as PrecedencePredicateAST).precedence).toBe(2);
        expect(g.predicateSemantics!.expressions.size).toBe(0);
        expect(g.ast.toStringTree()).not.toContain("precpred");
        expect(g.ast.toStringTree()).toContain("{precedence}");
    });

    it("analyzes predicates from imported grammars in the root scope", () => {
        const result = analyzeFiles({
            "Root.g4": "parser grammar Root;\n" +
                "import Delegate;\n" +
                "tokens { A }\n" +
                "s : {flag}? A ;\n",
            "Delegate.g4": "parser grammar Delegate;\n" +
                "a : {count >= 1}? A ;\n",
        }, ["/project/Root.g4"]);

        expect(result.issues).toHaveLength(0);
        const root = result.grammars.find((grammar) => {
            return grammar.name === "Root";
        })!;
        expect(root.predicateSemantics!.variables.get("flag")).toBe("boolean");
        expect(root.predicateSemantics!.variables.get("count")).toBe("number");
    });

    it("infers text types and records the operand type of equality comparisons", () => {
        const { g, queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {mode = \"fast\"}? A\n" +
            "  | {label <> \"slow\"}? B\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(0);
        const semantics = g.predicateSemantics!;
        expect(semantics.expressions.size).toBe(2);
        expect([...semantics.variables.entries()]).toEqual([
            ["mode", "text"],
            ["label", "text"],
        ]);
        const expressions = [...semantics.expressions.values()].map((info) => {
            return info.expression;
        });
        expect(expressions[0]).toBeInstanceOf(PredicateBinaryExpression);
        expect((expressions[0] as PredicateBinaryExpression).operandType).toBe("text");
        expect((expressions[1] as PredicateBinaryExpression).operandType).toBe("text");
    });

    it("infers equality operands from later evidence", () => {
        const { g, queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {left = right}? A\n" +
            "  | {right = \"value\"}? B\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(0);
        const semantics = g.predicateSemantics!;
        expect([...semantics.variables.entries()]).toEqual([
            ["left", "text"],
            ["right", "text"],
        ]);
        const expressions = [...semantics.expressions.values()].map((info) => {
            return info.expression;
        });
        expect((expressions[0] as PredicateBinaryExpression).operandType).toBe("text");
        expect((expressions[1] as PredicateBinaryExpression).operandType).toBe("text");
    });

    it("defaults equality operands without text evidence to number", () => {
        const { g, queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {left = right}? A ;\n");

        expect(queue.errors).toHaveLength(0);
        const semantics = g.predicateSemantics!;
        expect([...semantics.variables.entries()]).toEqual([
            ["left", "number"],
            ["right", "number"],
        ]);
        const expression = [...semantics.expressions.values()][0].expression;
        expect((expression as PredicateBinaryExpression).operandType).toBe("number");
    });

    it("rejects ordering comparisons and arithmetic on text", () => {
        const ordering = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {\"a\" < \"b\"}? A ;\n");

        expect(ordering.queue.errors).toHaveLength(2);
        for (const issue of ordering.queue.errors) {
            expect(issue.code).toBe(IssueCode.PredicateTypeMismatch);
            expect(issue.message).toBe("predicate expression requires number, but found text");
        }
        expect(ordering.queue.errors.map((issue) => {
            return issue.column;
        })).toEqual([5, 11]);

        const arithmetic = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {\"a\" + \"b\"}? A ;\n");

        expect(arithmetic.queue.errors).toHaveLength(3);
        expect(arithmetic.queue.errors[0].message)
            .toBe("predicate expression requires boolean, but found number");
        expect(arithmetic.queue.errors[0].column).toBe(9);
        expect(arithmetic.queue.errors[1].message)
            .toBe("predicate expression requires number, but found text");
        expect(arithmetic.queue.errors[2].message)
            .toBe("predicate expression requires number, but found text");
    });

    it("rejects mixing number and text in equality comparisons", () => {
        const variable = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {value = 1}? A\n" +
            "  | {value = \"x\"}? B\n" +
            "  ;\n");

        expect(variable.queue.errors).toHaveLength(1);
        const conflict = variable.queue.errors[0];
        expect(conflict.code).toBe(IssueCode.PredicateTypeConflict);
        expect(conflict.line).toBe(4);
        expect(conflict.column).toBe(5);
        expect(conflict.message).toBe("predicate variable value is used as both number and text");

        const literal = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {1 = \"x\"}? A ;\n");

        expect(literal.queue.errors).toHaveLength(1);
        const mismatch = literal.queue.errors[0];
        expect(mismatch.code).toBe(IssueCode.PredicateTypeMismatch);
        expect(mismatch.line).toBe(3);
        expect(mismatch.column).toBe(9);
        expect(mismatch.message).toBe("predicate expression requires number, but found text");
    });

    it("reports boolean operands of equality comparisons as type mismatches", () => {
        const literals = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {true = false}? A ;\n");

        expect(literals.queue.errors).toHaveLength(2);
        for (const issue of literals.queue.errors) {
            expect(issue.code).toBe(IssueCode.PredicateTypeMismatch);
            expect(issue.message).toBe("predicate expression requires number or text, but found boolean");
        }
        expect(literals.queue.errors.map((issue) => {
            return issue.column;
        })).toEqual([5, 12]);

        const functions = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {isValid()}? A\n" +
            "  | {first() = isValid()}? B\n" +
            "  ;\n");

        expect(functions.queue.errors).toHaveLength(2);
        for (const issue of functions.queue.errors) {
            expect(issue.code).toBe(IssueCode.PredicateTypeMismatch);
            expect(issue.message).toBe("predicate expression requires number or text, but found boolean");
        }
        expect(functions.queue.errors.map((issue) => {
            return issue.column;
        })).toEqual([5, 15]);
    });

    it("infers function signatures with text parameters and return values", () => {
        const { g, queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B, C }\n" +
            "a : {isReady(\"x\", 2)}? A\n" +
            "  | {name = \"y\"}? B\n" +
            "  | {title() = \"z\"}? C\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(0);
        const semantics = g.predicateSemantics!;
        expect([...semantics.variables.entries()]).toEqual([["name", "text"]]);
        expect([...semantics.functions.entries()]).toEqual([
            ["isReady", { parameters: ["text", "number"], returnType: "boolean" }],
            ["title", { parameters: [], returnType: "text" }],
        ]);
        const equality = [...semantics.expressions.values()][2].expression;
        expect((equality as PredicateBinaryExpression).operandType).toBe("text");
    });

    it("reports function return type conflicts", () => {
        const { queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {check()}? A\n" +
            "  | {check() > 1}? B\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(1);
        const issue = queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateFunctionReturnTypeConflict);
        expect(issue.line).toBe(4);
        expect(issue.column).toBe(5);
        expect(issue.message).toBe("predicate function check is used as both boolean and number");
    });

    it("reports function parameter type conflicts", () => {
        const { queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {isMode(1)}? A\n" +
            "  | {isMode(\"strict\")}? B\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(1);
        const issue = queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateFunctionParameterTypeConflict);
        expect(issue.line).toBe(4);
        expect(issue.column).toBe(12);
        expect(issue.message).toBe("predicate function isMode parameter 1 is used as both number and text");
    });

    it("reports function arity mismatches", () => {
        const { queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {check(1)}? A\n" +
            "  | {check(1, 2)}? B\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(1);
        const issue = queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateFunctionArityMismatch);
        expect(issue.line).toBe(4);
        expect(issue.column).toBe(5);
        expect(issue.message).toBe("predicate function check is called with 2 arguments, but previously with 1");
    });

    it("reports names used as both a variable and a function", () => {
        const { queue } = processGrammar(
            "parser grammar P;\n" +
            "tokens { A, B }\n" +
            "a : {flag}? A\n" +
            "  | {flag()}? B\n" +
            "  ;\n");

        expect(queue.errors).toHaveLength(1);
        const issue = queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateNameConflict);
        expect(issue.line).toBe(4);
        expect(issue.column).toBe(5);
        expect(issue.message).toBe("predicate name flag is used as both a variable and a function");
    });

    it("reports unresolved variable and function types", () => {
        const variable = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {check(count)}? A ;\n");

        expect(variable.queue.errors).toHaveLength(1);
        let issue = variable.queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateVariableTypeUnresolved);
        expect(issue.line).toBe(3);
        expect(issue.column).toBe(11);
        expect(issue.message).toBe("cannot infer the type of predicate variable count");

        const nested = processGrammar(
            "parser grammar P;\n" +
            "tokens { A }\n" +
            "a : {check(next())}? A ;\n");

        expect(nested.queue.errors).toHaveLength(1);
        issue = nested.queue.errors[0];
        expect(issue.code).toBe(IssueCode.PredicateFunctionReturnTypeUnresolved);
        expect(issue.line).toBe(3);
        expect(issue.column).toBe(11);
        expect(issue.message).toBe("cannot infer the return type of predicate function next");
    });

    it("keeps lexer and parser function and variable scopes separate", () => {
        const { g, queue } = processGrammar(
            "grammar S;\n" +
            "a : {check()}? A ;\n" +
            "A : 'a' {count = \"x\"}? {check() > 1}? ;\n");

        expect(queue.errors).toHaveLength(0);
        expect(g.predicateSemantics!.variables.size).toBe(0);
        expect(g.predicateSemantics!.functions.get("check")).toEqual({
            parameters: [], returnType: "boolean",
        });
        const lexerSemantics = g.implicitLexer!.predicateSemantics!;
        expect([...lexerSemantics.variables.entries()]).toEqual([["count", "text"]]);
        expect(lexerSemantics.functions.get("check")).toEqual({ parameters: [], returnType: "number" });
    });
});
