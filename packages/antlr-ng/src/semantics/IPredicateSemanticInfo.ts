/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { PredicateOperatorStyle, PredicateType } from "../analysis/PredicateExpression.js";
import type { PredicateExpressionNode } from "../analysis/PredicateExpressionNode.js";
import type { PredAST } from "../tool/ast/PredAST.js";

/** The semantic information of one predicate expression. */
export interface IPredicateExpressionInfo {
    /** The parsed expression. */
    expression: PredicateExpressionNode;

    /** The inferred type of the whole expression. */
    type: PredicateType;

    /** The operator style used in the expression, if it contains style-specific operators. */
    operatorStyle?: PredicateOperatorStyle;
}

/** The inferred signature of a predicate function. */
export interface IPredicateFunctionInfo {
    /** The inferred parameter types. */
    parameters: PredicateType[];

    /** The inferred return type. */
    returnType: PredicateType;
}

/** The semantic analysis results of all expression predicates in a grammar. */
export interface IPredicateSemanticInfo {
    /** The parsed expression and type of each user predicate. */
    expressions: Map<PredAST, IPredicateExpressionInfo>;

    /** The variables used by predicates in this recognizer scope, with their inferred types. */
    variables: Map<string, PredicateType>;

    /** The functions used by predicates in this recognizer scope, with their inferred signatures. */
    functions: Map<string, IPredicateFunctionInfo>;
}
