/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/* eslint-disable jsdoc/require-param, jsdoc/require-returns */

import {
    ActionTransition, ATN, ATNState, AtomTransition, BasicState, CodePointTransitions, CommonToken, HashMap,
    IntervalSet, IntStream, Lexer, LexerAction, LexerChannelAction, LexerCustomAction, LexerModeAction, LexerMoreAction,
    LexerPopModeAction, LexerPushModeAction, LexerSkipAction, LexerTypeAction, NotSetTransition, SetTransition, Token,
    TokensStartState, Transition
} from "antlr4ng";

import { Constants } from "../Constants.js";
import type { ITargetGenerator, Lines } from "../codegen/ITargetGenerator.js";
import { ANTLRv4Parser } from "../generated/ANTLRv4Parser.js";
import { CharSupport } from "../misc/CharSupport.js";
import { EscapeSequenceParsing, ResultType } from "../misc/EscapeSequenceParsing.js";
import { Character } from "../support/Character.js";
import { IssueCode } from "../tool/Issues.js";
import { LexerGrammar } from "../tool/LexerGrammar.js";
import { ActionAST } from "../tool/ast/ActionAST.js";
import { GrammarAST } from "../tool/ast/GrammarAST.js";
import { RangeAST } from "../tool/ast/RangeAST.js";
import { TerminalAST } from "../tool/ast/TerminalAST.js";
import type { CommonTree } from "../tree/CommonTree.js";
import { ATNOptimizer } from "./ATNOptimizer.js";
import type { IRuleParameters, ISetParameters, IStatePair } from "./IATNFactory.js";
import { ICharSetParseState, Mode } from "./ICharsetParserState.js";
import { ParserATNFactory } from "./ParserATNFactory.js";
import { RangeBorderCharactersData } from "./RangeBorderCharactersData.js";

interface ICharactersDataCheckStatus {
    collision: boolean;
    notImpliedCharacters: boolean;
}

/** The parameters for checking the borders of a range. */
interface IRangeCheckParameters {
    /** The AST node of the start of the range. */
    leftNode: GrammarAST;

    /** The AST node of the end of the range. */
    rightNode: GrammarAST;

    /** The code point of the start of the range, or -1 if it is invalid. */
    leftValue: number;

    /** The code point of the end of the range, or -1 if it is invalid. */
    rightValue: number;
}

/** The parameters for adding a range of code points to a set. */
interface IRangeAddParameters {
    /** The AST node of the whole set, used to report collisions. Defaults to `ast`. */
    rootAST?: GrammarAST;

    /** The AST node of the range, used to report issues. */
    ast: GrammarAST;

    /** The set to add the range to. */
    set: IntervalSet;

    /** The first code point of the range. */
    from: number;

    /** The last code point of the range. */
    to: number;

    /** Whether to add the other case of the characters too. Defaults to the setting of the current rule. */
    caseInsensitive?: boolean;

    /** The result of a previous check of the same range, to avoid reporting an issue twice. */
    previousStatus?: ICharactersDataCheckStatus;
}

/** The state of parsing a character set literal. */
interface ICharSetParseContext {
    /** The AST node of the character set literal, used to report issues. */
    charSetAST: GrammarAST;

    /** The set to add the parsed code points to. */
    set: IntervalSet;

    /** The current state of the parser. */
    state: ICharSetParseState;
}

/** The parameters for creating a transition for a range of code points. */
interface ITransitionParameters {
    /** The target state of the transition. */
    target: ATNState;

    /** The first code point of the range. */
    from: number;

    /** The last code point of the range. */
    to: number;

    /** The AST node of the range, used to report issues. */
    tree: CommonTree;
}

export class LexerATNFactory extends ParserATNFactory {

    /** Lexer commands without argument. Used when there is no target generator. */
    private static readonly commands = new Set<string>(Constants.LexerCommands);

    /** Lexer commands with an argument. Used when there is no target generator. */
    private static readonly callCommands = new Set<string>(Constants.LexerCallCommands);

    /** Maps from an action index to a {@link LexerAction} object. */
    private indexToActionMap = new Map<number, LexerAction>();

    /** Maps from a {@link LexerAction} object to the action index. */
    private actionToIndexMap = new HashMap<LexerAction, number>();

    private readonly ruleCommands = new Array<string>();

    public constructor(g: LexerGrammar, private targetGenerator?: ITargetGenerator) {
        super(g);
    }

