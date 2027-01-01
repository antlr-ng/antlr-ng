/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateExpressionPosition } from "./PredicateExpression.js";
import { PredicateExpressionNode } from "./PredicateExpressionNode.js";

/** A boolean literal. */
export class PredicateBooleanLiteral extends PredicateExpressionNode {
    public readonly value: boolean;

    public constructor(value: boolean, position: IPredicateExpressionPosition) {
        super(position);
        this.value = value;
    }
}
