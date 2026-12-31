/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { PredicateExpressionNode } from "./PredicateExpression.js";

/** The internal predicate which guards an alternative of a left-recursive rule. */
export class PrecedencePredicate extends PredicateExpressionNode {
    public readonly precedence: number;

    public constructor(precedence: number) {
        super();
        this.precedence = precedence;
    }
}
