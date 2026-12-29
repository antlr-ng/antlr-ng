/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { CharStream, CommonTokenStream, type Token } from "antlr4ng";

import { PredicateExpressionLexer } from "../generated/PredicateExpressionLexer.js";
import {
    PredicateExpressionParser, type AdditiveContext, type AndExprContext, type ComparisonContext,
    type ComparisonOperatorContext, type ExpressionContext, type MultiplicativeContext, type NotExprContext,
    type OrExprContext, type PrimaryContext, type UnaryContext
} from "../generated/PredicateExpressionParser.js";
import { IssueCode } from "../tool/Issues.js";
import type { PredicateBinaryOperator, PredicateOperatorStyle } from "./PredicateExpression.js";
import { PredicateBinaryExpression } from "./PredicateBinaryExpression.js";
import type { PredicateExpressionNode } from "./PredicateExpressionNode.js";
import { PredicateBooleanLiteral } from "./PredicateBooleanLiteral.js";
import { PredicateExpressionErrorListener } from "./PredicateExpressionErrorListener.js";
import { PredicateExpressionSourceLocation } from "./PredicateExpressionSourceLocation.js";
import { PredicateNumberLiteral } from "./PredicateNumberLiteral.js";
import { PredicateUnaryExpression } from "./PredicateUnaryExpression.js";
import { PredicateVariableRef } from "./PredicateVariableRef.js";

/** The position of the first character of a predicate expression in the grammar. */
export interface IPredicateSourcePosition {
    /** 1-based line number. */
    line: number;

    /** 0-based column, counted in code points. */
    column: number;
}

/** An error found while parsing a predicate expression. */
export interface IPredicateExpressionError {
    code: IssueCode;
    message: string;

    /** 1-based line number in the grammar. */
    line: number;

    /** 0-based column in the grammar, counted in code points. */
    column: number;

    /** 0-based offset in the expression text, counted in code points. */
    offset: number;
}

/** The result of parsing a predicate expression. */
export interface IPredicateExpressionParseResult {
    expression?: PredicateExpressionNode;
    errors: IPredicateExpressionError[];
    operatorStyle?: PredicateOperatorStyle;
}

/** Parses the target-independent predicate expression language into an AST. */
export class PredicateExpressionIsland {
    public static parse(text: string, start?: IPredicateSourcePosition): IPredicateExpressionParseResult {
        const errors = new Array<IPredicateExpressionError>();
        const sourceStart = start ?? { line: 1, column: 0 };

        const input = CharStream.fromString(text);
        const lexer = new PredicateExpressionLexer(input);
        lexer.removeErrorListeners();

        const errorListener = new PredicateExpressionErrorListener(errors, text, sourceStart);
        lexer.addErrorListener(errorListener);

        const tokenStream = new CommonTokenStream(lexer);
        const parser = new PredicateExpressionParser(tokenStream);
        parser.removeErrorListeners();
        parser.addErrorListener(errorListener);

        const tree = parser.predicate();
        if (errors.length > 0) {
            return { errors };
        }

        const expression = PredicateExpressionIsland.convertExpression(tree.expression());
        const operatorStyle = PredicateExpressionIsland.validateOperatorStyle({
            tokenStream, start: sourceStart, errors, text,
        });

        return { expression, errors, operatorStyle };
    }

    private static validateOperatorStyle(parameters: {
        tokenStream: CommonTokenStream;
        start: IPredicateSourcePosition;
        errors: IPredicateExpressionError[];
        text: string;
    }): PredicateOperatorStyle | undefined {
        const { tokenStream, start, errors, text } = parameters;

        let operatorStyle: PredicateOperatorStyle | undefined;
        for (const token of tokenStream.getTokens()) {
            const style = PredicateExpressionIsland.getOperatorStyle(token);
            if (style === undefined) {
                continue;
            }

            if (operatorStyle === undefined) {
                operatorStyle = style;
            } else if (operatorStyle !== style) {
                const absolute = PredicateExpressionSourceLocation.toAbsolutePosition(start, token.line, token.column);
                errors.push({
                    code: IssueCode.PredicateOperatorSetMixed,
                    message: "predicate expression mixes ASCII and Unicode operators",
                    line: absolute.line,
                    column: absolute.column,
                    offset: PredicateExpressionSourceLocation.getOffset(text, token.line, token.column),
                });

                break;
            }
        }

        return operatorStyle;
    }

    private static getOperatorStyle(token: Token): PredicateOperatorStyle | undefined {
        switch (token.type) {
            case PredicateExpressionParser.AND:
            case PredicateExpressionParser.OR:
            case PredicateExpressionParser.NOT:
            case PredicateExpressionParser.NEQ:
            case PredicateExpressionParser.LE:
            case PredicateExpressionParser.GE: {
                const text = token.text ?? "";
                if (text === "and" || text === "or" || text === "not" || text === "<>" || text === "<=" ||
                    text === ">=") {
                    return "ascii";
                }

                return "unicode";
            }

            default: {
                return undefined;
            }
        }
    }

