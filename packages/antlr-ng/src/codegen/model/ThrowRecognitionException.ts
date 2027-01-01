/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { GrammarAST } from "../../tool/ast/GrammarAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { SrcOp } from "./SrcOp.js";

/** The parameters of the {@link ThrowRecognitionException} constructor and of `Choice.getThrowNoViableAlt`. */
export interface IThrowRecognitionExceptionParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The AST of the decision or element that fails. */
    ast: GrammarAST;

    /** The name of the grammar file. */
    grammarFile: string;
}

export class ThrowRecognitionException extends SrcOp {
    public decision!: number;
    public grammarLine: number;
    public grammarCharPosInLine: number;
    public grammarFile: string;

    public constructor(parameters: IThrowRecognitionExceptionParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, ast: GrammarAST, grammarFile: string);
    public constructor(...args: [IThrowRecognitionExceptionParameters] | [IOutputModelFactory, GrammarAST, string]) {
        const { factory, ast, grammarFile } = args.length === 1
            ? args[0]
            : { factory: args[0], ast: args[1], grammarFile: args[2] };
        super(factory, ast);

        this.grammarFile = grammarFile;

        this.grammarLine = ast.getLine();
        this.grammarCharPosInLine = ast.getCharPositionInLine();
    }
}
