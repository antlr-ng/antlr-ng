/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateExpressionPosition } from "./PredicateExpression.js";
import { PredicateExpressionNode } from "./PredicateExpressionNode.js";

/** A reference to a context variable. */
export class PredicateVariableRef extends PredicateExpressionNode {
    public readonly name: string;

    public constructor(name: string, position: IPredicateExpressionPosition) {
        super(position);
        this.name = name;
    }
}
