/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { PredicateType } from "./PredicateExpression.js";

/** The parameters of the {@link PredicateVariable} constructor. */
export interface IPredicateVariableParameters {
    /** The name of the variable as written in the grammar. */
    name: string;

    /** The abstract type of the variable. */
    type: PredicateType;
}

/** A variable in the predicate context of a recognizer. */
export class PredicateVariable {
    public readonly name: string;
    public readonly type: PredicateType;

    public constructor(parameters: IPredicateVariableParameters) {
        const { name, type } = parameters;
        this.name = name;
        this.type = type;
    }
}
