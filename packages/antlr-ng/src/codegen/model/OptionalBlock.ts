/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { GrammarAST } from "../../tool/ast/GrammarAST.js";
import type { IQuantifierAST } from "../../tool/ast/IQuantifierAST.js";
import type { IOutputModelFactory } from "../IOutputModelFactory.js";
import { AltBlock } from "./AltBlock.js";
import type { IChoiceParameters } from "./Choice.js";
import type { CodeBlockForAlt } from "./CodeBlockForAlt.js";

/** The parameters of the {@link OptionalBlock} constructor. */
export interface IOptionalBlockParameters extends IChoiceParameters {
    /** Whether to create a rejection guard for the decision (default: `true`). */
    enablePredictionGuard?: boolean;
}

export class OptionalBlock extends AltBlock {
    public constructor(parameters: IOptionalBlockParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, blkOrEbnfRootAST: GrammarAST, alts: CodeBlockForAlt[],
        enablePredictionGuard?: boolean);
    public constructor(...args: [IOptionalBlockParameters]
        | [IOutputModelFactory, GrammarAST, CodeBlockForAlt[], boolean?]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2], enablePredictionGuard: args[3] };
        super(parameters);

        const { blkOrEbnfRootAST, alts, enablePredictionGuard = true } = parameters;

        // The consuming alternative is the only real alternative. The exit alternative is the implicit one.
        const nonGreedy = !(blkOrEbnfRootAST as IQuantifierAST).isGreedy();
        const lookIndex = nonGreedy ? 1 : 0;
        const exitAlt = nonGreedy ? 1 : alts.length + 1;
        if (enablePredictionGuard) {
            this.predictionGuard = this.createPredictionGuard(lookIndex, exitAlt);
        }
    }
}
