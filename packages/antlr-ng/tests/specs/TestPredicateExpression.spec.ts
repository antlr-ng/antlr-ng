/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { ANTLRv4Parser } from "../../src/generated/ANTLRv4Parser.js";
import type { PredicateExpressionNode } from "../../src/analysis/PredicateExpressionNode.js";
import { PredicateBinaryExpression } from "../../src/analysis/PredicateBinaryExpression.js";
import { PredicateBooleanLiteral } from "../../src/analysis/PredicateBooleanLiteral.js";
import { PredicateExpressionIsland } from "../../src/analysis/PredicateExpressionIsland.js";
import { PredicateFunctionCall } from "../../src/analysis/PredicateFunctionCall.js";
import { PredicateNumberLiteral } from "../../src/analysis/PredicateNumberLiteral.js";
import { PredicateTextLiteral } from "../../src/analysis/PredicateTextLiteral.js";
import { PredicateUnaryExpression } from "../../src/analysis/PredicateUnaryExpression.js";
import { PredicateVariableRef } from "../../src/analysis/PredicateVariableRef.js";
import { IssueCode } from "../../src/tool/Issues.js";
import { Grammar } from "../../src/tool/index.js";

const toTree = (node: PredicateExpressionNode | undefined): string => {
    if (node === undefined) {
        return "?";
    }

    if (node instanceof PredicateNumberLiteral) {
        return node.text;
    }

    if (node instanceof PredicateBooleanLiteral) {
        return node.value ? "true" : "false";
    }

    if (node instanceof PredicateTextLiteral) {
        return `text(${JSON.stringify(node.value)})`;
    }

    if (node instanceof PredicateVariableRef) {
        return node.name;
    }

    if (node instanceof PredicateFunctionCall) {
        const argumentsTree = node.arguments.map((argument) => {
            return ` ${toTree(argument)}`;
        }).join("");

        return `(call ${node.name}${argumentsTree})`;
    }

    if (node instanceof PredicateUnaryExpression) {
        return `(${node.operator} ${toTree(node.operand)})`;
    }

    if (node instanceof PredicateBinaryExpression) {
        return `(${node.operator} ${toTree(node.left)} ${toTree(node.right)})`;
    }

    return "?";
};

