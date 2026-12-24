/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ContextGetterDecl, type IContextGetterDeclParameters } from "./ContextGetterDecl.js";
import { IOutputModelFactory } from "../../IOutputModelFactory.js";

/** The parameters of the {@link ContextRuleGetterDecl} constructor. */
export interface IContextRuleGetterDeclParameters extends IContextGetterDeclParameters {
    /** The name of the context type of the rule. */
    ctxName: string;

    /** Whether the rule reference is optional in the alternative. */
    optional: boolean;
}

/** `public XContext X() { }` */
export class ContextRuleGetterDecl extends ContextGetterDecl {
    public ctxName: string;
    public optional: boolean;

    public constructor(parameters: IContextRuleGetterDeclParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, name: string, ctxName: string, optional: boolean,
        signature?: boolean);
    public constructor(...args: [IContextRuleGetterDeclParameters]
        | [IOutputModelFactory, string, string, boolean, boolean?]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], name: args[1], ctxName: args[2], optional: args[3], signature: args[4] };
        super(parameters);
        this.ctxName = parameters.ctxName;
        this.optional = parameters.optional;
    }

    public override getSignatureDecl(): ContextGetterDecl {
        return new ContextRuleGetterDecl({
            factory: this.factory!, name: this.name, ctxName: this.ctxName, optional: this.optional, signature: true,
        });
    }
}
