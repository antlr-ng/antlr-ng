/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/** The abstract type of a predicate expression value. */
export type PredicateType = "number" | "boolean" | "text";

/** A position in a predicate expression, in grammar coordinates. */
export interface IPredicateExpressionPosition {
    /** 1-based line number. */
    line: number;

    /** 0-based column, counted in code points. */
    column: number;
}

/** The operator spelling style used in a predicate expression. */
export type PredicateOperatorStyle = "ascii" | "unicode";

/** Unary operators supported in predicate expressions. */
export type PredicateUnaryOperator = "minus" | "not";

/** Binary operators supported in predicate expressions. */
export type PredicateBinaryOperator =
    | "add"
    | "subtract"
    | "multiply"
    | "divide"
    | "equal"
    | "notEqual"
    | "less"
    | "lessEqual"
    | "greater"
    | "greaterEqual"
    | "and"
    | "or";
