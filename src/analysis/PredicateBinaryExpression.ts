/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateExpressionPosition, PredicateBinaryOperator, PredicateType } from "./PredicateExpression.js";
import { PredicateExpressionNode } from "./PredicateExpressionNode.js";

/** A binary expression. */
export class PredicateBinaryExpression extends PredicateExpressionNode {
    public readonly operator: PredicateBinaryOperator;
    public readonly left: PredicateExpressionNode;
    public readonly right: PredicateExpressionNode;

    /** The resolved operand type of an equality comparison. */
    public operandType?: PredicateType;

    public constructor(operator: PredicateBinaryOperator, left: PredicateExpressionNode,
        right: PredicateExpressionNode, position: IPredicateExpressionPosition) {
        super(position);
        this.operator = operator;
        this.left = left;
        this.right = right;
    }
}
