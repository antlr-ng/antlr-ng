/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { DecisionState, IntervalSet, PlusLoopbackState, StarLoopEntryState } from "antlr4ng";

import { ANTLRv4Parser } from "../generated/ANTLRv4Parser.js";

import { disjoint } from "../support/helpers.js";
import type { Alternative } from "../tool/Alternative.js";
import type { Grammar } from "../tool/Grammar.js";
import { LeftRecursiveRule } from "../tool/LeftRecursiveRule.js";
import type { Rule } from "../tool/Rule.js";
import type { ActionAST } from "../tool/ast/ActionAST.js";
import type { BlockAST } from "../tool/ast/BlockAST.js";
import type { GrammarAST } from "../tool/ast/GrammarAST.js";
import type { IQuantifierAST } from "../tool/ast/IQuantifierAST.js";
import type { CodeGenerator } from "./CodeGenerator.js";
import type {
    IChoiceBlockParameters, IElementRefParameters, IOutputModelFactory, ISetMatchParameters,
} from "./IOutputModelFactory.js";
import type { OutputModelController } from "./OutputModelController.js";
import { Action } from "./model/Action.js";
import { AddToLabelList } from "./model/AddToLabelList.js";
import { AltBlock } from "./model/AltBlock.js";
import type { Choice } from "./model/Choice.js";
import { CodeBlockForAlt } from "./model/CodeBlockForAlt.js";
import { CodeBlockForOuterMostAlt } from "./model/CodeBlockForOuterMostAlt.js";
import type { ILabeledOp } from "./model/ILabeledOp.js";
import { InvokeRule } from "./model/InvokeRule.js";
import { LL1AltBlock } from "./model/LL1AltBlock.js";
import { LL1OptionalBlock } from "./model/LL1OptionalBlock.js";
import { LL1OptionalBlockSingleAlt } from "./model/LL1OptionalBlockSingleAlt.js";
import { LL1PlusBlockSingleAlt } from "./model/LL1PlusBlockSingleAlt.js";
import { LL1StarBlockSingleAlt } from "./model/LL1StarBlockSingleAlt.js";
import { LeftRecursiveRuleFunction } from "./model/LeftRecursiveRuleFunction.js";
import type { Lexer } from "./model/Lexer.js";
import type { LexerFile } from "./model/LexerFile.js";
import { MatchNotSet } from "./model/MatchNotSet.js";
import { MatchSet } from "./model/MatchSet.js";
import { MatchToken } from "./model/MatchToken.js";
import { OptionalBlock } from "./model/OptionalBlock.js";
import { Parser } from "./model/Parser.js";
import { ParserFile } from "./model/ParserFile.js";
import { PlusBlock } from "./model/PlusBlock.js";
import { RuleFunction } from "./model/RuleFunction.js";
import { SemPred } from "./model/SemPred.js";
import type { SrcOp } from "./model/SrcOp.js";
import { StarBlock } from "./model/StarBlock.js";
import { TestSetInline } from "./model/TestSetInline.js";
import { Wildcard } from "./model/Wildcard.js";
import type { CodeBlock } from "./model/decl/CodeBlock.js";
import type { Decl } from "./model/decl/Decl.js";
import { RuleContextDecl } from "./model/decl/RuleContextDecl.js";
import { TokenDecl } from "./model/decl/TokenDecl.js";
import { TokenListDecl } from "./model/decl/TokenListDecl.js";

/** The parameters for creating a parser factory. */
interface IParserFactoryParameters {
    /** The code generator which uses this factory. */
    gen: CodeGenerator;

    /** The grammar to generate code for. */
    grammar: Grammar;

    /** If true, all decisions use adaptive prediction, even if they are LL(1). */
    forceAtn?: boolean;
}

/** The parameters for declaring the label of a token match. */
interface ITokenLabelParameters {
    /** The matched element. */
    ast: GrammarAST;

    /** The match operation. */
    op: ILabeledOp;

    /** The label, if there's one. */
    labelAST: GrammarAST | null;
}

export class ParserFactory implements IOutputModelFactory {
    public controller!: OutputModelController;
    public grammar: Grammar;

    private gen: CodeGenerator;
    private forceAtn?: boolean;

    public constructor({ gen, grammar, forceAtn }: IParserFactoryParameters) {
        this.gen = gen;
        this.grammar = grammar;
        this.forceAtn = forceAtn;
    }

