/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { PredicateExpressionNode, type PredicateType } from "./PredicateExpression.js";

/** A call to a predicate function in the recognizer's predicate context. */
export class PredicateFunctionCall extends PredicateExpressionNode {
    public readonly name: string;
    public readonly arguments: PredicateExpressionNode[];

    /** The return type of the called function. */
    public readonly type: PredicateType;

    public constructor(name: string, argumentsList: PredicateExpressionNode[], type: PredicateType) {
        super();
        this.name = name;
        this.arguments = argumentsList;
        this.type = type;
    }
}
