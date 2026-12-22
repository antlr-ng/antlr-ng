/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { IOutputModelFactory } from "../../IOutputModelFactory.js";
import { RuleContextDecl, type IRuleContextDeclParameters } from "./RuleContextDecl.js";

export class RuleContextListDecl extends RuleContextDecl {
    public constructor(parameters: IRuleContextDeclParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, name: string, ctxName: string);
    public constructor(...args: [IRuleContextDeclParameters] | [IOutputModelFactory, string, string]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], name: args[1], ctxName: args[2] };
        super(parameters);
        this.isImplicit = false;
    }
}
