/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { PredicateVariable } from "./PredicateVariable.js";

/** The parameters of the {@link PredicateContext} constructor. */
export interface IPredicateContextParameters {
    /** The variables of the predicate context. */
    variables: PredicateVariable[];
}

/** The predicate context of a recognizer, which holds the values used by its predicate expressions. */
export class PredicateContext {
    public readonly variables: PredicateVariable[];

    public constructor(parameters: IPredicateContextParameters) {
        const { variables } = parameters;
        this.variables = variables;
    }
}
