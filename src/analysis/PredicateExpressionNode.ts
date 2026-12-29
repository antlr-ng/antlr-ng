/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateExpressionPosition } from "./PredicateExpression.js";

/** Base class for all predicate expression AST nodes. */
export abstract class PredicateExpressionNode {
    public readonly position: IPredicateExpressionPosition;

    protected constructor(position: IPredicateExpressionPosition) {
        this.position = position;
    }
}
