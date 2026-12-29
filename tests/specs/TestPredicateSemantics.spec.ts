/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { PredicateTransition } from "antlr4ng";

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
});
