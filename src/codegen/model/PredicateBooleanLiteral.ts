/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { PredicateExpressionNode } from "./PredicateExpression.js";

/** A boolean literal in a predicate expression. */
export class PredicateBooleanLiteral extends PredicateExpressionNode {
    public readonly value: boolean;

    public constructor(value: boolean) {
        super();
        this.value = value;
    }
}