    public override createATN(): ATN {
        // Build all start states (one per mode).
        for (const [modeName] of (this.g as LexerGrammar).modes) {
            // Create s0, start state; implied Tokens rule node.
            const startState = this.newState(TokensStartState);
            this.atn.modeNameToStartState.set(modeName, startState);
            this.atn.modeToStartState.push(startState);
            this.atn.defineDecisionState(startState);
        }

        // Init action, rule->token_type map.
        this.atn.ruleToTokenType = new Array<number>(this.g.rules.size);
        for (const r of this.g.rules.values()) {
            this.atn.ruleToTokenType[r.index] = this.g.getTokenType(r.name);
        }

        // Create atn for each rule.
        this.doCreateATN(Array.from(this.g.rules.values()));

        this.atn.lexerActions = new Array<LexerAction>(this.indexToActionMap.size);
        for (const [index, value] of this.indexToActionMap.entries()) {
            this.atn.lexerActions[index] = value;
        }

        // Link mode start state to each token rule.
        for (const [modeName] of (this.g as LexerGrammar).modes) {
            const rules = (this.g as LexerGrammar).modes.get(modeName)!;
            const startState = this.atn.modeNameToStartState.get(modeName) ?? null;
            for (const r of rules) {
                if (!r.isFragment()) {
                    const s = this.atn.ruleToStartState[r.index]!;
                    this.epsilon(startState, s);
                }
            }
        }

        ATNOptimizer.optimize(this.g, this.atn);
        this.checkEpsilonClosure();

        return this.atn;
    }

    public override rule(parameters: IRuleParameters): IStatePair {
        this.ruleCommands.splice(0, this.ruleCommands.length);

        return super.rule(parameters);
    }

    public override action(action: ActionAST | string): IStatePair;
    public override action(node: GrammarAST, lexerAction: LexerAction): IStatePair;
    public override action(...args: unknown[]): IStatePair {
        let node;
        let lexerAction;

        if (args.length === 1) {
            if (typeof args[0] === "string") {
                const [action] = args as [string];

                if (action.trim().length === 0) {
                    const left = this.newState(BasicState);
                    const right = this.newState(BasicState);
                    this.epsilon(left, right);

                    return { left, right };
                }

                // Define action AST for this rule as if we had found in grammar.
                node = new ActionAST(CommonToken.fromType(ANTLRv4Parser.ACTION, action));
                this.currentRule!.defineActionInAlt(this.currentOuterAlt, node);
            } else {
                [node] = args as [ActionAST];
            }

            const ruleIndex = this.currentRule!.index;
            const actionIndex = this.g.lexerActions.get(node)!;
            lexerAction = new LexerCustomAction(ruleIndex, actionIndex);
        } else {
            [node, lexerAction] = args as [GrammarAST, LexerAction];
        }

        const left = this.newState(BasicState);
        const right = this.newState(BasicState);
        const isCtxDependent = false;
        const lexerActionIndex = this.getLexerActionIndex(lexerAction);
        const a = new ActionTransition(right, this.currentRule!.index, lexerActionIndex, isCtxDependent);
        left.addTransition(a);
        node.atnState = left;

        return { left, right };
    }

    public override lexerAltCommands(alt: IStatePair, commands: IStatePair): IStatePair {
        this.epsilon(alt.right, commands.left!);

        return { left: alt.left, right: commands.right };
    }

    public override lexerCallCommand(id: GrammarAST, arg: GrammarAST): IStatePair {
        return this.lexerCallCommandOrCommand(id, arg);
    }

    public override lexerCommand(id: GrammarAST): IStatePair {
        return this.lexerCallCommandOrCommand(id);
    }

    public override range(a: GrammarAST, b: GrammarAST): IStatePair {
        const left = this.newState(BasicState);
        const right = this.newState(BasicState);
        const t1 = CharSupport.getCharValueFromGrammarCharLiteral(a.getText());
        const t2 = CharSupport.getCharValueFromGrammarCharLiteral(b.getText());
        if (this.checkRange({ leftNode: a, rightNode: b, leftValue: t1, rightValue: t2 })) {
            left.addTransition(this.createTransition({ target: right, from: t1, to: t2, tree: a }));
        }
        a.atnState = left;
        b.atnState = left;

        return { left, right };
    }

