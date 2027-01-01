/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { StructDecl } from "../decl/StructDecl.js";
import { SymbolRefChunk, type ISymbolRefChunkParameters } from "./SymbolRefChunk.js";

/** The parameters of the {@link NonLocalAttrRef} constructor. */
export interface INonLocalAttrRefParameters extends ISymbolRefChunkParameters {
    /** The name of the rule that defines the attribute. */
    ruleName: string;

    /** The index of the rule that defines the attribute. */
    ruleIndex: number;
}

export class NonLocalAttrRef extends SymbolRefChunk {
    public ruleName: string;
    public ruleIndex: number;

    public constructor(parameters: INonLocalAttrRefParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(ctx: StructDecl, ruleName: string, name: string, escapedName: string, ruleIndex: number);
    public constructor(...args: [INonLocalAttrRefParameters] | [StructDecl, string, string, string, number]) {
        const parameters = args.length === 1
            ? args[0]
            : { ctx: args[0], ruleName: args[1], name: args[2], escapedName: args[3], ruleIndex: args[4] };
        super(parameters);
        this.ruleName = parameters.ruleName;
        this.ruleIndex = parameters.ruleIndex;
    }
}
