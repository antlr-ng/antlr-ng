/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ContextGetterDecl, type IContextGetterDeclParameters } from "./ContextGetterDecl.js";
import { IOutputModelFactory } from "../../IOutputModelFactory.js";

/** The parameters of the {@link ContextTokenGetterDecl} constructor. */
export interface IContextTokenGetterDeclParameters extends IContextGetterDeclParameters {
    /** Whether the token reference is optional in the alternative. */
    optional: boolean;
}

/** `public Token X() { }` */
export class ContextTokenGetterDecl extends ContextGetterDecl {
    public optional: boolean;

    public constructor(parameters: IContextTokenGetterDeclParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, name: string, optional: boolean, signature?: boolean);
    public constructor(...args: [IContextTokenGetterDeclParameters]
        | [IOutputModelFactory, string, boolean, boolean?]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], name: args[1], optional: args[2], signature: args[3] };
        super(parameters);
        this.optional = parameters.optional;
    }

    public override getSignatureDecl(): ContextGetterDecl {
        return new ContextTokenGetterDecl({
            factory: this.factory!, name: this.name, optional: this.optional, signature: true,
        });
    }
}