    public override set(parameters: ISetParameters): IStatePair {
        const { associatedAST, alts, invert } = parameters;
        const left = this.newState(BasicState);
        const right = this.newState(BasicState);
        const set = new IntervalSet();

        for (const t of alts) {
            if (t.getType() === ANTLRv4Parser.RANGE) {
                const a = CharSupport.getCharValueFromGrammarCharLiteral(t.children[0].getText());
                const b = CharSupport.getCharValueFromGrammarCharLiteral(t.children[1].getText());
                const leftNode = t.children[0] as GrammarAST;
                const rightNode = t.children[1] as GrammarAST;
                if (this.checkRange({ leftNode, rightNode, leftValue: a, rightValue: b })) {
                    this.checkRangeAndAddToSet({ rootAST: associatedAST, ast: t, set, from: a, to: b });
                }
            } else if (t.getType() === ANTLRv4Parser.LEXER_CHAR_SET) {
                set.addSet(this.getSetFromCharSetLiteral(t));
            } else if (t.getType() === ANTLRv4Parser.STRING_LITERAL) {
                const c = CharSupport.getCharValueFromGrammarCharLiteral(t.getText());
                if (c !== -1) {
                    this.checkRangeAndAddToSet({ ast: associatedAST, set, from: c, to: c });
                } else {
                    this.g.tool.errorManager.grammarError(IssueCode.InvalidLiteralInLexerSet,
                        this.g.fileName, t.token!, t.getText());
                }
            } else if (t.getType() === ANTLRv4Parser.TOKEN_REF) {
                this.g.tool.errorManager.grammarError(IssueCode.UnsupportedReferenceInLexerSet,
                    this.g.fileName, t.token!, t.getText());
            }
        }

        if (invert) {
            left.addTransition(new NotSetTransition(right, set));
        } else {
            let transition: Transition;
            const intervals = Array.from(set);
            if (intervals.length === 1) {
                const interval = intervals[0];
                transition = CodePointTransitions.createWithCodePointRange(right, interval.start, interval.stop);
            } else {
                transition = new SetTransition(right, set);
            }

            left.addTransition(transition);
        }
        associatedAST.atnState = left;

        return { left, right };
    }

    /**
     * For a lexer, a string is a sequence of char to match.  That is, "fog" is treated as 'f' 'o' 'g' not as a
     * single transition in the DFA. Machine== o-'f'->o-'o'->o-'g'->o and has n+1 states for n characters.
     * If "caseInsensitive" option is enabled, "fog" will be treated as o-('f'|'F') -> o-('o'|'O') -> o-('g'|'G').
     */
    public override stringLiteral(stringLiteralAST: TerminalAST): IStatePair {
        const chars = stringLiteralAST.getText();
        const left = this.newState(BasicState);
        let right: ATNState | null;
        const s = CharSupport.getStringFromGrammarStringLiteral({
            literal: chars, grammar: this.g, position: stringLiteralAST.token,
        });
        if (s === null) {
            return { left, right: left };
        }

        let prev = left;
        right = null;
        for (const char of s) {
            right = this.newState(BasicState);
            const codePoint = char.codePointAt(0)!;
            prev.addTransition(this.createTransition({
                target: right, from: codePoint, to: codePoint, tree: stringLiteralAST
            }));
            prev = right;
        }
        stringLiteralAST.atnState = left;

        return { left, right };
    }

    /** `[Aa\t \u1234a-z\]\p{Letter}\-]` char sets */
    public override charSetLiteral(charSetAST: GrammarAST): IStatePair {
        const left = this.newState(BasicState);
        const right = this.newState(BasicState);
        const set = this.getSetFromCharSetLiteral(charSetAST);

        left.addTransition(new SetTransition(right, set));
        charSetAST.atnState = left;

        return { left, right };
    }

    public override tokenRef(node: TerminalAST): IStatePair | null {
        // Ref to EOF in lexer yields char transition on -1
        if (node.getText() === "EOF") {
            const left = this.newState(BasicState);
            const right = this.newState(BasicState);
            left.addTransition(new AtomTransition(right, IntStream.EOF));

            return { left, right };
        }

        return this._ruleRef(node);
    }

