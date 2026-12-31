/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { PredicateExpressionNode, type PredicateUnaryOperator } from "./PredicateExpression.js";

/** A unary expression in a predicate expression. */
export class PredicateUnaryExpression extends PredicateExpressionNode {
    public readonly operator: PredicateUnaryOperator;
    public readonly operand: PredicateExpressionNode;

    public constructor(operator: PredicateUnaryOperator, operand: PredicateExpressionNode) {
        super();
        this.operator = operator;
        this.operand = operand;
    }
}
