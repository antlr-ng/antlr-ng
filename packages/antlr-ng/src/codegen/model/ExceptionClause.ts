/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ActionAST } from "../../tool/ast/ActionAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { Action } from "./Action.js";
import { SrcOp } from "./SrcOp.js";

/** The parameters of the {@link ExceptionClause} constructor. */
export interface IExceptionClauseParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The argument of the catch clause. */
    catchArg: ActionAST;

    /** The action of the catch clause. */
    catchAction: ActionAST;
}

export class ExceptionClause extends SrcOp {
    public catchArg: Action;

    public catchAction: Action;

    public constructor(parameters: IExceptionClauseParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, catchArg: ActionAST, catchAction: ActionAST);
    public constructor(...args: [IExceptionClauseParameters] | [IOutputModelFactory, ActionAST, ActionAST]) {
        const { factory, catchArg, catchAction } = args.length === 1
            ? args[0]
            : { factory: args[0], catchArg: args[1], catchAction: args[2] };
        super(factory, catchArg);

        this.catchArg = new Action(factory, catchArg);
        this.catchAction = new Action(factory, catchAction);
    }
}