    private getSetFromCharSetLiteral(charSetAST: GrammarAST): IntervalSet {
        let text = charSetAST.getText();
        text = text.substring(1, text.length - 1);
        const set = new IntervalSet();
        const context: ICharSetParseContext = { charSetAST, set, state: ICharSetParseState.none };

        for (let i = 0; i < text.length;) {
            const state = context.state;
            if (state.mode === Mode.Error) {
                return new IntervalSet();
            }

            const c = text.codePointAt(i)!;
            let offset = Character.charCount(c);
            if (c === 0x5C) { // \
                const escapeParseResult = EscapeSequenceParsing.parseEscape(text, i);

                switch (escapeParseResult.type) {
                    case ResultType.Invalid: {
                        const invalid = text.substring(escapeParseResult.startOffset,
                            escapeParseResult.startOffset + escapeParseResult.parseLength);
                        this.g.tool.errorManager.grammarError(IssueCode.InvalidEscapeSequence,
                            this.g.fileName, charSetAST.token!, invalid);
                        context.state = ICharSetParseState.error;

                        break;
                    }

                    case ResultType.CodePoint: {
                        context.state = this.applyPrevStateAndMoveToCodePoint(context, escapeParseResult.codePoint);

                        break;
                    }

                    case ResultType.Property: {
                        context.state = this.applyPrevStateAndMoveToProperty(context,
                            escapeParseResult.propertyIntervalSet);

                        break;
                    }

                    default:
                }
                offset = escapeParseResult.parseLength;
            } else {
                if (c === 0x2D && !state.inRange && i !== 0 && i !== text.length - 1 && state.mode !== Mode.None) {
                    if (state.mode === Mode.PrevProperty) {
                        this.g.tool.errorManager.grammarError(IssueCode.UnicodePropertyNotAllowedInRange,
                            this.g.fileName, charSetAST.token!, charSetAST.getText());
                        context.state = ICharSetParseState.error;
                    } else {
                        context.state = {
                            mode: state.mode,
                            inRange: true,
                            prevCodePoint: state.prevCodePoint,
                            prevProperty: state.prevProperty
                        };
                    }
                } else {
                    context.state = this.applyPrevStateAndMoveToCodePoint(context, c);
                }
            }

            i += offset;
        }

        if (context.state.mode === Mode.Error) {
            return new IntervalSet();
        }

        // Whether or not we were in a range, we'll add the last code point found to the set.
        this.applyPrevState(context);

        if (set.length === 0) {
            this.g.tool.errorManager.grammarError(IssueCode.EmptyStringAndSetsNotAllowed, this.g.fileName,
                charSetAST.token!, "[]");
        }

        return set;
    }

    private getLexerActionIndex(lexerAction: LexerAction): number {
        let lexerActionIndex = this.actionToIndexMap.get(lexerAction);
        if (lexerActionIndex === undefined) {
            lexerActionIndex = this.actionToIndexMap.size;
            this.actionToIndexMap.set(lexerAction, lexerActionIndex);
            this.indexToActionMap.set(lexerActionIndex, lexerAction);
        }

        return lexerActionIndex;
    }

    private checkRange(parameters: IRangeCheckParameters): boolean {
        const { leftNode, rightNode, leftValue, rightValue } = parameters;
        let result = true;
        if (leftValue === -1) {
            result = false;
            this.g.tool.errorManager.grammarError(IssueCode.InvalidLiteralInLexerSet, this.g.fileName,
                leftNode.token!, leftNode.getText());
        }

        if (rightValue === -1) {
            result = false;
            this.g.tool.errorManager.grammarError(IssueCode.InvalidLiteralInLexerSet, this.g.fileName,
                rightNode.token!, rightNode.getText());
        }

        if (!result) {
            return false;
        }

        if (rightValue < leftValue) {
            this.g.tool.errorManager.grammarError(IssueCode.EmptyStringAndSetsNotAllowed, this.g.fileName,
                leftNode.parent!.token!, leftNode.getText() + ".." + rightNode.getText());

            return false;
        }

        return true;
    }

    /**
     * Gets the renderer for a lexer command. Without a target generator, the code of the command is not needed (it is
     * not part of the ATN), so a placeholder is rendered for the known commands.
     *
     * @param name The name of the command.
     * @param arg The argument of the command, if it is a call command.
     *
     * @returns The renderer, or undefined if the command does not exist (with or without argument).
     */
    private getLexerCommandRenderer(name: string, arg?: string): ((arg: string) => Lines) | (() => Lines) | undefined {
        if (this.targetGenerator) {
            return this.targetGenerator.getLexerCommandRenderer(name, arg);
        }

        if (arg !== undefined) {
            return LexerATNFactory.callCommands.has(name)
                ? (value: string): Lines => { return [`${name}(${value})`]; }
                : undefined;
        }

        return LexerATNFactory.commands.has(name) ? (): Lines => { return [`${name}()`]; } : undefined;
    }

