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
import type {
    IPredicateExpressionPosition, PredicateBinaryOperator, PredicateOperatorStyle
} from "./PredicateExpression.js";
import { PredicateBinaryExpression } from "./PredicateBinaryExpression.js";
import type { PredicateExpressionNode } from "./PredicateExpressionNode.js";
import { PredicateBooleanLiteral } from "./PredicateBooleanLiteral.js";
import { PredicateExpressionErrorListener } from "./PredicateExpressionErrorListener.js";
import { PredicateExpressionSourceLocation } from "./PredicateExpressionSourceLocation.js";
import { PredicateFunctionCall } from "./PredicateFunctionCall.js";
import { PredicateNumberLiteral } from "./PredicateNumberLiteral.js";
import { PredicateTextLiteral } from "./PredicateTextLiteral.js";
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

        const expression = PredicateExpressionIsland.convertExpression(tree.expression(), sourceStart);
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

    private static convertExpression(context: ExpressionContext,
        start: IPredicateSourcePosition): PredicateExpressionNode {
        return PredicateExpressionIsland.convertOrExpr(context.orExpr(), start);
    }

    private static convertOrExpr(context: OrExprContext, start: IPredicateSourcePosition): PredicateExpressionNode {
        const operands = context.andExpr();
        const operators = context.OR();
        let result = PredicateExpressionIsland.convertAndExpr(operands[0], start);
        for (let i = 1; i < operands.length; i++) {
            result = new PredicateBinaryExpression("or", result,
                PredicateExpressionIsland.convertAndExpr(operands[i], start),
                PredicateExpressionIsland.getPosition(start, operators[i - 1].symbol));
        }

        return result;
    }

    private static convertAndExpr(context: AndExprContext, start: IPredicateSourcePosition): PredicateExpressionNode {
        const operands = context.notExpr();
        const operators = context.AND();
        let result = PredicateExpressionIsland.convertNotExpr(operands[0], start);
        for (let i = 1; i < operands.length; i++) {
            result = new PredicateBinaryExpression("and", result,
                PredicateExpressionIsland.convertNotExpr(operands[i], start),
                PredicateExpressionIsland.getPosition(start, operators[i - 1].symbol));
        }

        return result;
    }

    private static convertNotExpr(context: NotExprContext, start: IPredicateSourcePosition): PredicateExpressionNode {
        const notToken = context.NOT();
        if (notToken !== null) {
            return new PredicateUnaryExpression("not",
                PredicateExpressionIsland.convertNotExpr(context.notExpr()!, start),
                PredicateExpressionIsland.getPosition(start, notToken.symbol));
        }

        return PredicateExpressionIsland.convertComparison(context.comparison()!, start);
    }

    private static convertComparison(context: ComparisonContext,
        start: IPredicateSourcePosition): PredicateExpressionNode {
        const operands = context.additive();
        if (operands.length === 1) {
            return PredicateExpressionIsland.convertAdditive(operands[0], start);
        }

        const operatorContext = context.comparisonOperator()!;
        const operator = PredicateExpressionIsland.convertComparisonOperator(operatorContext);

        return new PredicateBinaryExpression(operator,
            PredicateExpressionIsland.convertAdditive(operands[0], start),
            PredicateExpressionIsland.convertAdditive(operands[1], start),
            PredicateExpressionIsland.getPosition(start, operatorContext.start!));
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

    private static convertAdditive(context: AdditiveContext, start: IPredicateSourcePosition): PredicateExpressionNode {
        const operands = context.multiplicative();
        const operators = [...context.PLUS(), ...context.MINUS()];
        operators.sort((a, b) => {
            return a.symbol.tokenIndex - b.symbol.tokenIndex;
        });

        let result = PredicateExpressionIsland.convertMultiplicative(operands[0], start);
        for (let i = 1; i < operands.length; i++) {
            const symbol = operators[i - 1].symbol;
            const operator = symbol.type === PredicateExpressionParser.PLUS ? "add" : "subtract";
            result = new PredicateBinaryExpression(operator, result,
                PredicateExpressionIsland.convertMultiplicative(operands[i], start),
                PredicateExpressionIsland.getPosition(start, symbol));
        }

        return result;
    }

    private static convertMultiplicative(context: MultiplicativeContext,
        start: IPredicateSourcePosition): PredicateExpressionNode {
        const operands = context.unary();
        const operators = [...context.STAR(), ...context.SLASH()];
        operators.sort((a, b) => {
            return a.symbol.tokenIndex - b.symbol.tokenIndex;
        });

        let result = PredicateExpressionIsland.convertUnary(operands[0], start);
        for (let i = 1; i < operands.length; i++) {
            const symbol = operators[i - 1].symbol;
            const operator = symbol.type === PredicateExpressionParser.STAR ? "multiply" : "divide";
            result = new PredicateBinaryExpression(operator, result,
                PredicateExpressionIsland.convertUnary(operands[i], start),
                PredicateExpressionIsland.getPosition(start, symbol));
        }

        return result;
    }

    private static convertUnary(context: UnaryContext, start: IPredicateSourcePosition): PredicateExpressionNode {
        const minusToken = context.MINUS();
        if (minusToken !== null) {
            return new PredicateUnaryExpression("minus",
                PredicateExpressionIsland.convertUnary(context.unary()!, start),
                PredicateExpressionIsland.getPosition(start, minusToken.symbol));
        }

        return PredicateExpressionIsland.convertPrimary(context.primary()!, start);
    }

    private static convertPrimary(context: PrimaryContext, start: IPredicateSourcePosition): PredicateExpressionNode {
        const number = context.NUMBER();
        if (number !== null) {
            return new PredicateNumberLiteral(number.getText(),
                PredicateExpressionIsland.getPosition(start, number.symbol));
        }

        const text = context.TEXT();
        if (text !== null) {
            return new PredicateTextLiteral(PredicateExpressionIsland.decodeTextLiteral(text.symbol),
                PredicateExpressionIsland.getPosition(start, text.symbol));
        }

        const ident = context.IDENT();
        if (ident !== null) {
            const position = PredicateExpressionIsland.getPosition(start, ident.symbol);
            if (context.LPAREN() !== null) {
                const argumentsContext = context.arguments();
                const argumentsList = argumentsContext?.expression().map((expression) => {
                    return PredicateExpressionIsland.convertExpression(expression, start);
                }) ?? [];

                return new PredicateFunctionCall(ident.getText(), argumentsList, position);
            }

            return new PredicateVariableRef(ident.getText(), position);
        }

        const trueToken = context.TRUE();
        if (trueToken !== null) {
            return new PredicateBooleanLiteral(true,
                PredicateExpressionIsland.getPosition(start, trueToken.symbol));
        }

        const falseToken = context.FALSE();
        if (falseToken !== null) {
            return new PredicateBooleanLiteral(false,
                PredicateExpressionIsland.getPosition(start, falseToken.symbol));
        }

        if (context.expression() !== null) {
            return PredicateExpressionIsland.convertExpression(context.expression()!, start);
        }

        throw new Error("Unexpected predicate expression primary");
    }

    private static decodeTextLiteral(token: Token): string {
        const text = token.text ?? "";

        let result = "";
        for (let i = 1; i < text.length - 1; i++) {
            const codePoint = text.codePointAt(i)!;
            if (codePoint !== 0x5C) {
                result += String.fromCodePoint(codePoint);
                if (codePoint > 0xFFFF) {
                    i++;
                }

                continue;
            }

            i++;
            switch (text.charAt(i)) {
                case "b": {
                    result += "\b";
                    break;
                }

                case "f": {
                    result += "\f";
                    break;
                }

                case "n": {
                    result += "\n";
                    break;
                }

                case "r": {
                    result += "\r";
                    break;
                }

                case "t": {
                    result += "\t";
                    break;
                }

                default: {
                    result += text.charAt(i);
                    break;
                }
            }
        }

        return result;
    }

    private static getPosition(start: IPredicateSourcePosition, token: Token): IPredicateExpressionPosition {
        return PredicateExpressionSourceLocation.toAbsolutePosition(start, token.line, token.column);
    }
}