    private static convertExpression(context: ExpressionContext): PredicateExpressionNode {
        return PredicateExpressionIsland.convertOrExpr(context.orExpr());
    }

    private static convertOrExpr(context: OrExprContext): PredicateExpressionNode {
        const operands = context.andExpr();
        let result = PredicateExpressionIsland.convertAndExpr(operands[0]);
        for (let i = 1; i < operands.length; i++) {
            result = new PredicateBinaryExpression("or", result,
                PredicateExpressionIsland.convertAndExpr(operands[i]));
        }

        return result;
    }

    private static convertAndExpr(context: AndExprContext): PredicateExpressionNode {
        const operands = context.notExpr();
        let result = PredicateExpressionIsland.convertNotExpr(operands[0]);
        for (let i = 1; i < operands.length; i++) {
            result = new PredicateBinaryExpression("and", result,
                PredicateExpressionIsland.convertNotExpr(operands[i]));
        }

        return result;
    }

    private static convertNotExpr(context: NotExprContext): PredicateExpressionNode {
        if (context.NOT() !== null) {
            return new PredicateUnaryExpression("not", PredicateExpressionIsland.convertNotExpr(context.notExpr()!));
        }

        return PredicateExpressionIsland.convertComparison(context.comparison()!);
    }

    private static convertComparison(context: ComparisonContext): PredicateExpressionNode {
        const operands = context.additive();
        if (operands.length === 1) {
            return PredicateExpressionIsland.convertAdditive(operands[0]);
        }

        const operator = PredicateExpressionIsland.convertComparisonOperator(context.comparisonOperator()!);

        return new PredicateBinaryExpression(operator,
            PredicateExpressionIsland.convertAdditive(operands[0]),
            PredicateExpressionIsland.convertAdditive(operands[1]));
    }

    private static convertComparisonOperator(context: ComparisonOperatorContext): PredicateBinaryOperator {
        if (context.EQ() !== null) {
            return "equal";
        }

        if (context.NEQ() !== null) {
            return "notEqual";
        }

        if (context.LT() !== null) {
            return "less";
        }

        if (context.GT() !== null) {
            return "greater";
        }

        if (context.LE() !== null) {
            return "lessEqual";
        }

        return "greaterEqual";
    }

    private static convertAdditive(context: AdditiveContext): PredicateExpressionNode {
        const operands = context.multiplicative();
        const operators = [...context.PLUS(), ...context.MINUS()];
        operators.sort((a, b) => {
            return a.symbol.tokenIndex - b.symbol.tokenIndex;
        });

        let result = PredicateExpressionIsland.convertMultiplicative(operands[0]);
        for (let i = 1; i < operands.length; i++) {
            const operator = operators[i - 1].symbol.type === PredicateExpressionParser.PLUS ? "add" : "subtract";
            result = new PredicateBinaryExpression(operator, result,
                PredicateExpressionIsland.convertMultiplicative(operands[i]));
        }

        return result;
    }

    private static convertMultiplicative(context: MultiplicativeContext): PredicateExpressionNode {
        const operands = context.unary();
        const operators = [...context.STAR(), ...context.SLASH()];
        operators.sort((a, b) => {
            return a.symbol.tokenIndex - b.symbol.tokenIndex;
        });

        let result = PredicateExpressionIsland.convertUnary(operands[0]);
        for (let i = 1; i < operands.length; i++) {
            const operator = operators[i - 1].symbol.type === PredicateExpressionParser.STAR ? "multiply" : "divide";
            result = new PredicateBinaryExpression(operator, result,
                PredicateExpressionIsland.convertUnary(operands[i]));
        }

        return result;
    }

    private static convertUnary(context: UnaryContext): PredicateExpressionNode {
        if (context.MINUS() !== null) {
            return new PredicateUnaryExpression("minus", PredicateExpressionIsland.convertUnary(context.unary()!));
        }

        return PredicateExpressionIsland.convertPrimary(context.primary()!);
    }

    private static convertPrimary(context: PrimaryContext): PredicateExpressionNode {
        const number = context.NUMBER();
        if (number !== null) {
            return new PredicateNumberLiteral(number.getText());
        }

        const ident = context.IDENT();
        if (ident !== null) {
            return new PredicateVariableRef(ident.getText());
        }

        if (context.TRUE() !== null) {
            return new PredicateBooleanLiteral(true);
        }

        if (context.FALSE() !== null) {
            return new PredicateBooleanLiteral(false);
        }

        if (context.expression() !== null) {
            return PredicateExpressionIsland.convertExpression(context.expression()!);
        }

        throw new Error("Unexpected predicate expression primary");
    }
}
