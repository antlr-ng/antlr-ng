/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateExpressionPosition } from "./PredicateExpression.js";
import { PredicateExpressionNode } from "./PredicateExpressionNode.js";

/** A call to a predicate function in the recognizer's predicate context. */
export class PredicateFunctionCall extends PredicateExpressionNode {
    public readonly name: string;
    public readonly arguments: PredicateExpressionNode[];

    public constructor(name: string, argumentsList: PredicateExpressionNode[],
        position: IPredicateExpressionPosition) {
        super(position);
        this.name = name;
        this.arguments = argumentsList;
    }
}
