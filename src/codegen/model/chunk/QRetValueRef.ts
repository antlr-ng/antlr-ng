/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { StructDecl } from "../decl/StructDecl.js";
import { RetValueRef } from "./RetValueRef.js";
import type { ISymbolRefChunkParameters } from "./SymbolRefChunk.js";

/** The parameters of the {@link QRetValueRef} constructor. */
export interface IQRetValueRefParameters extends ISymbolRefChunkParameters {
    /** The label of the rule reference that returns the value. */
    dict: string;
}

export class QRetValueRef extends RetValueRef {
    public readonly dict: string;

    public constructor(parameters: IQRetValueRefParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(ctx: StructDecl, dict: string, name: string, escapedName: string);
    public constructor(...args: [IQRetValueRefParameters] | [StructDecl, string, string, string]) {
        const parameters = args.length === 1
            ? args[0]
            : { ctx: args[0], dict: args[1], name: args[2], escapedName: args[3] };
        super(parameters);
        this.dict = parameters.dict;
    }
}
