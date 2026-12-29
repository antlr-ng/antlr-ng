/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateExpressionPosition, PredicateUnaryOperator } from "./PredicateExpression.js";
import { PredicateExpressionNode } from "./PredicateExpressionNode.js";

/** A unary expression. */
export class PredicateUnaryExpression extends PredicateExpressionNode {
    public readonly operator: PredicateUnaryOperator;
    public readonly operand: PredicateExpressionNode;

    public constructor(operator: PredicateUnaryOperator, operand: PredicateExpressionNode,
        position: IPredicateExpressionPosition) {
        super(position);
        this.operator = operator;
        this.operand = operand;
    }
}