describe("TestPredicateExpression", () => {
    it.each([
        ["42", "42"],
        ["01", "01"],
        ["true", "true"],
        ["false", "false"],
        ["π", "π"],
        ["_value", "_value"],
        ["1 + 2 * 3", "(add 1 (multiply 2 3))"],
        ["(1 + 2) * 3", "(multiply (add 1 2) 3)"],
        ["10 - 5 - 2", "(subtract (subtract 10 5) 2)"],
        ["20 / 5 / 2", "(divide (divide 20 5) 2)"],
        ["-a + 1", "(add (minus a) 1)"],
        ["a = 1 and b < 2 or c >= 3",
            "(or (and (equal a 1) (less b 2)) (greaterEqual c 3))"],
        ["not a = 1", "(not (equal a 1))"],
        ["not (a = 1 or b = 2)", "(not (or (equal a 1) (equal b 2)))"],
        ["a = 1 ∧ b ≤ 2", "(and (equal a 1) (lessEqual b 2))"],
        ["a ≠ 1 ∨ b = 2", "(or (notEqual a 1) (equal b 2))"],
        ["a = 1 ∧ b < 2", "(and (equal a 1) (less b 2))"],
        ["true and not false", "(and true (not false))"],
        ['"hello"', 'text("hello")'],
        ['""', 'text("")'],
        [String.raw`"a\nb\tc\\d\"e\r\f\b"`, String.raw`text("a\nb\tc\\d\"e\r\f\b")`],
        ['"π😀"', 'text("π😀")'],
        ['"x" = "y"', '(equal text("x") text("y"))'],
        ["f()", "(call f)"],
        ["f(1)", "(call f 1)"],
        ["f(1, 2 + 3)", "(call f 1 (add 2 3))"],
        ['f(g(1), "x")', '(call f (call g 1) text("x"))'],
        ["f (1)", "(call f 1)"],
        ["f(a = 1)", "(call f (equal a 1))"],
        ['f("a") and not "b" = "c"', '(and (call f text("a")) (not (equal text("b") text("c"))))'],
    ])("parses %s", (text, expected) => {
        const result = PredicateExpressionIsland.parse(text);

        expect(result.errors).toEqual([]);
        expect(toTree(result.expression)).toBe(expected);
    });

    it.each([
        ["a = 1", undefined],
        ["a <> 1", "ascii"],
        ["a and b = 1", "ascii"],
        ["a ≠ 1", "unicode"],
        ["a ∧ b = 1", "unicode"],
        ["a ≤ 1 ∨ b ≥ 2", "unicode"],
    ])("detects operator style for %s", (text, expected) => {
        const result = PredicateExpressionIsland.parse(text);

        expect(result.errors).toEqual([]);
        expect(result.operatorStyle).toBe(expected);
    });

    it.each([
        ["a = 1 and b ≤ 2", "≤", 12],
        ["a = 1 ∧ b = 2 or c = 3", "or", 14],
        ["a <> 1 ∨ b = 2", "∨", 7],
        ["a <= 1 ∧ b = 2", "∧", 7],
    ])("rejects mixed operator sets in %s", (text, _operator, column) => {
        const result = PredicateExpressionIsland.parse(text);

        expect(result.errors).toHaveLength(1);
        expect(result.errors[0].code).toBe(IssueCode.PredicateOperatorSetMixed);
        expect(result.errors[0].line).toBe(1);
        expect(result.errors[0].column).toBe(column);
    });

    it.each([
        "",
        "a =",
        "a < b < c",
        "a and",
        "1 +",
        "(a = 1",
        "a & b",
        "a // b",
        "a = 1 and b = 2 AND c = 3",
        '"abc',
        String.raw`"a\'b"`,
        String.raw`"a\u0041b"`,
        '"a\nb"',
        "f(1,)",
        "f(1",
        "f(,1)",
        "f(1 2)",
        "and(1)",
        "true(1)",
    ])("reports a syntax error for %s", (text) => {
        const result = PredicateExpressionIsland.parse(text);

        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors.every((error) => {
            return error.code === IssueCode.PredicateExpressionSyntaxError;
        })).toBe(true);
        expect(result.expression).toBeUndefined();
    });

    it("maps error positions to the grammar position", () => {
        const result = PredicateExpressionIsland.parse("1 +", { line: 10, column: 4 });

        expect(result.errors).toHaveLength(1);
        expect(result.errors[0].line).toBe(10);
        expect(result.errors[0].column).toBe(7);
    });

    it("maps multiline error positions to the grammar position", () => {
        const result = PredicateExpressionIsland.parse("1 +\n* 2", { line: 5, column: 8 });

        expect(result.errors).toHaveLength(1);
        expect(result.errors[0].line).toBe(6);
        expect(result.errors[0].column).toBe(0);
    });

    it("reports lexer errors", () => {
        const result = PredicateExpressionIsland.parse("@");

        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors.every((error) => {
            return error.code === IssueCode.PredicateExpressionSyntaxError;
        })).toBe(true);
    });

    it("decodes text literal escape sequences", () => {
        const result = PredicateExpressionIsland.parse(String.raw`"a\nb\tc\\d\"e\r\f\b"`);

        expect(result.errors).toEqual([]);
        expect(result.expression).toBeInstanceOf(PredicateTextLiteral);
        expect((result.expression as PredicateTextLiteral).value).toBe("a\nb\tc\\d\"e\r\f\b");
    });

    it("reports invalid text literal escapes at the absolute grammar position", () => {
        const result = PredicateExpressionIsland.parse(String.raw`"a\u0041"`, { line: 10, column: 4 });

        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors.every((error) => {
            return error.code === IssueCode.PredicateExpressionSyntaxError;
        })).toBe(true);
        expect(result.errors[0].line).toBe(10);
        expect(result.errors[0].column).toBeGreaterThanOrEqual(4);
        expect(result.expression).toBeUndefined();
    });

    it("reports function call syntax errors at the absolute grammar position", () => {
        const result = PredicateExpressionIsland.parse("f(1,", { line: 10, column: 4 });

        expect(result.errors).toHaveLength(1);
        expect(result.errors[0].line).toBe(10);
        expect(result.errors[0].column).toBeGreaterThanOrEqual(4);
        expect(result.expression).toBeUndefined();
    });

    it("passes text literals with grammar syntax characters through the grammar lexer", () => {
        const g = new Grammar('grammar T;\na : {name = "{}?\' and \\"]"}? A ;\nA : \'a\' ;\n');
        const predicates = g.ast.getNodesWithType(ANTLRv4Parser.SEMPRED);

        expect(predicates).toHaveLength(1);
        const predicateText = predicates[0].getText();
        const expressionText = predicateText.substring(1, predicateText.length - 2);
        const result = PredicateExpressionIsland.parse(expressionText);

        expect(result.errors).toEqual([]);
        expect(result.expression).toBeInstanceOf(PredicateBinaryExpression);
        const comparison = result.expression as PredicateBinaryExpression;
        expect(comparison.operator).toBe("equal");
        expect(comparison.left).toBeInstanceOf(PredicateVariableRef);
        expect((comparison.left as PredicateVariableRef).name).toBe("name");
        expect(comparison.right).toBeInstanceOf(PredicateTextLiteral);
        expect((comparison.right as PredicateTextLiteral).value).toBe('{}?\' and "]');
    });
});
