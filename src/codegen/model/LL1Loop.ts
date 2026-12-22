/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { IntervalSet } from "antlr4ng";

import { GrammarAST } from "../../tool/ast/GrammarAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { CaptureNextTokenType } from "./CaptureNextTokenType.js";
import { Choice, type IChoiceParameters } from "./Choice.js";
import { CodeBlockForAlt } from "./CodeBlockForAlt.js";
import { SrcOp } from "./SrcOp.js";

export abstract class LL1Loop extends Choice {

    /** The state associated wih the (A|B|...) block not loopback, which is super.stateNumber */
    public blockStartStateNumber = -1;
    public loopBackStateNumber = -1;

    public loopExpr: SrcOp | null = null;

    public iteration: SrcOp[] = [];

    public constructor(parameters: IChoiceParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, blkAST: GrammarAST, alts: CodeBlockForAlt[]);
    public constructor(...args: [IChoiceParameters] | [IOutputModelFactory, GrammarAST, CodeBlockForAlt[]]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2] };
        super(parameters);
    }

    public addIterationOp(op: SrcOp): void {
        this.iteration.push(op);
    }

    public addCodeForLoopLookaheadTempVar(look: IntervalSet): SrcOp | null {
        const expr = this.addCodeForLookaheadTempVar(look);
        if (expr) {
            const nextType = new CaptureNextTokenType(this.factory!, expr.varName);
            this.addIterationOp(nextType);
        }

        return expr;
    }

}
