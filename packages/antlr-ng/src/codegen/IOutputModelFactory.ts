/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IntervalSet } from "antlr4ng";

import type { IGenerationOptions } from "../config/config.js";
import type { Alternative } from "../tool/Alternative.js";
import type { Grammar } from "../tool/Grammar.js";
import type { Rule } from "../tool/Rule.js";
import type { ActionAST } from "../tool/ast/ActionAST.js";
import type { BlockAST } from "../tool/ast/BlockAST.js";
import type { GrammarAST } from "../tool/ast/GrammarAST.js";
import type { CodeGenerator } from "./CodeGenerator.js";
import type { OutputModelController } from "./OutputModelController.js";
import type { Choice } from "./model/Choice.js";
import type { CodeBlockForAlt } from "./model/CodeBlockForAlt.js";
import type { ILabeledOp } from "./model/ILabeledOp.js";
import type { Lexer } from "./model/Lexer.js";
import type { LexerFile } from "./model/LexerFile.js";
import type { Parser } from "./model/Parser.js";
import type { ParserFile } from "./model/ParserFile.js";
import type { RuleFunction } from "./model/RuleFunction.js";
import type { SrcOp } from "./model/SrcOp.js";
import type { CodeBlock } from "./model/decl/CodeBlock.js";

/** The parameters for a rule or token reference. */
export interface IElementRefParameters {
    /** The AST node of the reference. */
    id: GrammarAST;

    /** The label of the reference, if there is one. */
    label: GrammarAST | null;

    /** The argument action of the reference, if there is one. */
    args: GrammarAST | null;
}

/** The parameters for a set match. */
export interface ISetMatchParameters {
    /** The AST node of the set. */
    setAST: GrammarAST;

    /** The label of the set, if there is one. */
    label: GrammarAST | null;

    /** Whether the set is inverted (`~`). */
    invert: boolean;
}

/** The parameters for a choice block (a block without an EBNF operator). */
export interface IChoiceBlockParameters {
    /** The AST node of the block. */
    blkAST: BlockAST;

    /** The code blocks of the alternatives in the block. */
    alts: CodeBlockForAlt[];

    /** The label of the block, if there is one. */
    label: GrammarAST | null;
}

export interface IOutputModelFactory {
    readonly grammar: Grammar;

    readonly controller: OutputModelController;

    getGenerator(): CodeGenerator | undefined;

    parserFile(fileName: string, options: IGenerationOptions): ParserFile | undefined;

    parser(file: ParserFile): Parser | undefined;

    lexerFile(fileName: string): LexerFile | undefined;

    lexer(file: LexerFile): Lexer | undefined;

    rule(r: Rule): RuleFunction | undefined;

    rulePostamble(func: RuleFunction, r: Rule): SrcOp[] | undefined;

    // Element triggers.

    alternative(alt: Alternative, outerMost: boolean): CodeBlockForAlt | undefined;

    finishAlternative(blk: CodeBlockForAlt, ops: Array<SrcOp | null>): CodeBlockForAlt;

    epsilon(alt: Alternative, outerMost: boolean): CodeBlockForAlt | undefined;

    ruleRef(parameters: IElementRefParameters): SrcOp[] | undefined;

    tokenRef(parameters: IElementRefParameters): Array<SrcOp | null>;

    stringRef(ID: GrammarAST, label: GrammarAST | null): Array<SrcOp | null>;

    set(parameters: ISetMatchParameters): Array<SrcOp | null>;

    wildcard(ast: GrammarAST, labelAST: GrammarAST | null): SrcOp[] | undefined;

    action(ast: ActionAST): SrcOp[] | undefined;

    sempred(ast: ActionAST): SrcOp[] | undefined;

    getChoiceBlock(parameters: IChoiceBlockParameters): Choice | undefined;

    getEBNFBlock(ebnfRoot: GrammarAST | null, alts: CodeBlockForAlt[]): Choice | undefined;

    getLL1ChoiceBlock(blkAST: BlockAST, alts: CodeBlockForAlt[]): Choice | undefined;

    getComplexChoiceBlock(blkAST: BlockAST, alts: CodeBlockForAlt[]): Choice | undefined;

    getLL1EBNFBlock(ebnfRoot: GrammarAST, alts: CodeBlockForAlt[]): Choice | undefined;

    getComplexEBNFBlock(ebnfRoot: GrammarAST, alts: CodeBlockForAlt[]): Choice | undefined;

    getLL1Test(look: IntervalSet, blkAST: GrammarAST): SrcOp[] | undefined;

    needsImplicitLabel(ID: GrammarAST, op: ILabeledOp): boolean;

    // Context info.

    getCurrentRuleFunction(): RuleFunction | undefined;

    getCurrentOuterMostAlt(): Alternative | undefined;

    getCurrentBlock(): CodeBlock | undefined;
}
