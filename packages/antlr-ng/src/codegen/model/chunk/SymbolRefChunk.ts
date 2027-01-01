/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { StructDecl } from "../decl/StructDecl.js";
import { ActionChunk } from "./ActionChunk.js";

/** The parameters of the {@link SymbolRefChunk} constructor and of the constructors of its subclasses. */
export interface ISymbolRefChunkParameters {
    /** The context that defines the attributes, labels etc. for the action. */
    ctx: StructDecl;

    /** The name of the referenced symbol. */
    name: string;

    /** The name of the referenced symbol, escaped for the target language. */
    escapedName: string;
}

export abstract class SymbolRefChunk extends ActionChunk {
    public readonly name: string;

    public readonly escapedName: string;

    public constructor(parameters: ISymbolRefChunkParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(ctx: StructDecl, name: string, escapedName: string);
    public constructor(...args: [ISymbolRefChunkParameters] | [StructDecl, string, string]) {
        const { ctx, name, escapedName } = args.length === 1
            ? args[0]
            : { ctx: args[0], name: args[1], escapedName: args[2] };
        super(ctx);
        this.name = name;
        this.escapedName = escapedName;
    }
}
