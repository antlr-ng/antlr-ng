/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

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