    private lexerCallCommandOrCommand(id: GrammarAST, arg?: GrammarAST): IStatePair {
        const lexerAction = this.createLexerAction(id, arg);
        if (lexerAction) {
            return this.action(id, lexerAction);
        }

        // Fall back to standard action generation for the command.
        const callCommand = arg !== undefined;
        if (callCommand) {
            const method = this.getLexerCommandRenderer(id.getText(), arg.getText());
            if (!method) {
                // Check if the command just doesn't expect parameters (i.e. is not a call command).
                const temp = this.getLexerCommandRenderer(id.getText());
                if (temp) {
                    this.g.tool.errorManager.grammarError(IssueCode.UnwantedLexerCommandArgument, this.g.fileName,
                        id.token!, id.getText());
                } else {
                    this.g.tool.errorManager.grammarError(IssueCode.InvalidLexerCommand, this.g.fileName, id.token!,
                        id.getText());
                }

                return this.epsilon(id);
            }

            return this.action(method(arg.getText()).join("\n"));
        } else {
            const method = this.getLexerCommandRenderer(id.getText()) as (() => Lines) | undefined;
            if (!method) {
                // Check if the command is a call command (i.e. expects an argument).
                const temp = this.getLexerCommandRenderer(id.getText(), "");
                if (temp) {
                    this.g.tool.errorManager.grammarError(IssueCode.MissingLexerCommandArgument, this.g.fileName,
                        id.token!, id.getText());
                } else {
                    this.g.tool.errorManager.grammarError(IssueCode.InvalidLexerCommand, this.g.fileName, id.token!,
                        id.getText());
                }

                return this.epsilon(id);
            }

            return this.action(method().join("\n"));
        }
    }

    private applyPrevStateAndMoveToCodePoint(context: ICharSetParseContext, codePoint: number): ICharSetParseState {
        const { charSetAST, set } = context;
        let state = context.state;
        if (state.inRange) {
            if (state.prevCodePoint > codePoint) {
                this.g.tool.errorManager.grammarError(IssueCode.EmptyStringAndSetsNotAllowed, this.g.fileName,
                    charSetAST.token!, CharSupport.getRangeEscapedString(state.prevCodePoint, codePoint));
            }

            this.checkRangeAndAddToSet({ ast: charSetAST, set, from: state.prevCodePoint, to: codePoint });
            state = ICharSetParseState.none;
        } else {
            this.applyPrevState(context);
            state = {
                mode: Mode.PrevCodePoint,
                inRange: false,
                prevCodePoint: codePoint,
                prevProperty: new IntervalSet()
            };
        }

        return state;
    }

    private applyPrevStateAndMoveToProperty(context: ICharSetParseContext, property: IntervalSet): ICharSetParseState {
        const { charSetAST } = context;
        if (context.state.inRange) {
            this.g.tool.errorManager.grammarError(IssueCode.UnicodePropertyNotAllowedInRange, this.g.fileName,
                charSetAST.token!, charSetAST.getText());

            return ICharSetParseState.error;
        }

        this.applyPrevState(context);

        return { mode: Mode.PrevProperty, inRange: false, prevCodePoint: -1, prevProperty: property };
    }

    private applyPrevState(context: ICharSetParseContext): void {
        const { charSetAST, set, state } = context;
        switch (state.mode) {
            case Mode.None:
            case Mode.Error: {
                break;
            }

            case Mode.PrevCodePoint: {
                this.checkRangeAndAddToSet({
                    ast: charSetAST, set, from: state.prevCodePoint, to: state.prevCodePoint
                });
                break;
            }

            case Mode.PrevProperty: {
                set.addSet(state.prevProperty);
                break;
            }

            default:

        }
    }