    public parserFile(fileName: string): ParserFile {
        return new ParserFile(this, fileName);
    }

    public parser(file: ParserFile): Parser {
        return new Parser(this, file);
    }

    public lexerFile(fileName: string): LexerFile | undefined {
        return undefined;
    }

    public lexer(file: LexerFile): Lexer | undefined {
        return undefined;
    }

    public rule(r: Rule): RuleFunction {
        const { generateListener, generateVisitor } = this.gen.generationOptions;
        if (r instanceof LeftRecursiveRule) {
            return new LeftRecursiveRuleFunction({ factory: this, rule: r, generateListener, generateVisitor });
        }

        return new RuleFunction({ factory: this, rule: r, generateListener, generateVisitor });
    }

    public epsilon(alt: Alternative, outerMost: boolean): CodeBlockForAlt {
        return this.alternative(alt, outerMost);
    }

    public alternative(alt: Alternative, outerMost: boolean): CodeBlockForAlt {
        if (outerMost) {
            return new CodeBlockForOuterMostAlt(this, alt);
        }

        return new CodeBlockForAlt(this);
    }

    public finishAlternative(blk: CodeBlockForAlt, ops?: Array<SrcOp | null>): CodeBlockForAlt {
        blk.ops = ops ?? [];

        return blk;
    }

    public stringRef(id: GrammarAST, label: GrammarAST | null): Array<SrcOp | null> {
        return this.tokenRef({ id, label, args: null });
    }

    public action(ast: ActionAST): SrcOp[] {
        return [new Action(this, ast)];
    }

    public sempred(ast: ActionAST): SrcOp[] {
        return [new SemPred(this, ast)];
    }

    public ruleRef({ id, label }: IElementRefParameters): SrcOp[] {
        const invokeOp = new InvokeRule({ factory: this, ast: id, labelAST: label });

        // If no manual label and action refs as token/rule not label, we need to define implicit label.
        if (this.controller.needsImplicitLabel(id, invokeOp)) {
            this.defineImplicitLabel(id, invokeOp);
        }

        const listLabelOp = this.getAddToListOpIfListLabelPresent(invokeOp, label);

        return [invokeOp, listLabelOp!];
    }

    public getCurrentRuleFunction(): RuleFunction | undefined {
        return this.controller.currentRuleFunction;
    }

    public tokenRef({ id, label }: IElementRefParameters): Array<SrcOp | null> {
        const matchOp = new MatchToken(this, id);

        return [matchOp, this.addTokenLabels({ ast: id, op: matchOp, labelAST: label })];
    }

    public getTokenLabelDecl(label: string): Decl {
        return new TokenDecl(this, label);
    }

    public getTokenListLabelDecl(label: string): TokenListDecl {
        return new TokenListDecl(this, this.gen.targetGenerator.renderListLabelName(label));
    }

    public set({ setAST, label, invert }: ISetMatchParameters): SrcOp[] {
        let matchOp: MatchSet;
        if (invert) {
            matchOp = new MatchNotSet(this, setAST);
        } else {
            matchOp = new MatchSet(this, setAST);
        }

        return [matchOp, this.addTokenLabels({ ast: setAST, op: matchOp, labelAST: label })!];
    }

    public wildcard(ast: GrammarAST, labelAST: GrammarAST | null): SrcOp[] {
        const wild = new Wildcard(this, ast);

        return [wild, this.addTokenLabels({ ast, op: wild, labelAST })!];
    }

    public getChoiceBlock({ blkAST, alts, label: labelAST }: IChoiceBlockParameters): Choice {
        const decision = (blkAST.atnState as DecisionState).decision;
        let c: Choice;
        if (!this.forceAtn && disjoint(this.grammar.decisionLookahead[decision])) {
            c = this.getLL1ChoiceBlock(blkAST, alts);
        } else {
            c = this.getComplexChoiceBlock(blkAST, alts);
        }

        if (labelAST) {
            // For x=(...), define x or x_list.
            const label = labelAST.getText();
            const d = this.getTokenLabelDecl(label);
            c.label = d;
            this.getCurrentRuleFunction()!.addContextDecl(labelAST.getAltLabel()!, d);

            if (labelAST.parent?.getType() === ANTLRv4Parser.PLUS_ASSIGN) {
                const listLabel = this.gen.targetGenerator.renderListLabelName(label);
                const l = new TokenListDecl(this, listLabel);
                this.getCurrentRuleFunction()!.addContextDecl(labelAST.getAltLabel()!, l);
            }
        }

        return c;
    }

