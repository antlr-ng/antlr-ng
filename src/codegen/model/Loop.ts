/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { IQuantifierAST } from "../../tool/ast/IQuantifierAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { Choice, type IChoiceParameters } from "./Choice.js";
import { CodeBlockForAlt } from "./CodeBlockForAlt.js";
import { SrcOp } from "./SrcOp.js";

/** The parameters of the {@link Loop} constructor. */
export interface ILoopParameters extends IChoiceParameters {
    /** The EBNF root AST of the loop. */
    blkOrEbnfRootAST: IQuantifierAST;
}

/** The parameters of the {@link StarBlock} and {@link PlusBlock} constructors. */
export interface IGuardedLoopParameters extends ILoopParameters {
    /** Whether to create a rejection guard for the loop decision (default: `true`). */
    enablePredictionGuard?: boolean;
}

export class Loop extends Choice {
    public blockStartStateNumber!: number;
    public loopBackStateNumber!: number;
    public readonly exitAlt: number;

    public iteration: SrcOp[] = [];

    public constructor(parameters: ILoopParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, blkOrEbnfRootAST: IQuantifierAST, alts: CodeBlockForAlt[]);
    public constructor(...args: [ILoopParameters] | [IOutputModelFactory, IQuantifierAST, CodeBlockForAlt[]]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2] };
        super(parameters);

        const { blkOrEbnfRootAST, alts } = parameters;

        const nongreedy = ("isGreedy" in blkOrEbnfRootAST) && !(blkOrEbnfRootAST).isGreedy();
        this.exitAlt = nongreedy ? 1 : alts.length + 1;
    }

    public addIterationOp(op: SrcOp): void {
        this.iteration.push(op);
    }

}
