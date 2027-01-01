/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { StarLoopEntryState } from "antlr4ng";

import type { GrammarAST } from "../../tool/ast/GrammarAST.js";
import type { IOutputModelFactory } from "../IOutputModelFactory.js";
import type { IChoiceParameters } from "./Choice.js";
import type { CodeBlockForAlt } from "./CodeBlockForAlt.js";
import { LL1Loop } from "./LL1Loop.js";

export class LL1StarBlockSingleAlt extends LL1Loop {
    public constructor(parameters: IChoiceParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, starRoot: GrammarAST, alts: CodeBlockForAlt[]);
    public constructor(...args: [IChoiceParameters] | [IOutputModelFactory, GrammarAST, CodeBlockForAlt[]]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2] };
        super(parameters);

        const { factory, blkOrEbnfRootAST: starRoot } = parameters;

        const star = starRoot.atnState as StarLoopEntryState;
        this.loopBackStateNumber = star.loopBackState.stateNumber;
        this.decision = star.decision;

        const altLookSets = factory.grammar.decisionLookahead[this.decision];
        const enterLook = altLookSets[0];
        this.loopExpr = this.addCodeForLoopLookaheadTempVar(enterLook);
    }
}
