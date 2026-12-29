/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import type { PredicateExpressionNode } from "../../src/analysis/PredicateExpressionNode.js";
import { PredicateBinaryExpression } from "../../src/analysis/PredicateBinaryExpression.js";
import { PredicateBooleanLiteral } from "../../src/analysis/PredicateBooleanLiteral.js";
import { PredicateExpressionIsland } from "../../src/analysis/PredicateExpressionIsland.js";
import { PredicateNumberLiteral } from "../../src/analysis/PredicateNumberLiteral.js";
import { PredicateUnaryExpression } from "../../src/analysis/PredicateUnaryExpression.js";
import { PredicateVariableRef } from "../../src/analysis/PredicateVariableRef.js";
import { IssueCode } from "../../src/tool/Issues.js";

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

    if (node instanceof PredicateVariableRef) {
        return node.name;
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
});