    public getEBNFBlock(ebnfRoot: GrammarAST, alts: CodeBlockForAlt[]): Choice | undefined {
        if (!this.forceAtn) {
            let decision: number;
            if (ebnfRoot.getType() === ANTLRv4Parser.POSITIVE_CLOSURE) {
                decision = (ebnfRoot.atnState as PlusLoopbackState).decision;
            } else if (ebnfRoot.getType() === ANTLRv4Parser.CLOSURE) {
                decision = (ebnfRoot.atnState as StarLoopEntryState).decision;
            } else {
                decision = (ebnfRoot.atnState as DecisionState).decision;
            }

            if (disjoint(this.grammar.decisionLookahead[decision])) {
                return this.getLL1EBNFBlock(ebnfRoot, alts);
            }
        }

        return this.getComplexEBNFBlock(ebnfRoot, alts);
    }

    public getLL1ChoiceBlock(blkAST: BlockAST, alts: CodeBlockForAlt[]): Choice {
        return new LL1AltBlock({ factory: this, blkOrEbnfRootAST: blkAST, alts });
    }

    public getComplexChoiceBlock(blkAST: BlockAST, alts: CodeBlockForAlt[]): Choice {
        return new AltBlock({ factory: this, blkOrEbnfRootAST: blkAST, alts });
    }

    public getLL1EBNFBlock(ebnfRoot: GrammarAST, alts: CodeBlockForAlt[]): Choice | undefined {
        const ebnf = ebnfRoot.getType();
        let c;
        switch (ebnf) {
            case ANTLRv4Parser.OPTIONAL: {
                if (alts.length === 1) {
                    c = new LL1OptionalBlockSingleAlt({ factory: this, blkOrEbnfRootAST: ebnfRoot, alts });
                } else {
                    c = new LL1OptionalBlock({ factory: this, blkOrEbnfRootAST: ebnfRoot, alts });
                }

                break;
            }

            case ANTLRv4Parser.CLOSURE: {
                if (alts.length === 1) {
                    c = new LL1StarBlockSingleAlt({ factory: this, blkOrEbnfRootAST: ebnfRoot, alts });
                } else {
                    c = this.getComplexEBNFBlock(ebnfRoot, alts);
                }

                break;
            }

            case ANTLRv4Parser.POSITIVE_CLOSURE: {
                if (alts.length === 1) {
                    c = new LL1PlusBlockSingleAlt({ factory: this, blkOrEbnfRootAST: ebnfRoot, alts });
                } else {
                    c = this.getComplexEBNFBlock(ebnfRoot, alts);
                }

                break;
            }

            default:

        }

        return c;
    }

    public getComplexEBNFBlock(ebnfRoot: GrammarAST, alts: CodeBlockForAlt[]): Choice | undefined {
        const ebnf = ebnfRoot.getType();
        let c;
        switch (ebnf) {
            case ANTLRv4Parser.OPTIONAL: {
                c = new OptionalBlock({
                    factory: this, blkOrEbnfRootAST: ebnfRoot, alts, enablePredictionGuard: !this.forceAtn,
                });
                break;
            }

            case ANTLRv4Parser.CLOSURE: {
                c = new StarBlock({
                    factory: this, blkOrEbnfRootAST: ebnfRoot as IQuantifierAST, alts,
                    enablePredictionGuard: !this.forceAtn,
                });
                break;
            }

            case ANTLRv4Parser.POSITIVE_CLOSURE: {
                c = new PlusBlock({
                    factory: this, blkOrEbnfRootAST: ebnfRoot as IQuantifierAST, alts,
                    enablePredictionGuard: !this.forceAtn,
                });
                break;
            }

            default:

        }

        return c;
    }

    public getLL1Test(look: IntervalSet, blkAST: GrammarAST): SrcOp[] {
        return [new TestSetInline({
            factory: this, ast: blkAST, set: look, wordSize: this.gen.targetGenerator.inlineTestSetWordSize,
        })];
    }

    public getGenerator(): CodeGenerator {
        return this.gen;
    }

    public getCurrentOuterMostAlt(): Alternative {
        return this.controller.currentOuterMostAlt;
    }

    public getCurrentBlock(): CodeBlock {
        return this.controller.currentBlock;
    }

