/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { DecisionState } from "antlr4ng";

import type { GrammarAST } from "../../tool/ast/GrammarAST.js";
import type { IOutputModelFactory } from "../IOutputModelFactory.js";
import type { IChoiceParameters } from "./Choice.js";
import type { CodeBlockForAlt } from "./CodeBlockForAlt.js";
import { LL1Choice } from "./LL1Choice.js";

/** `(A | B | C)` */
export class LL1AltBlock extends LL1Choice {
    public constructor(parameters: IChoiceParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, blkAST: GrammarAST, alts: CodeBlockForAlt[]);
    public constructor(...args: [IChoiceParameters] | [IOutputModelFactory, GrammarAST, CodeBlockForAlt[]]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2] };
        super(parameters);

        const { factory, blkOrEbnfRootAST: blkAST } = parameters;
        this.decision = (blkAST.atnState as DecisionState).decision;

        // Lookahead for each alt 1..n.
        const altLookSets = factory.grammar.decisionLookahead[this.decision];
        this.altLook = this.getAltLookaheadAsStringLists(altLookSets, factory.grammar);
    }
}
