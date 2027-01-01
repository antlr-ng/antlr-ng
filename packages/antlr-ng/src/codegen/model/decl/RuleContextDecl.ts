/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { Decl, type IDeclParameters } from "./Decl.js";
import { IOutputModelFactory } from "../../IOutputModelFactory.js";

/** The parameters of the {@link RuleContextDecl} and {@link RuleContextListDecl} constructors. */
export interface IRuleContextDeclParameters extends Omit<IDeclParameters, "decl"> {
    /** The name of the context type of the rule. */
    ctxName: string;
}

export class RuleContextDecl extends Decl {
    public ctxName: string;
    public isImplicit!: boolean;

    public constructor(parameters: IRuleContextDeclParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, name: string, ctxName: string);
    public constructor(...args: [IRuleContextDeclParameters] | [IOutputModelFactory, string, string]) {
        const { factory, name, ctxName } = args.length === 1
            ? args[0]
            : { factory: args[0], name: args[1], ctxName: args[2] };
        super({ factory, name });
        this.ctxName = ctxName;
    }
}
