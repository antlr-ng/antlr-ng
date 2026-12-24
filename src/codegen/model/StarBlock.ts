/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { StarLoopEntryState } from "antlr4ng";

import type { IQuantifierAST } from "../../tool/ast/IQuantifierAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { CodeBlockForAlt } from "./CodeBlockForAlt.js";
import { Loop, type IGuardedLoopParameters } from "./Loop.js";

export class StarBlock extends Loop {
    public readonly loopLabel: string;

    public constructor(parameters: IGuardedLoopParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, blkOrEbnfRootAST: IQuantifierAST, alts: CodeBlockForAlt[],
        enablePredictionGuard?: boolean);
    public constructor(...args: [IGuardedLoopParameters]
        | [IOutputModelFactory, IQuantifierAST, CodeBlockForAlt[], boolean?]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2], enablePredictionGuard: args[3] };
        super(parameters);

        const { factory, blkOrEbnfRootAST, enablePredictionGuard = true } = parameters;

        this.loopLabel = factory.getGenerator()!.targetGenerator.getLoopLabel(blkOrEbnfRootAST);

        const star = blkOrEbnfRootAST.atnState as StarLoopEntryState;
        this.loopBackStateNumber = star.loopBackState.stateNumber;
        this.decision = star.decision;

        // The consuming alternative is the only real alternative. The exit alternative is the implicit one.
        const lookIndex = this.exitAlt === 1 ? 1 : 0;
        if (enablePredictionGuard) {
            this.predictionGuard = this.createPredictionGuard(lookIndex, this.exitAlt);
        }
    }
}
