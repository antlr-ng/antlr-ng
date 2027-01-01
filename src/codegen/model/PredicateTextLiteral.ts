/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { PredicateExpressionNode } from "./PredicateExpression.js";

/** A text literal in a predicate expression. */
export class PredicateTextLiteral extends PredicateExpressionNode {
    public readonly value: string;

    public constructor(value: string) {
        super();
        this.value = value;
    }
}
