/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { BlockStartState } from "antlr4ng";

import { GrammarAST } from "../../tool/ast/GrammarAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { Choice, type IChoiceParameters } from "./Choice.js";
import { CodeBlockForAlt } from "./CodeBlockForAlt.js";

export class AltBlock extends Choice {
    public constructor(parameters: IChoiceParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, blkOrEbnfRootAST: GrammarAST, alts: CodeBlockForAlt[]);
    public constructor(...args: [IChoiceParameters] | [IOutputModelFactory, GrammarAST, CodeBlockForAlt[]]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2] };
        super(parameters);

        this.decision = (parameters.blkOrEbnfRootAST.atnState as BlockStartState).decision;
    }
}
