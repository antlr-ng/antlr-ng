/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { BlockStartState, IntervalSet, LL1Analyzer, Token } from "antlr4ng";

import type { Grammar } from "../../tool/Grammar.js";
import type { GrammarAST } from "../../tool/ast/GrammarAST.js";
import type { IOutputModelFactory } from "../IOutputModelFactory.js";
import { CaptureNextTokenType } from "./CaptureNextTokenType.js";
import type { CodeBlockForAlt } from "./CodeBlockForAlt.js";
import type { ITokenInfo } from "./ITokenInfo.js";
import { PredictionGuard } from "./PredictionGuard.js";
import { RuleElement } from "./RuleElement.js";
import type { SrcOp } from "./SrcOp.js";
import { TestSetInline } from "./TestSetInline.js";
import { ThrowNoViableAlt } from "./ThrowNoViableAlt.js";
import type { IThrowRecognitionExceptionParameters } from "./ThrowRecognitionException.js";
import type { Decl } from "./decl/Decl.js";
import { TokenTypeDecl } from "./decl/TokenTypeDecl.js";

/** The parameters of the {@link Choice} constructor and of the constructors of its subclasses. */
export interface IChoiceParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The block or EBNF root AST of the decision. */
    blkOrEbnfRootAST: GrammarAST;

    /** The code blocks of the alternatives. */
    alts: CodeBlockForAlt[];
}

/**
 * The class hierarchy underneath SrcOp is pretty deep but makes sense that, for example LL1StarBlock is a kind of
 * LL1Loop which is a kind of Choice. The problem is it's impossible to figure out how to construct one of these
 * deeply nested objects because of the long super constructor call chain. Instead, I decided to in-line all of
 * this and then look for opportunities to re-factor code into functions. It makes sense to use a class hierarchy
 * to share data fields, but I don't think it makes sense to factor code using super constructors because
 * it has too much work to do.
 */
export abstract class Choice extends RuleElement {
    public decision = -1;
    public label?: Decl;

    public alts: CodeBlockForAlt[] = [];
    public preamble: SrcOp[] = [];

    /** An optional rejection guard used by complex single-alternative EBNF decisions. */
    public predictionGuard?: PredictionGuard;

    public constructor(parameters: IChoiceParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, blkOrEbnfRootAST: GrammarAST, alts: CodeBlockForAlt[]);
    public constructor(...args: [IChoiceParameters] | [IOutputModelFactory, GrammarAST, CodeBlockForAlt[]]) {
        const { factory, blkOrEbnfRootAST, alts } = args.length === 1
            ? args[0]
            : { factory: args[0], blkOrEbnfRootAST: args[1], alts: args[2] };
        super(factory, blkOrEbnfRootAST);

        this.alts = alts;
    }

    public addPreambleOp(op: SrcOp): void {
        this.preamble.push(op);
    }

    public getAltLookaheadAsStringLists(altLookSets: IntervalSet[], grammar: Grammar): ITokenInfo[][] {
        const altLook: ITokenInfo[][] = [];
        const targetGenerator = this.factory!.getGenerator()!.targetGenerator;

        for (const s of altLookSets) {
            const list = s.toArray();
            const info: ITokenInfo[] = [];
            for (const set of list) {
                info.push({ type: set, name: targetGenerator.getTokenTypeAsTargetLabel(grammar, set) });
            }
            altLook.push(info);
        }

        return altLook;
    }

    public addCodeForLookaheadTempVar(look: IntervalSet): TestSetInline | null {
        const testOps = this.factory!.getLL1Test(look, this.ast!)!;
        const expr = testOps.find((op) => {
            return (op instanceof TestSetInline);
        });

        if (expr !== undefined) {
            const d = new TokenTypeDecl(this.factory!, expr.varName);
            this.factory!.getCurrentRuleFunction()!.addLocalDecl(d);
            const nextType = new CaptureNextTokenType(this.factory!, expr.varName);
            this.addPreambleOp(nextType);
        }

        return expr ?? null;
    }

    public getThrowNoViableAlt(parameters: IThrowRecognitionExceptionParameters): ThrowNoViableAlt;

    /** @deprecated Use the overload taking a single parameter object instead. */
    public getThrowNoViableAlt(factory: IOutputModelFactory, blkAST: GrammarAST,
        grammarFileName: string): ThrowNoViableAlt;
    public getThrowNoViableAlt(...args: [IThrowRecognitionExceptionParameters]
        | [IOutputModelFactory, GrammarAST, string]): ThrowNoViableAlt {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], ast: args[1], grammarFile: args[2] };

        return new ThrowNoViableAlt(parameters);
    }

    /**
     * Creates the rejection guard when both the consuming and exit alternatives have known lookahead.
     *
     * @param lookIndex The index of the consuming alternative in the decision lookahead list.
     * @param exitAlt The one-based exit alternative to select when the lookahead token is outside the FIRST set.
     *
     * @returns The guard, or `undefined` when no safe guard can be generated.
     */
    protected createPredictionGuard(lookIndex: number, exitAlt: number): PredictionGuard | undefined {
        // The grammar type guarantees a lookahead entry per decision, but analysis can omit a decision or an
        // alternative (for example after an opaque predicate), so the runtime shape is weaker.
        const decisionLookahead = this.factory!.grammar.decisionLookahead as
            Array<Array<IntervalSet | undefined> | undefined>;
        const lookaheads = decisionLookahead[this.decision];
        const firstSet = lookaheads?.[lookIndex];
        const exitLookahead = lookaheads?.[exitAlt - 1];
        // An opaque predicate can make exit nonviable even when the token cannot start the consuming alternative.
        if (!firstSet || !exitLookahead || this.alts.length !== 1) {
            return undefined;
        }

        // A nullable consuming alternative cannot decide entering versus exiting.
        const tokens = firstSet.toArray();
        if (tokens.length === 0 || tokens.includes(Token.EPSILON)) {
            return undefined;
        }

        const atn = this.factory!.grammar.atn;
        const decisionState = atn?.decisionToState[this.decision];
        const target = decisionState?.transitions[lookIndex]?.target;
        if (!atn || !target) {
            return undefined;
        }

        // Loop output models contain one synthetic alternative even when the quantified ATN block contains several
        // grammar alternatives. Such blocks still require prediction within the consuming branch.
        if (target instanceof BlockStartState && target.transitions.length !== 1) {
            return undefined;
        }

        // Checking the ATN for an epsilon path within the alternative block detects nullable alternatives
        // that the decision lookahead alone cannot express.
        const stopState = target instanceof BlockStartState
            ? target.endState
            : decisionState instanceof BlockStartState
                ? decisionState.endState
                : undefined;
        const look = new LL1Analyzer(atn).look(target, stopState);
        if (look.contains(Token.EPSILON)) {
            return undefined;
        }

        return new PredictionGuard({ factory: this.factory!, ast: this.ast, firstSet, exitAlt });
    }

}
