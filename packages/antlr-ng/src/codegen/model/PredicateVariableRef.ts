/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { PredicateExpressionNode, type PredicateType } from "./PredicateExpression.js";

/** A reference to a value in the predicate context. */
export class PredicateVariableRef extends PredicateExpressionNode {
    public readonly name: string;
    public readonly type: PredicateType;

    public constructor(name: string, type: PredicateType) {
        super();
        this.name = name;
        this.type = type;
    }
}
