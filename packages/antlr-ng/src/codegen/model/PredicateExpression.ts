/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/** The abstract type of a predicate expression value. */
export type PredicateType = "number" | "boolean" | "text";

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
    | "textEqual"
    | "textNotEqual"
    | "less"
    | "lessEqual"
    | "greater"
    | "greaterEqual"
    | "and"
    | "or";

/** Base class for all predicate expression model nodes. */
export abstract class PredicateExpressionNode {
}
