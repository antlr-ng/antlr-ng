/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { PlusBlockStartState } from "antlr4ng";

import { BlockAST } from "../../tool/ast/BlockAST.js";
import type { IQuantifierAST } from "../../tool/ast/IQuantifierAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { CodeBlockForAlt } from "./CodeBlockForAlt.js";
import { Loop, type IGuardedLoopParameters } from "./Loop.js";

export class PlusBlock extends Loop {
    public constructor(parameters: IGuardedLoopParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, plusRoot: IQuantifierAST, alts: CodeBlockForAlt[],
        enablePredictionGuard?: boolean);
    public constructor(...args: [IGuardedLoopParameters]
        | [IOutputModelFactory, IQuantifierAST, CodeBlockForAlt[], boolean?]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2], enablePredictionGuard: args[3] };
        super(parameters);

        const { blkOrEbnfRootAST: plusRoot, enablePredictionGuard = true } = parameters;

        const blkAST = plusRoot.children[0] as BlockAST;
        const blkStart = blkAST.atnState as PlusBlockStartState;
        const loop = blkStart.loopBackState;

        this.stateNumber = blkStart.loopBackState.stateNumber;
        this.blockStartStateNumber = blkStart.stateNumber;
        this.loopBackStateNumber = loop.stateNumber;
        this.decision = loop.decision;

        // Only the loopback decision is guarded. The mandatory first iteration always runs.
        const lookIndex = this.exitAlt === 1 ? 1 : 0;
        if (enablePredictionGuard) {
            this.predictionGuard = this.createPredictionGuard(lookIndex, this.exitAlt);
        }
    }

}
