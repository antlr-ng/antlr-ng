// Generated from PredicateExpression.g4 by antlr-ng 2.1.0 (generator 3.0.0). Do not edit!

import { ErrorNode, ParseTreeListener, ParserRuleContext, TerminalNode } from "antlr4ng";

import { PredicateContext } from "./PredicateExpressionParser.js";
import { ExpressionContext } from "./PredicateExpressionParser.js";
import { OrExprContext } from "./PredicateExpressionParser.js";
import { AndExprContext } from "./PredicateExpressionParser.js";
import { NotExprContext } from "./PredicateExpressionParser.js";
import { ComparisonContext } from "./PredicateExpressionParser.js";
import { ComparisonOperatorContext } from "./PredicateExpressionParser.js";
import { AdditiveContext } from "./PredicateExpressionParser.js";
import { MultiplicativeContext } from "./PredicateExpressionParser.js";
import { UnaryContext } from "./PredicateExpressionParser.js";
import { PrimaryContext } from "./PredicateExpressionParser.js";
import { ArgumentsContext } from "./PredicateExpressionParser.js";

/**
 * This interface defines a complete listener for a parse tree produced by `PredicateExpressionParser`.
 */
export class PredicateExpressionListener implements ParseTreeListener {

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.predicate`.
     * @param ctx the parse tree
     */
    enterPredicate?: (ctx: PredicateContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.predicate`.
     * @param ctx the parse tree
     */
    exitPredicate?: (ctx: PredicateContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.expression`.
     * @param ctx the parse tree
     */
    enterExpression?: (ctx: ExpressionContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.expression`.
     * @param ctx the parse tree
     */
    exitExpression?: (ctx: ExpressionContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.orExpr`.
     * @param ctx the parse tree
     */
    enterOrExpr?: (ctx: OrExprContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.orExpr`.
     * @param ctx the parse tree
     */
    exitOrExpr?: (ctx: OrExprContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.andExpr`.
     * @param ctx the parse tree
     */
    enterAndExpr?: (ctx: AndExprContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.andExpr`.
     * @param ctx the parse tree
     */
    exitAndExpr?: (ctx: AndExprContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.notExpr`.
     * @param ctx the parse tree
     */
    enterNotExpr?: (ctx: NotExprContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.notExpr`.
     * @param ctx the parse tree
     */
    exitNotExpr?: (ctx: NotExprContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.comparison`.
     * @param ctx the parse tree
     */
    enterComparison?: (ctx: ComparisonContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.comparison`.
     * @param ctx the parse tree
     */
    exitComparison?: (ctx: ComparisonContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.comparisonOperator`.
     * @param ctx the parse tree
     */
    enterComparisonOperator?: (ctx: ComparisonOperatorContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.comparisonOperator`.
     * @param ctx the parse tree
     */
    exitComparisonOperator?: (ctx: ComparisonOperatorContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.additive`.
     * @param ctx the parse tree
     */
    enterAdditive?: (ctx: AdditiveContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.additive`.
     * @param ctx the parse tree
     */
    exitAdditive?: (ctx: AdditiveContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.multiplicative`.
     * @param ctx the parse tree
     */
    enterMultiplicative?: (ctx: MultiplicativeContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.multiplicative`.
     * @param ctx the parse tree
     */
    exitMultiplicative?: (ctx: MultiplicativeContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.unary`.
     * @param ctx the parse tree
     */
    enterUnary?: (ctx: UnaryContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.unary`.
     * @param ctx the parse tree
     */
    exitUnary?: (ctx: UnaryContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.primary`.
     * @param ctx the parse tree
     */
    enterPrimary?: (ctx: PrimaryContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.primary`.
     * @param ctx the parse tree
     */
    exitPrimary?: (ctx: PrimaryContext) => void;

    /**
     * Enter a parse tree produced by `PredicateExpressionParser.arguments`.
     * @param ctx the parse tree
     */
    enterArguments?: (ctx: ArgumentsContext) => void;

    /**
     * Exit a parse tree produced by `PredicateExpressionParser.arguments`.
     * @param ctx the parse tree
     */
    exitArguments?: (ctx: ArgumentsContext) => void;

    visitTerminal(node: TerminalNode): void {}
    visitErrorNode(node: ErrorNode): void {}
    enterEveryRule(node: ParserRuleContext): void {}
    exitEveryRule(node: ParserRuleContext): void {}
}
