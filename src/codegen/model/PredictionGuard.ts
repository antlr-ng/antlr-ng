/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IntervalSet } from "antlr4ng";

import type { GrammarAST } from "../../tool/ast/GrammarAST.js";
import type { IOutputModelFactory } from "../IOutputModelFactory.js";
import { OutputModelObject } from "./OutputModelObject.js";
import { PredictionGuardTest, predictionGuardLookahead } from "./PredictionGuardTest.js";
import { TokenTypeDecl } from "./decl/TokenTypeDecl.js";

/** The parameters of the {@link PredictionGuard} constructor. */
export interface IPredictionGuardParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The AST of the decision, if any. */
    ast?: GrammarAST;

    /** The FIRST set of the consuming alternative. */
    firstSet: IntervalSet;

    /** The alternative to use when the lookahead token is outside the FIRST set. */
    exitAlt: number;
}

/**
 * A one-sided rejection guard for a complex single-alternative EBNF decision. The guard allows the
 * decision to skip adaptive prediction when the lookahead token cannot start the consuming alternative.
 */
export class PredictionGuard extends OutputModelObject {
    /** The alternative to use when the lookahead token is outside the FIRST set. */
    public readonly exitAlt: number;

    /** The FIRST set of the consuming alternative. */
    public readonly test: PredictionGuardTest;

    public constructor(parameters: IPredictionGuardParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, ast: GrammarAST | undefined, firstSet: IntervalSet,
        exitAlt: number);
    public constructor(...args: [IPredictionGuardParameters]
        | [IOutputModelFactory, GrammarAST | undefined, IntervalSet, number]) {
        const { factory, ast, firstSet, exitAlt } = args.length === 1
            ? args[0]
            : { factory: args[0], ast: args[1], firstSet: args[2], exitAlt: args[3] };
        super(factory, ast);

        this.exitAlt = exitAlt;
        this.test = new PredictionGuardTest({
            factory, ast, set: firstSet, wordSize: factory.getGenerator()!.targetGenerator.inlineTestSetWordSize,
        });

        // The guard needs its own lookahead variable, regardless of whether the rule has another lookahead block.
        factory.getCurrentRuleFunction()?.addLocalDecl(new TokenTypeDecl(factory, predictionGuardLookahead));
    }
}