    private checkRangeAndAddToSet(parameters: IRangeAddParameters): ICharactersDataCheckStatus {
        const { ast, set, from, to, previousStatus } = parameters;
        const rootAST = parameters.rootAST ?? ast;
        const caseInsensitive = parameters.caseInsensitive ?? this.currentRule!.caseInsensitive;

        let status: ICharactersDataCheckStatus;
        const charactersData = RangeBorderCharactersData.getAndCheckCharactersData({
            from,
            to,
            grammar: this.g,
            tree: ast,
            reportRangeContainsNotImpliedCharacters: !(previousStatus?.notImpliedCharacters ?? false),
        });

        if (caseInsensitive) {
            status = { collision: false, notImpliedCharacters: charactersData.mixOfLowerAndUpperCharCase };
            if (charactersData.isSingleRange()) {
                status = this.checkRangeAndAddToSet({
                    rootAST, ast, set, from, to, caseInsensitive: false, previousStatus: status
                });
            } else {
                status = this.checkRangeAndAddToSet({
                    rootAST, ast, set, from: charactersData.lowerFrom, to: charactersData.lowerTo,
                    caseInsensitive: false, previousStatus: status
                });

                // Don't report similar warning twice
                status = this.checkRangeAndAddToSet({
                    rootAST, ast, set, from: charactersData.upperFrom, to: charactersData.upperTo,
                    caseInsensitive: false, previousStatus: status
                });
            }
        } else {
            let charactersCollision = previousStatus?.collision ?? false;
            if (!charactersCollision) {
                for (let i = from; i <= to; i++) {
                    if (set.contains(i)) {
                        let setText: string;
                        if (rootAST.children.length === 0) {
                            setText = rootAST.getText()!;
                        } else {
                            setText = "";
                            for (const child of rootAST.children) {
                                if (child instanceof RangeAST) {
                                    setText += (child.children[0].getText()) + "..";
                                    setText += (child).children[1].getText();
                                } else {
                                    setText += (child as GrammarAST).getText();
                                }

                                setText += " | ";
                            }
                            setText = setText.substring(0, setText.length - 3);
                        }

                        const charsString = (from === to)
                            ? String.fromCodePoint(from)
                            : String.fromCodePoint(from) + "-" + String.fromCodePoint(to);
                        this.g.tool.errorManager.grammarError(IssueCode.CharactersCollisionInSet,
                            this.g.fileName, ast.token!, charsString, setText);
                        charactersCollision = true;

                        break;
                    }
                }
            }

            status = {
                collision: charactersCollision,
                notImpliedCharacters: charactersData.mixOfLowerAndUpperCharCase
            };
            set.addRange(from, to);
        }

        return status;
    }

    private createTransition(parameters: ITransitionParameters): Transition {
        const { target, from, to, tree } = parameters;
        const charactersData = RangeBorderCharactersData.getAndCheckCharactersData({
            from, to, grammar: this.g, tree, reportRangeContainsNotImpliedCharacters: true
        });
        if (this.currentRule!.caseInsensitive) {
            if (charactersData.isSingleRange()) {
                return CodePointTransitions.createWithCodePointRange(target, from, to);
            } else {
                const intervalSet = new IntervalSet();
                intervalSet.addRange(charactersData.lowerFrom, charactersData.lowerTo);
                intervalSet.addRange(charactersData.upperFrom, charactersData.upperTo);

                return new SetTransition(target, intervalSet);
            }
        } else {
            return CodePointTransitions.createWithCodePointRange(target, from, to);
        }
    }

    private createLexerAction(id: GrammarAST, arg?: GrammarAST): LexerAction | undefined {
        const command = id.getText();
        this.checkCommands(command, id.token!);

        switch (command) {
            case "skip": {
                if (!arg) {
                    return LexerSkipAction.instance;
                }

                break;
            }

            case "more": {
                if (!arg) {
                    return LexerMoreAction.instance;
                }

                break;
            }

            case "popMode": {
                if (!arg) {
                    return LexerPopModeAction.instance;
                }

                break;
            }

            default: {
                if (arg) {
                    const name = arg.getText();
                    switch (command) {
                        case "mode": {
                            const mode = this.getModeConstantValue(name, arg.token);
                            if (mode === undefined) {
                                return undefined;
                            }

                            return new LexerModeAction(mode);
                        }

                        case "pushMode": {
                            const mode = this.getModeConstantValue(name, arg.token);
                            if (mode === undefined) {
                                return undefined;
                            }

                            return new LexerPushModeAction(mode);
                        }

                        case "type": {
                            const type = this.getTokenConstantValue(name, arg.token);
                            if (type === undefined) {
                                return undefined;
                            }

                            return new LexerTypeAction(type);
                        }

                        case "channel": {
                            const channel = this.getChannelConstantValue(name, arg.token);
                            if (channel === undefined) {
                                return undefined;
                            }

                            return new LexerChannelAction(channel);
                        }

                        default:
                    }
                }

                break;
            }
        }

        return undefined;
    }

