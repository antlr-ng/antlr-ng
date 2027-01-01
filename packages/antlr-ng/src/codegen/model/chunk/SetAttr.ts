/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { StructDecl } from "../decl/StructDecl.js";
import { ActionChunk } from "./ActionChunk.js";
import { SymbolRefChunk, type ISymbolRefChunkParameters } from "./SymbolRefChunk.js";

/** The parameters of the {@link SetAttr} constructor. */
export interface ISetAttrChunkParameters extends ISymbolRefChunkParameters {
    /** The chunks of the assigned expression. */
    rhsChunks: ActionChunk[];
}

export class SetAttr extends SymbolRefChunk {
    public rhsChunks: ActionChunk[];

    public constructor(parameters: ISetAttrChunkParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(ctx: StructDecl, name: string, escapedName: string, rhsChunks: ActionChunk[]);
    public constructor(...args: [ISetAttrChunkParameters] | [StructDecl, string, string, ActionChunk[]]) {
        const parameters = args.length === 1
            ? args[0]
            : { ctx: args[0], name: args[1], escapedName: args[2], rhsChunks: args[3] };
        super(parameters);
        this.rhsChunks = parameters.rhsChunks;
    }

}
