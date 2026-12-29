/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ANTLRv4Parser } from "../generated/ANTLRv4Parser.js";
import { PredicateExpressionIsland } from "../analysis/PredicateExpressionIsland.js";
import { PredicateBooleanLiteral } from "../analysis/PredicateBooleanLiteral.js";
import { PredicateBinaryExpression } from "../analysis/PredicateBinaryExpression.js";
import type { IPredicateExpressionPosition, PredicateType } from "../analysis/PredicateExpression.js";
import type { PredicateExpressionNode } from "../analysis/PredicateExpressionNode.js";
import { PredicateNumberLiteral } from "../analysis/PredicateNumberLiteral.js";
import { PredicateUnaryExpression } from "../analysis/PredicateUnaryExpression.js";
import { PredicateVariableRef } from "../analysis/PredicateVariableRef.js";
import { IssueCode } from "../tool/Issues.js";
import type { Grammar } from "../tool/Grammar.js";
import { PredAST } from "../tool/ast/PredAST.js";
import { PrecedencePredicateAST } from "../tool/ast/PrecedencePredicateAST.js";
import type { IPredicateExpressionInfo, IPredicateSemanticInfo } from "./IPredicateSemanticInfo.js";

/** Parses and type-checks all predicate expressions in a grammar. */
export class PredicateSemanticAnalyzer {
    private readonly variables = new Map<string, PredicateType>();
    private readonly expressions = new Map<PredAST, IPredicateExpressionInfo>();
    private fileName = "";

    public constructor(private readonly g: Grammar) {
    }

    /**
     * Analyzes all user predicates in the grammar.
     *
     * @returns The parsed expressions and the inferred variables of this recognizer scope.
     */
    public process(): IPredicateSemanticInfo {
        const predicates = this.g.ast.getNodesWithType(ANTLRv4Parser.SEMPRED);
        for (const predicate of predicates) {
            if (!(predicate instanceof PredAST) || predicate instanceof PrecedencePredicateAST) {
                continue;
            }

            this.processPredicate(predicate);
        }

        return { expressions: this.expressions, variables: this.variables };
    }

    private processPredicate(predicate: PredAST): void {
        this.fileName = predicate.g.fileName;

        const predicateText = predicate.getText();
        const expressionText = predicateText.substring(1, predicateText.length - 2);
        const start: IPredicateExpressionPosition = {
            line: predicate.token?.line ?? 1,
            column: (predicate.token?.column ?? 0) + 1,
        };

        const result = PredicateExpressionIsland.parse(expressionText, start);
        if (result.errors.length > 0) {
            for (const error of result.errors) {
                const arg = error.code === IssueCode.PredicateExpressionSyntaxError ? error.message : undefined;
                this.g.tool.errorManager.grammarError(error.code, this.fileName, {
                    line: error.line, column: error.column,
                }, arg);
            }

            return;
        }

        if (result.expression === undefined) {
            return;
        }

        const type = this.inferExpression(result.expression, "boolean");
        this.expressions.set(predicate, {
            expression: result.expression,
            type,
            operatorStyle: result.operatorStyle,
        });
    }

    private inferExpression(node: PredicateExpressionNode, expected: PredicateType): PredicateType {
        if (node instanceof PredicateNumberLiteral) {
            this.checkType(node.position, expected, "number");

            return "number";
        }

        if (node instanceof PredicateBooleanLiteral) {
            this.checkType(node.position, expected, "boolean");

            return "boolean";
        }

        if (node instanceof PredicateVariableRef) {
            return this.inferVariable(node, expected);
        }

        if (node instanceof PredicateUnaryExpression) {
            if (node.operator === "minus") {
                this.checkType(node.position, expected, "number");
                this.inferExpression(node.operand, "number");

                return "number";
            }

            this.checkType(node.position, expected, "boolean");
            this.inferExpression(node.operand, "boolean");

            return "boolean";
        }

        if (node instanceof PredicateBinaryExpression) {
            switch (node.operator) {
                case "and":
                case "or": {
                    this.checkType(node.position, expected, "boolean");
                    this.inferExpression(node.left, "boolean");
                    this.inferExpression(node.right, "boolean");

                    return "boolean";
                }

                case "equal":
                case "notEqual":
                case "less":
                case "lessEqual":
                case "greater":
                case "greaterEqual": {
                    this.checkType(node.position, expected, "boolean");
                    this.inferExpression(node.left, "number");
                    this.inferExpression(node.right, "number");

                    return "boolean";
                }

                default: {
                    this.checkType(node.position, expected, "number");
                    this.inferExpression(node.left, "number");
                    this.inferExpression(node.right, "number");

                    return "number";
                }
            }
        }

        throw new Error("Unexpected predicate expression node");
    }

    private inferVariable(node: PredicateVariableRef, expected: PredicateType): PredicateType {
        const existing = this.variables.get(node.name);
        if (existing === undefined) {
            this.variables.set(node.name, expected);

            return expected;
        }

        if (existing !== expected) {
            this.g.tool.errorManager.grammarError(IssueCode.PredicateTypeConflict, this.fileName, node.position,
                node.name, existing, expected);

            return existing;
        }

        return existing;
    }

    private checkType(position: IPredicateExpressionPosition, expected: PredicateType, actual: PredicateType): void {
        if (expected !== actual) {
            this.g.tool.errorManager.grammarError(IssueCode.PredicateTypeMismatch, this.fileName, position,
                expected, actual);
        }
    }
}