    private checkCommands(command: string, commandToken: Token | null): void {
        // Command combinations list: https://github.com/antlr/antlr4/issues/1388#issuecomment-263344701
        if (command !== "pushMode" && command !== "popMode") {
            if (this.ruleCommands.includes(command)) {
                this.g.tool.errorManager.grammarError(IssueCode.DuplicatedCommand, this.g.fileName, commandToken,
                    command);
            }

            let firstCommand;
            if (command === "skip") {
                if (this.ruleCommands.includes("more")) {
                    firstCommand = "more";
                } else if (this.ruleCommands.includes("type")) {
                    firstCommand = "type";
                } else if (this.ruleCommands.includes("channel")) {
                    firstCommand = "channel";
                }
            } else if (command === "more") {
                if (this.ruleCommands.includes("skip")) {
                    firstCommand = "skip";
                } else if (this.ruleCommands.includes("type")) {
                    firstCommand = "type";
                } else if (this.ruleCommands.includes("channel")) {
                    firstCommand = "channel";
                }
            } else if (command === "type" || command === "channel") {
                if (this.ruleCommands.includes("more")) {
                    firstCommand = "more";
                } else if (this.ruleCommands.includes("skip")) {
                    firstCommand = "skip";
                }
            }

            if (firstCommand) {
                this.g.tool.errorManager.grammarError(IssueCode.IncompatibleCommands, this.g.fileName, commandToken,
                    firstCommand, command);
            }
        }

        this.ruleCommands.push(command);
    }

    private getModeConstantValue(modeName?: string, token?: Token): number | undefined {
        if (!modeName || !token) {
            return undefined;
        }

        if (modeName === "DEFAULT_MODE") {
            return Lexer.DEFAULT_MODE;
        }

        if (Constants.COMMON_CONSTANTS.has(modeName)) {
            this.g.tool.errorManager.grammarError(IssueCode.ModeConflictsWithCommonConstants, this.g.fileName,
                token, token.text);

            return undefined;
        }

        const modeNames = [...(this.g as LexerGrammar).modes.keys()];
        const mode = modeNames.indexOf(modeName);
        if (mode >= 0) {
            return mode;
        }

        const result = Number.parseInt(modeName);
        if (isNaN(result)) {
            this.g.tool.errorManager.grammarError(IssueCode.ConstantValueIsNotARecognizedModeName,
                this.g.fileName, token, token.text);

            return undefined;
        }

        return result;
    }

    private getTokenConstantValue(tokenName?: string, token?: Token): number | undefined {
        if (tokenName === undefined || token === undefined) {
            return undefined;
        }

        if (tokenName === "EOF") {
            return Lexer.EOF;
        }

        if (Constants.COMMON_CONSTANTS.has(tokenName)) {
            this.g.tool.errorManager.grammarError(IssueCode.TokenConflictsWithCommonConstants, this.g.fileName,
                token, token.text);

            return undefined;
        }

        const tokenType = this.g.getTokenType(tokenName);
        if (tokenType !== Token.INVALID_TYPE) {
            return tokenType;
        }

        const result = Number.parseInt(tokenName);
        if (isNaN(result)) {
            this.g.tool.errorManager.grammarError(IssueCode.ConstantValueIsNotARecognizedTokenName,
                this.g.fileName, token, token.text);

            return undefined;
        }

        return result;
    }

    private getChannelConstantValue(channelName?: string, token?: Token): number | undefined {
        if (channelName === undefined || token === undefined) {
            return undefined;
        }

        if (channelName === "HIDDEN") {
            return Lexer.HIDDEN;
        }

        if (channelName === "DEFAULT_TOKEN_CHANNEL") {
            return Lexer.DEFAULT_TOKEN_CHANNEL;
        }

        if (Constants.COMMON_CONSTANTS.has(channelName)) {
            this.g.tool.errorManager.grammarError(IssueCode.ChannelConflictsWithCommonConstants, this.g.fileName,
                token, token.text);

            return undefined;
        }

        const channelValue = this.g.getChannelValue(channelName);
        if (channelValue >= Token.MIN_USER_CHANNEL_VALUE) {
            return channelValue;
        }

        const result = Number.parseInt(channelName);
        if (isNaN(result)) {
            this.g.tool.errorManager.grammarError(IssueCode.ConstantValueIsNotARecognizedChannelName,
                this.g.fileName, token, token.text);

            return undefined;
        }

        return result;
    }
}
