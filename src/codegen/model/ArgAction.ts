/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ActionAST } from "../../tool/ast/ActionAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { Action } from "./Action.js";

/** The parameters of the {@link ArgAction} constructor. */
export interface IArgActionParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The argument action. */
    ast: ActionAST;

    /** Context type of invoked rule. */
    ctxType: string;
}

export class ArgAction extends Action {
    /** Context type of invoked rule */
    public ctxType: string;

    public constructor(parameters: IArgActionParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, ast: ActionAST, ctxType: string);
    public constructor(...args: [IArgActionParameters] | [IOutputModelFactory, ActionAST, string]) {
        const { factory, ast, ctxType } = args.length === 1
            ? args[0]
            : { factory: args[0], ast: args[1], ctxType: args[2] };
        super(factory, ast);
        this.ctxType = ctxType;
    }
}
