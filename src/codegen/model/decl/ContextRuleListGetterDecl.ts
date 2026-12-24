/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ContextGetterDecl, type IContextGetterDeclParameters } from "./ContextGetterDecl.js";
import { IOutputModelFactory } from "../../IOutputModelFactory.js";

/** The parameters of the {@link ContextRuleListGetterDecl} and `ContextRuleListIndexedGetterDecl` constructors. */
export interface IContextRuleListGetterDeclParameters extends IContextGetterDeclParameters {
    /** The name of the context type of the rule. */
    ctxName: string;
}

/**
 * `public List<XContext> X() { }`
 * `public XContext X(int i) { }`
 */
export class ContextRuleListGetterDecl extends ContextGetterDecl {
    public ctxName: string;

    public constructor(parameters: IContextRuleListGetterDeclParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, name: string, ctxName: string, signature?: boolean);
    public constructor(...args: [IContextRuleListGetterDeclParameters]
        | [IOutputModelFactory, string, string, boolean?]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], name: args[1], ctxName: args[2], signature: args[3] };
        super(parameters);
        this.ctxName = parameters.ctxName;
    }

    public override getSignatureDecl(): ContextGetterDecl {
        return new ContextRuleListGetterDecl({
            factory: this.factory!, name: this.name, ctxName: this.ctxName, signature: true,
        });
    }
}
