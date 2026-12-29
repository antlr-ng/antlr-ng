/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/* eslint-disable jsdoc/require-param, jsdoc/require-returns */

import { ANTLRv4Parser } from "../generated/ANTLRv4Parser.js";

import { CommonTreeNodeStream } from "../tree/CommonTreeNodeStream.js";
import { SourceGenTriggers } from "../tree/walkers/SourceGenTriggers.js";

import type { IGenerationOptions } from "../config/config.js";
import { Utils } from "../misc/Utils.js";
import { Alternative } from "../tool/Alternative.js";
import type { ErrorManager } from "../tool/ErrorManager.js";
import type { Grammar } from "../tool/Grammar.js";
import { LeftRecursiveRule } from "../tool/LeftRecursiveRule.js";
import { Rule } from "../tool/Rule.js";
import { ActionAST } from "../tool/ast/ActionAST.js";
import { GrammarAST } from "../tool/ast/GrammarAST.js";
import { PredAST } from "../tool/ast/PredAST.js";
import { PrecedencePredicateAST } from "../tool/ast/PrecedencePredicateAST.js";
import type {
    IChoiceBlockParameters, IElementRefParameters, IOutputModelFactory, ISetMatchParameters,
} from "./IOutputModelFactory.js";
import { Action } from "./model/Action.js";
import { AltBlock } from "./model/AltBlock.js";
import { ActionText } from "./model/chunk/ActionText.js";
import { BaseListenerFile } from "./model/BaseListenerFile.js";
import { BaseVisitorFile } from "./model/BaseVisitorFile.js";
import { Choice } from "./model/Choice.js";
import { CodeBlockForAlt } from "./model/CodeBlockForAlt.js";
import { CodeBlockForOuterMostAlt } from "./model/CodeBlockForOuterMostAlt.js";
import { ILabeledOp } from "./model/ILabeledOp.js";
import { LeftRecursiveRuleFunction } from "./model/LeftRecursiveRuleFunction.js";
import { Lexer } from "./model/Lexer.js";
import { LexerFile } from "./model/LexerFile.js";
import { ListenerFile } from "./model/ListenerFile.js";
import { Parser } from "./model/Parser.js";
import { ParserFile } from "./model/ParserFile.js";
import { RuleActionFunction } from "./model/RuleActionFunction.js";
import { RuleFunction } from "./model/RuleFunction.js";
import { RuleSempredFunction } from "./model/RuleSempredFunction.js";
import { SrcOp } from "./model/SrcOp.js";
import { StarBlock } from "./model/StarBlock.js";
import { VisitorFile } from "./model/VisitorFile.js";
import { CodeBlock } from "./model/decl/CodeBlock.js";

/** The parameters for creating an output model controller. */
interface IOutputModelControllerParameters {
    /** The factory which creates the output model objects. */
    factory: IOutputModelFactory;

    /** The error manager to report issues to. */
    errorManager: ErrorManager;

    /** The grammar to generate code for. */
    grammar: Grammar;
}

/** The parameters for building the function of a left recursive rule. */
interface IBuildLeftRecursiveRuleFunctionParameters {
    /** The parser which contains the rule function. */
    parser: Parser;

    /** The left recursive rule. */
    r: LeftRecursiveRule;

    /** The rule function to build. */
    ruleFunction: LeftRecursiveRuleFunction;
}

/** The parameters for finishing the code block of an alternative. */
interface IFinishAlternativeParameters {
    /** The code block of the alternative. */
    blk: CodeBlockForAlt;

    /** The operations of the alternative. */
    ops: Array<SrcOp | null>;

    /** Whether the alternative is an outermost alternative of a rule. */
    outerMost: boolean;
}

/**
 * This receives events from SourceGenTriggers.g and asks factory to do work. Then runs extensions in order on
 * resulting SrcOps to get final list.
 */
export class OutputModelController {

    /** Who does the work? */
    public readonly factory: IOutputModelFactory;

    public currentBlock!: CodeBlock;
    public currentOuterMostAlt!: Alternative;

    /** While walking code in rules, this is set to the tree walker that triggers actions. */
    private walker!: SourceGenTriggers;

    private currentRuleStack = new Array<RuleFunction>();

