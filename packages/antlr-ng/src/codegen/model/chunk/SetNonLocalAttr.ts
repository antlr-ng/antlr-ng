/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { StructDecl } from "../decl/StructDecl.js";
import { ActionChunk } from "./ActionChunk.js";
import { SetAttr, type ISetAttrChunkParameters } from "./SetAttr.js";

/** The parameters of the {@link SetNonLocalAttr} constructor. */
export interface ISetNonLocalAttrChunkParameters extends ISetAttrChunkParameters {
    /** The name of the rule that defines the attribute. */
    ruleName: string;

    /** The index of the rule that defines the attribute. */
    ruleIndex: number;
}

export class SetNonLocalAttr extends SetAttr {
    public ruleName: string;
    public ruleIndex: number;

    public constructor(parameters: ISetNonLocalAttrChunkParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(ctx: StructDecl, ruleName: string, name: string, escapedName: string, ruleIndex: number,
        rhsChunks: ActionChunk[]);
    public constructor(...args: [ISetNonLocalAttrChunkParameters]
        | [StructDecl, string, string, string, number, ActionChunk[]]) {
        const parameters = args.length === 1
            ? args[0]
            : {
                ctx: args[0], ruleName: args[1], name: args[2], escapedName: args[3], ruleIndex: args[4],
                rhsChunks: args[5],
            };
        super(parameters);
        this.ruleName = parameters.ruleName;
        this.ruleIndex = parameters.ruleIndex;
    }
}
