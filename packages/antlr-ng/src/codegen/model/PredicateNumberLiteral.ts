/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { PredicateExpressionNode } from "./PredicateExpression.js";

/** A decimal integer literal in a predicate expression. */
export class PredicateNumberLiteral extends PredicateExpressionNode {
    public readonly text: string;

    public constructor(text: string) {
        super();
        this.text = text;
    }
}
