/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { PredicateType } from "./PredicateExpression.js";

/** The parameters of the {@link PredicateFunction} constructor. */
export interface IPredicateFunctionParameters {
    /** The name of the function as written in the grammar. */
    name: string;

    /** The abstract types of the function parameters. */
    parameters: PredicateType[];

    /** The abstract type of the function return value. */
    returnType: PredicateType;
}

/** A function in the predicate context of a recognizer. */
export class PredicateFunction {
    public readonly name: string;
    public readonly parameters: PredicateType[];
    public readonly returnType: PredicateType;

    public constructor(parameters: IPredicateFunctionParameters) {
        const { name, parameters: parameterTypes, returnType } = parameters;

        this.name = name;
        this.parameters = parameterTypes;
        this.returnType = returnType;
    }
}
