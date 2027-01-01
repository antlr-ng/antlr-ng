/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateExpressionPosition } from "./PredicateExpression.js";
import { PredicateExpressionNode } from "./PredicateExpressionNode.js";

/** A double-quoted text literal, with escape sequences decoded. */
export class PredicateTextLiteral extends PredicateExpressionNode {
    public readonly value: string;

    public constructor(value: string, position: IPredicateExpressionPosition) {
        super(position);
        this.value = value;
    }
}