    private errorManager: ErrorManager;
    private grammar: Grammar;

    public constructor({ factory, errorManager, grammar }: IOutputModelControllerParameters) {
        this.factory = factory;
        this.errorManager = errorManager;
        this.grammar = grammar;
    }

    /**
     * Build a file with a parser containing rule functions. Use the controller as factory in SourceGenTriggers so
     * it triggers codegen extensions too, not just the factory functions in this factory.
     */
    public buildParserOutputModel(header: boolean, options: IGenerationOptions): ParserFile {
        const gen = this.factory.getGenerator()!;
        const file = this.parserFile(gen.getRecognizerFileName(header), options);
        file.parser = this.parser(file);

        for (const r of this.grammar.rules.values()) {
            this.buildRuleFunction(file.parser, r);
        }

        return file;
    }

    public buildLexerOutputModel(header: boolean): LexerFile {
        const gen = this.factory.getGenerator()!;
        const file = this.lexerFile(gen.getRecognizerFileName(header));
        file.lexer = this.lexer(file);

        for (const r of this.grammar.rules.values()) {
            this.buildLexerRuleActions(file.lexer, r);
        }

        return file;
    }

    public buildListenerOutputModel(header: boolean): ListenerFile {
        const gen = this.factory.getGenerator()!;

        return new ListenerFile(this.factory, gen.getListenerFileName(header));
    }

    public buildBaseListenerOutputModel(header: boolean): BaseListenerFile {
        const gen = this.factory.getGenerator()!;

        return new BaseListenerFile(this.factory, gen.getBaseListenerFileName(header));
    }

    public buildVisitorOutputModel(header: boolean): VisitorFile {
        const gen = this.factory.getGenerator()!;

        return new VisitorFile(this.factory, gen.getVisitorFileName(header));
    }

    public buildBaseVisitorOutputModel(header: boolean): BaseVisitorFile {
        const gen = this.factory.getGenerator()!;

        return new BaseVisitorFile(this.factory, gen.getBaseVisitorFileName(header));
    }

    public parserFile(fileName: string, options: IGenerationOptions): ParserFile {
        return this.factory.parserFile(fileName, options)!;
    }

    public parser(file: ParserFile): Parser {
        return this.factory.parser(file)!;
    }

    public lexerFile(fileName: string): LexerFile {
        return new LexerFile(this.factory, fileName);
    }

    public lexer(file: LexerFile): Lexer {
        return new Lexer(this.factory, file);
    }

    /**
     * Create RuleFunction per rule and update sempreds, actions of parser output object with stuff found in r.
     */
    public buildRuleFunction(parser: Parser, r: Rule): void {
        const ruleFunction = this.rule(r);
        parser.funcs.push(ruleFunction);
        this.pushCurrentRule(ruleFunction);
        ruleFunction.fillNamedActions(this.factory, r);

        if (r instanceof LeftRecursiveRule) {
            this.buildLeftRecursiveRuleFunction({ parser, r, ruleFunction });
        } else {
            this.buildNormalRuleFunction(r, ruleFunction);
        }

        for (const a of r.actions) {
            if (a instanceof PredAST) {
                let rsf = parser.sempredFuncs.get(r);
                if (rsf === undefined) {
                    rsf = new RuleSempredFunction({ factory: this.factory, r, ctxType: ruleFunction.ctxType });
                    parser.sempredFuncs.set(r, rsf);
                }
                rsf.actions.set(this.grammar.sempreds.get(a) ?? 0, this.createSempredAction(a));
            }
        }

        this.popCurrentRule();
    }