    public rulePostamble(ruleFunction: RuleFunction, r: Rule): SrcOp[] | undefined {
        if (r.namedActions.has("after") || r.namedActions.has("finally")) {
            // See OutputModelController.buildLeftRecursiveRuleFunction and Parser.exitRule for other places
            // which set stop.
            const targetGenerator = this.getGenerator().targetGenerator;
            const code = targetGenerator.renderRecRuleSetStopToken();
            const setStopTokenAction = new Action(this, ruleFunction.ruleCtx, code);
            const ops = new Array<SrcOp>(1);
            ops.push(setStopTokenAction);

            return ops;
        }

        return undefined;
    }

    public needsImplicitLabel(id: GrammarAST, op: ILabeledOp): boolean {
        const currentOuterMostAlt = this.getCurrentOuterMostAlt();
        const actionRefsAsToken = currentOuterMostAlt.tokenRefsInActions.has(id.getText());
        const actionRefsAsRule = currentOuterMostAlt.ruleRefsInActions.has(id.getText());

        return op.labels.length === 0 && (actionRefsAsToken || actionRefsAsRule);
    }

    public defineImplicitLabel(ast: GrammarAST, op: ILabeledOp): void {
        let d: Decl;

        const generator = this.gen.targetGenerator;
        if (ast.getType() === ANTLRv4Parser.SET || ast.getType() === ANTLRv4Parser.WILDCARD) {
            const implLabel = this.gen.targetGenerator.renderImplicitSetLabel(String(ast.token!.tokenIndex));
            d = this.getTokenLabelDecl(implLabel);
            (d as TokenDecl).isImplicit = true;
        } else if (ast.getType() === ANTLRv4Parser.RULE_REF) { // A rule reference?
            const r = this.grammar.getRule(ast.getText())!;
            const implLabel = this.gen.targetGenerator.renderImplicitRuleLabel(ast.getText());
            const ctxName = generator.getRuleFunctionContextStructName(r);
            d = new RuleContextDecl({ factory: this, name: implLabel, ctxName });
            (d as RuleContextDecl).isImplicit = true;
        } else {
            const implLabel = this.gen.targetGenerator.renderImplicitTokenLabel(ast.getText());
            d = this.getTokenLabelDecl(implLabel);
            (d as TokenDecl).isImplicit = true;
        }

        op.labels.push(d);

        // All labels must be in scope struct in case we exec action out of context.
        this.getCurrentRuleFunction()!.addContextDecl(ast.getAltLabel()!, d);
    }

    public getAddToListOpIfListLabelPresent(op: ILabeledOp, label: GrammarAST | null): AddToLabelList | null {
        let labelOp = null;
        if (label?.parent?.getType() === ANTLRv4Parser.PLUS_ASSIGN) {
            const targetGenerator = this.gen.targetGenerator;
            const listLabel = targetGenerator.renderListLabelName(label.getText());
            const listRuntimeName = targetGenerator.escapeIfNeeded(listLabel);
            labelOp = new AddToLabelList({ factory: this, listName: listRuntimeName, label: op.labels[0] });
        }

        return labelOp;
    }

    /**
     * Declares the label of a token match (token ref, set or wildcard). A list label (`x+=`) gets an implicit
     * token label plus the list, so the list doesn't share its name with a single token label. Also adds an
     * implicit label if actions need one.
     *
     * @param parameters The element, its match operation and its label.
     *
     * @returns The operation that adds the match to the list label, if there's one.
     */
    private addTokenLabels(parameters: ITokenLabelParameters): AddToLabelList | null {
        const { ast, op, labelAST } = parameters;
        if (labelAST) {
            const label = labelAST.getText();
            const rf = this.getCurrentRuleFunction()!;
            if (labelAST.parent?.getType() === ANTLRv4Parser.PLUS_ASSIGN) {
                this.defineImplicitLabel(ast, op);
                rf.addContextDecl(ast.getAltLabel()!, this.getTokenListLabelDecl(label));
            } else {
                const d = this.getTokenLabelDecl(label);
                op.labels.push(d);
                rf.addContextDecl(ast.getAltLabel()!, d);
            }
        }

        if (this.controller.needsImplicitLabel(ast, op)) {
            this.defineImplicitLabel(ast, op);
        }

        return this.getAddToListOpIfListLabelPresent(op, labelAST);
    }
}
