/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { PredicateFunction } from "./PredicateFunction.js";
import type { PredicateVariable } from "./PredicateVariable.js";

/** The parameters of the {@link PredicateContext} constructor. */
export interface IPredicateContextParameters {
    /** The variables of the predicate context. */
    variables: PredicateVariable[];

    /** The functions of the predicate context. */
    functions: PredicateFunction[];
}

/** The predicate context of a recognizer, which holds the values used by its predicate expressions. */
export class PredicateContext {
    public readonly variables: PredicateVariable[];
    public readonly functions: PredicateFunction[];

    public constructor(parameters: IPredicateContextParameters) {
        const { variables, functions } = parameters;
        this.variables = variables;
        this.functions = functions;
    }
}