    public buildLeftRecursiveRuleFunction(
        { parser, r, ruleFunction }: IBuildLeftRecursiveRuleFunctionParameters): void {
        this.buildNormalRuleFunction(r, ruleFunction);

        // Now inject code to start alts.
        const gen = this.factory.getGenerator()!;
        const targetGenerator = gen.targetGenerator;

        // Pick out alt(s) for primaries.
        const outerAlt = ruleFunction.code[0] as CodeBlockForOuterMostAlt;
        const primaryAltsCode = new Array<CodeBlockForAlt>();
        const primaryStuff = outerAlt.ops[0];
        if (primaryStuff instanceof Choice) {
            const primaryAltBlock = primaryStuff;
            primaryAltsCode.push(...primaryAltBlock.alts);
        } else {
            // Just a single alt I guess; no block.
            primaryAltsCode.push(primaryStuff as CodeBlockForAlt);
        }

        // Pick out alt(s) for op alts.
        const opAltStarBlock = outerAlt.ops[1] as StarBlock;
        const altForOpAltBlock = opAltStarBlock.alts[0];
        const opAltsCode = new Array<CodeBlockForAlt>();
        const opStuff = altForOpAltBlock.ops[0];
        if (opStuff instanceof AltBlock) {
            const opAltBlock = opStuff;
            opAltsCode.push(...opAltBlock.alts);
        } else {
            // Just a single alt I guess; no block.
            opAltsCode.push(opStuff as CodeBlockForAlt);
        }

        // Insert code in front of each primary alt to create specialized ctx if there was a label.
        for (let i = 0; i < primaryAltsCode.length; i++) {
            const altInfo = r.recPrimaryAlts[i];
            if (altInfo.altLabel === undefined) {
                continue;
            }

            const code = targetGenerator.renderRecRuleReplaceContext(Utils.capitalize(altInfo.altLabel));
            const altAction = new Action(this.factory, ruleFunction.altLabelCtxs!.get(altInfo.altLabel), code);
            const alt = primaryAltsCode[i];
            alt.insertOp(0, altAction);
        }

        // Insert code to set ctx.stop after primary block and before op * loop.
        let code = targetGenerator.renderRecRuleSetStopToken();
        const setStopTokenAction = new Action(this.factory, ruleFunction.ruleCtx, code);
        outerAlt.insertOp(1, setStopTokenAction);

        // Insert code to set previous context at start of * loop.
        code = targetGenerator.renderRecRuleSetPrevCtx();
        const setPrevCtxAction = new Action(this.factory, ruleFunction.ruleCtx, code);
        opAltStarBlock.addIterationOp(setPrevCtxAction);

        // Insert code in front of each op alt to create specialized ctx if there was an alt label.
        const altInfos = Array.from(r.recOpAlts.values());
        for (let i = 0; i < opAltsCode.length; i++) {
            const altInfo = altInfos[i];

            if (altInfo.altLabel !== undefined) {
                code = targetGenerator.renderRecRuleLabeledAltStartAction({
                    parserName: parser.name,
                    ruleName: r.name,
                    currentAltLabel: altInfo.altLabel,
                    label: altInfo.leftRecursiveRuleRefLabel,
                    isListLabel: altInfo.isListLabel,
                });
            } else {
                code = targetGenerator.renderRecRuleAltStartAction({
                    parserName: parser.name,
                    ruleName: r.name,
                    ctxName: r.name,
                    label: altInfo.leftRecursiveRuleRefLabel,
                    isListLabel: altInfo.isListLabel,
                });
            }

            const decl = ruleFunction.altLabelCtxs!.get(altInfo.altLabel!)!;
            const altAction = new Action(this.factory, decl, code);
            opAltsCode[i].insertOp(0, altAction);
        }
    }

    public buildNormalRuleFunction(r: Rule, ruleFunction: RuleFunction): void {
        const gen = this.factory.getGenerator()!;

        // Trigger factory functions for rule alts, elements.
        const blk = r.ast.getFirstChildWithType(ANTLRv4Parser.BLOCK) as GrammarAST;
        const nodes = new CommonTreeNodeStream(blk);
        this.walker = new SourceGenTriggers({ errorManager: this.errorManager, input: nodes, controller: this });

        // Walk AST of rule alts/elements.
        ruleFunction.code = this.walker.block(null, null)!;
        ruleFunction.hasLookaheadBlock = this.walker.hasLookaheadBlock;
        ruleFunction.ctxType = gen.targetGenerator.getRuleFunctionContextStructName(r);
        ruleFunction.postamble = this.rulePostamble(ruleFunction, r);
    }

