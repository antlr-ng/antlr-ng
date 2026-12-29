/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IntervalSet } from "antlr4ng";

import type { GrammarAST } from "../../tool/ast/GrammarAST.js";
import type { IOutputModelFactory } from "../IOutputModelFactory.js";
import { TestSetInline, type ITestSetInlineParameters } from "./TestSetInline.js";

/** The lookahead variable shared by all prediction guards of a rule. */
export const predictionGuardLookahead = "_la";

/**
 * The parameters of the {@link PredictionGuardTest} constructor. The lookahead variable is always
 * {@link predictionGuardLookahead}.
 */
export type IPredictionGuardTestParameters = Omit<ITestSetInlineParameters, "varName">;

/** The lookahead test of a prediction guard, rendered from the consuming alternative's FIRST set. */
export class PredictionGuardTest extends TestSetInline {
    public constructor(parameters: IPredictionGuardTestParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, ast: GrammarAST | undefined, set: IntervalSet, wordSize: number);
    public constructor(...args: [IPredictionGuardTestParameters]
        | [IOutputModelFactory, GrammarAST | undefined, IntervalSet, number]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], ast: args[1], set: args[2], wordSize: args[3] };
        super({ ...parameters, varName: predictionGuardLookahead });
    }
}
