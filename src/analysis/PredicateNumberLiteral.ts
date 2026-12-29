/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateExpressionPosition } from "./PredicateExpression.js";
import { PredicateExpressionNode } from "./PredicateExpressionNode.js";

/** A decimal integer literal. */
export class PredicateNumberLiteral extends PredicateExpressionNode {
    public readonly text: string;

    public constructor(text: string, position: IPredicateExpressionPosition) {
        super(position);
        this.text = text;
    }
}