    public buildLexerRuleActions(lexer: Lexer, r: Rule): void {
        if (r.actions.length === 0) {
            return;
        }

        const gen = this.factory.getGenerator()!;
        const ctxType = gen.targetGenerator.lexerRuleContext;
        const raf = lexer.actionFuncs.get(r) ?? new RuleActionFunction({ factory: this.factory, r, ctxType });

        for (const a of r.actions) {
            if (a instanceof PredAST) {
                const p = a;
                let rsf = lexer.sempredFuncs.get(r);
                if (!rsf) {
                    rsf = new RuleSempredFunction({ factory: this.factory, r, ctxType });
                    lexer.sempredFuncs.set(r, rsf);
                }
                rsf.actions.set(this.grammar.sempreds.get(p) ?? 0, this.createSempredAction(p));
            } else if (a.getType() === ANTLRv4Parser.ACTION) {
                raf.actions.set(this.grammar.lexerActions.get(a) ?? 0, new Action(this.factory, a));
            }
        }

        if (raf.actions.size > 0 && !lexer.actionFuncs.has(r)) {
            // Only add to lexer if the function actually contains actions.
            lexer.actionFuncs.set(r, raf);
        }
    }

    public rule(r: Rule): RuleFunction {
        return this.factory.rule(r)!;
    }

    public rulePostamble(ruleFunction: RuleFunction, r: Rule): SrcOp[] {
        return this.factory.rulePostamble(ruleFunction, r)!;
    }

    public alternative(alt: Alternative, outerMost: boolean): CodeBlockForAlt {
        return this.factory.alternative(alt, outerMost)!;
    }

    public finishAlternative({ blk, ops }: IFinishAlternativeParameters): CodeBlockForAlt {
        return this.factory.finishAlternative(blk, ops);
    }

    public ruleRef(parameters: IElementRefParameters): SrcOp[] {
        return this.factory.ruleRef(parameters)!;
    }

    public tokenRef(parameters: IElementRefParameters): Array<SrcOp | null> {
        return this.factory.tokenRef(parameters);
    }

    public stringRef(id: GrammarAST, label: GrammarAST | null): Array<SrcOp | null> {
        return this.factory.stringRef(id, label);
    }

    /** (A|B|C) possibly with ebnfRoot and label. */
    public set(parameters: ISetMatchParameters): Array<SrcOp | null> {
        return this.factory.set(parameters);
    }

    public epsilon(alt: Alternative, outerMost: boolean): CodeBlockForAlt {
        return this.factory.epsilon(alt, outerMost)!;
    }

    public wildcard(ast: GrammarAST, labelAST: GrammarAST | null): SrcOp[] {
        return this.factory.wildcard(ast, labelAST)!;
    }

    public action(ast: ActionAST): SrcOp[] {
        return this.factory.action(ast)!;
    }

    public sempred(ast: ActionAST): SrcOp[] {
        return this.factory.sempred(ast)!;
    }

    public getChoiceBlock(parameters: IChoiceBlockParameters): Choice {
        return this.factory.getChoiceBlock(parameters)!;
    }

    public getEBNFBlock(ebnfRoot: GrammarAST | null, alts: CodeBlockForAlt[]): Choice {
        return this.factory.getEBNFBlock(ebnfRoot, alts)!;
    }

    public needsImplicitLabel(id: GrammarAST, op: ILabeledOp): boolean {
        return this.factory.needsImplicitLabel(id, op);
    }

    public get currentRuleFunction(): RuleFunction | undefined {
        if (this.currentRuleStack.length > 0) {
            return this.currentRuleStack[this.currentRuleStack.length - 1];
        }

        return undefined;
    }

    private createSempredAction(ast: PredAST): Action {
        if (ast instanceof PrecedencePredicateAST) {
            const targetGenerator = this.factory.getGenerator()!.targetGenerator;
            const lines = targetGenerator.renderPrecedencePredicate(ast.precedence);
            const action = new Action(this.factory);
            action.chunks.push(new ActionText(undefined, lines));

            return action;
        }

        return new Action(this.factory, ast);
    }

    private pushCurrentRule(r: RuleFunction): void {
        this.currentRuleStack.push(r);
    }

    private popCurrentRule(): RuleFunction | null {
        if (this.currentRuleStack.length > 0) {
            return this.currentRuleStack.pop()!;
        }

        return null;
    }

}
