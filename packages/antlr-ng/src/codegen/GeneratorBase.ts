/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { LexerCallCommandName, LexerCommandName } from "../Constants.js";
import { ANTLRv4Parser } from "../generated/ANTLRv4Parser.js";
import { CharSupport } from "../misc/CharSupport.js";
import { Character } from "../support/Character.js";
import type { GrammarAST } from "../tool/ast/GrammarAST.js";
import { Grammar } from "../tool/Grammar.js";
import type { Rule } from "../tool/Rule.js";
import { antlrVersion } from "../version.js";
import type {
    CodePoint, IGetRecognizerFileNameParameters, IGetTargetStringLiteralFromANTLRStringLiteralParameters,
    IRenderFileParameters, IRenderRecRuleAltStartActionParameters, IRenderRecRuleLabeledAltStartActionParameters,
    IRenderTestFileParameters, ISharedInvariants, ITargetGenerator, Lines,
} from "./ITargetGenerator.js";

import { Action } from "./model/Action.js";
import { AddToLabelList } from "./model/AddToLabelList.js";
import { AltBlock } from "./model/AltBlock.js";
import { CaptureNextToken } from "./model/CaptureNextToken.js";
import { CaptureNextTokenType } from "./model/CaptureNextTokenType.js";
import { ActionChunk } from "./model/chunk/ActionChunk.js";
import { ActionText } from "./model/chunk/ActionText.js";
import { ArgRef } from "./model/chunk/ArgRef.js";
import type { LabelRef } from "./model/chunk/LabelRef.js";
import { ListLabelRef } from "./model/chunk/ListLabelRef.js";
import { LocalRef } from "./model/chunk/LocalRef.js";
import { NonLocalAttrRef } from "./model/chunk/NonLocalAttrRef.js";
import { QRetValueRef } from "./model/chunk/QRetValueRef.js";
import { RetValueRef } from "./model/chunk/RetValueRef.js";
import { RulePropertyRef } from "./model/chunk/RulePropertyRef.js";
import { RulePropertyRefCtx } from "./model/chunk/RulePropertyRefCtx.js";
import { RulePropertyRefParser } from "./model/chunk/RulePropertyRefParser.js";
import { RulePropertyRefStart } from "./model/chunk/RulePropertyRefStart.js";
import { RulePropertyRefStop } from "./model/chunk/RulePropertyRefStop.js";
import { RulePropertyRefText } from "./model/chunk/RulePropertyRefText.js";
import { SetAttr } from "./model/chunk/SetAttr.js";
import { SetNonLocalAttr } from "./model/chunk/SetNonLocalAttr.js";
import { ThisRulePropertyRefCtx } from "./model/chunk/ThisRulePropertyRefCtx.js";
import { ThisRulePropertyRefParser } from "./model/chunk/ThisRulePropertyRefParser.js";
import { ThisRulePropertyRefStart } from "./model/chunk/ThisRulePropertyRefStart.js";
import { ThisRulePropertyRefStop } from "./model/chunk/ThisRulePropertyRefStop.js";
import { ThisRulePropertyRefText } from "./model/chunk/ThisRulePropertyRefText.js";
import { TokenPropertyRefChannel } from "./model/chunk/TokenPropertyRefChannel.js";
import { TokenPropertyRefIndex } from "./model/chunk/TokenPropertyRefIndex.js";
import { TokenPropertyRefInt } from "./model/chunk/TokenPropertyRefInt.js";
import { TokenPropertyRefLine } from "./model/chunk/TokenPropertyRefLine.js";
import { TokenPropertyRefPos } from "./model/chunk/TokenPropertyRefPos.js";
import { TokenPropertyRefText } from "./model/chunk/TokenPropertyRefText.js";
import { TokenPropertyRefType } from "./model/chunk/TokenPropertyRefType.js";
import { TokenRef } from "./model/chunk/TokenRef.js";
import { CodeBlockForAlt } from "./model/CodeBlockForAlt.js";
import { CodeBlockForOuterMostAlt } from "./model/CodeBlockForOuterMostAlt.js";
import { AltLabelStructDecl } from "./model/decl/AltLabelStructDecl.js";
import { AttributeDecl } from "./model/decl/AttributeDecl.js";
import { ContextRuleGetterDecl } from "./model/decl/ContextRuleGetterDecl.js";
import { ContextRuleListGetterDecl } from "./model/decl/ContextRuleListGetterDecl.js";
import { ContextRuleListIndexedGetterDecl } from "./model/decl/ContextRuleListIndexedGetterDecl.js";
import { ContextTokenGetterDecl } from "./model/decl/ContextTokenGetterDecl.js";
import { ContextTokenListGetterDecl } from "./model/decl/ContextTokenListGetterDecl.js";
import { ContextTokenListIndexedGetterDecl } from "./model/decl/ContextTokenListIndexedGetterDecl.js";
import type { Decl } from "./model/decl/Decl.js";
import { RuleContextDecl } from "./model/decl/RuleContextDecl.js";
import { RuleContextListDecl } from "./model/decl/RuleContextListDecl.js";
import { StructDecl } from "./model/decl/StructDecl.js";
import { TokenDecl } from "./model/decl/TokenDecl.js";
import { TokenListDecl } from "./model/decl/TokenListDecl.js";
import { TokenTypeDecl } from "./model/decl/TokenTypeDecl.js";
import { ExceptionClause } from "./model/ExceptionClause.js";
import { InvokeRule } from "./model/InvokeRule.js";
import { LeftRecursiveRuleFunction } from "./model/LeftRecursiveRuleFunction.js";
import type { LexerFile } from "./model/LexerFile.js";
import { ListenerDispatchMethod } from "./model/ListenerDispatchMethod.js";
import type { ListenerFile } from "./model/ListenerFile.js";
import { LL1AltBlock } from "./model/LL1AltBlock.js";
import { LL1OptionalBlock } from "./model/LL1OptionalBlock.js";
import { LL1OptionalBlockSingleAlt } from "./model/LL1OptionalBlockSingleAlt.js";
import { LL1PlusBlockSingleAlt } from "./model/LL1PlusBlockSingleAlt.js";
import { LL1StarBlockSingleAlt } from "./model/LL1StarBlockSingleAlt.js";
import { MatchNotSet } from "./model/MatchNotSet.js";
import { MatchSet } from "./model/MatchSet.js";
import { MatchToken } from "./model/MatchToken.js";
import { OptionalBlock } from "./model/OptionalBlock.js";
import type { OutputFile } from "./model/OutputFile.js";
import type { OutputModelObject } from "./model/OutputModelObject.js";
import type { ParserFile } from "./model/ParserFile.js";
import { PlusBlock } from "./model/PlusBlock.js";
import type { PredicateType } from "./model/PredicateExpression.js";
import type { PredictionGuard } from "./model/PredictionGuard.js";
import type { RuleFunction } from "./model/RuleFunction.js";
import type { RuleSempredFunction } from "./model/RuleSempredFunction.js";
import { SemPred } from "./model/SemPred.js";
import type { SerializedATN } from "./model/SerializedATN.js";
import type { SrcOp } from "./model/SrcOp.js";
import { StarBlock } from "./model/StarBlock.js";
import { TestSetInline } from "./model/TestSetInline.js";
import { ThrowNoViableAlt } from "./model/ThrowNoViableAlt.js";
import { VisitorDispatchMethod } from "./model/VisitorDispatchMethod.js";
import type { VisitorFile } from "./model/VisitorFile.js";
import { Wildcard } from "./model/Wildcard.js";

export type NamedActions = Map<string, Action>;

/** The constructor type of OutputModelObject class. Used in the class-to-method maps. */
type OutputModelObjectConstructor = new (...args: never[]) => OutputModelObject;

/**
 * Renders a single model object. The concrete model type is erased in the dispatch maps, because a map has only one
 * value type for all keys (see {@link buildRendererMap}).
 */
type Renderer = (model: OutputModelObject) => Lines;

/**
 * Every model class which produces an action chunk, with the type of its instances. Only used to check that the
 * renderer registry is complete and types each renderer with the class it renders.
 */
interface ActionChunkTypes {
    ActionText: ActionText;
    ArgRef: ArgRef;
    ListLabelRef: ListLabelRef;
    LocalRef: LocalRef;
    NonLocalAttrRef: NonLocalAttrRef;
    QRetValueRef: QRetValueRef;
    RetValueRef: RetValueRef;
    RulePropertyRef: RulePropertyRef;
    RulePropertyRefCtx: RulePropertyRefCtx;
    RulePropertyRefParser: RulePropertyRefParser;
    RulePropertyRefStart: RulePropertyRefStart;
    RulePropertyRefStop: RulePropertyRefStop;
    RulePropertyRefText: RulePropertyRefText;
    SetAttr: SetAttr;
    SetNonLocalAttr: SetNonLocalAttr;
    ThisRulePropertyRefCtx: ThisRulePropertyRefCtx;
    ThisRulePropertyRefParser: ThisRulePropertyRefParser;
    ThisRulePropertyRefStart: ThisRulePropertyRefStart;
    ThisRulePropertyRefStop: ThisRulePropertyRefStop;
    ThisRulePropertyRefText: ThisRulePropertyRefText;
    TokenPropertyRefChannel: TokenPropertyRefChannel;
    TokenPropertyRefIndex: TokenPropertyRefIndex;
    TokenPropertyRefInt: TokenPropertyRefInt;
    TokenPropertyRefLine: TokenPropertyRefLine;
    TokenPropertyRefPos: TokenPropertyRefPos;
    TokenPropertyRefText: TokenPropertyRefText;
    TokenPropertyRefType: TokenPropertyRefType;
    TokenRef: TokenRef;
}

/** The same as {@link ActionChunkTypes}, for the model classes which produce source ops. */
interface SourceOpTypes {
    AddToLabelList: AddToLabelList;
    AttributeDecl: AttributeDecl;
    CaptureNextToken: CaptureNextToken;
    CaptureNextTokenType: CaptureNextTokenType;
    CodeBlockForAlt: CodeBlockForAlt;
    CodeBlockForOuterMostAlt: CodeBlockForOuterMostAlt;
    ContextRuleGetterDecl: ContextRuleGetterDecl;
    ContextRuleListGetterDecl: ContextRuleListGetterDecl;
    ContextRuleListIndexedGetterDecl: ContextRuleListIndexedGetterDecl;
    ContextTokenGetterDecl: ContextTokenGetterDecl;
    ContextTokenListGetterDecl: ContextTokenListGetterDecl;
    ContextTokenListIndexedGetterDecl: ContextTokenListIndexedGetterDecl;
    ExceptionClause: ExceptionClause;
    LL1AltBlock: LL1AltBlock;
    LL1OptionalBlock: LL1OptionalBlock;
    LL1OptionalBlockSingleAlt: LL1OptionalBlockSingleAlt;
    LL1StarBlockSingleAlt: LL1StarBlockSingleAlt;
    LL1PlusBlockSingleAlt: LL1PlusBlockSingleAlt;
    MatchToken: MatchToken;
    MatchSet: MatchSet;
    MatchNotSet: MatchNotSet;
    RuleContextDecl: RuleContextDecl;
    RuleContextListDecl: RuleContextListDecl;
    StructDecl: StructDecl;
    TestSetInline: TestSetInline;
    TokenDecl: TokenDecl;
    TokenTypeDecl: TokenTypeDecl;
    TokenListDecl: TokenListDecl;
    ThrowNoViableAlt: ThrowNoViableAlt;
    Wildcard: Wildcard;
    StarBlock: StarBlock;
    PlusBlock: PlusBlock;
    OptionalBlock: OptionalBlock;
    AltBlock: AltBlock;
    InvokeRule: InvokeRule;
    SemPred: SemPred;
    Action: Action;
}

/** Pairs each model class of a types interface with the method which renders its instances. */
type RendererRegistry<TModels extends { [K in keyof TModels]: OutputModelObject }> = {
    [K in keyof TModels]: {
        /** The model class. */
        ctor: new (...args: never[]) => TModels[K];

        /** Renders an instance of that class. */
        render: (model: TModels[K]) => Lines;
    };
};

/**
 * Builds the class-to-renderer dispatch map from a registry which pairs each model class with its render method, so
 * that a missing entry, a class which does not match its key and a renderer for another class are compile errors.
 *
 * The cast is the only place where the per-class renderer type is erased: a map has a single value type for all keys,
 * so `(model: ActionText) => Lines` cannot be expressed for one key and `(model: ArgRef) => Lines` for another. The
 * dispatch looks an entry up by the instance's exact class, so a renderer is only called with the class it was
 * registered for. Renderers are invoked as plain functions, hence they must be bound to their generator instance.
 *
 * @param registry The model classes with their render methods.
 *
 * @returns The dispatch map, keyed by model class.
 */
const buildRendererMap = <TModels extends { [K in keyof TModels]: OutputModelObject }>(
    registry: RendererRegistry<TModels>): Map<OutputModelObjectConstructor, Renderer> => {
    const result = new Map<OutputModelObjectConstructor, Renderer>();
    for (const key of Object.keys(registry) as Array<keyof TModels>) {
        result.set(registry[key].ctor, registry[key].render as Renderer);
    }

    return result;
};

/** The parameters of {@link GeneratorBase.renderMap}. */
export interface IRenderMapParameters {
    /** The map containing key/value pairs to render. */
    map: Map<string, unknown>;

    /** The number of spaces to use for indentation. */
    indent: number;

    /**
     * The template string to use for rendering each key/value pair. The template should contain two placeholders:
     * `${0}` for the key and `${1}` for the value.
     */
    template: string;
}

/** The parameters of {@link GeneratorBase.renderTemplatedObjectList}. */
export interface IRenderTemplatedObjectListParameters {
    /** The list of objects to render. */
    list: Iterable<object>;

    /** The number of spaces to use for indentation. */
    indent: number;

    /** The template string to use for rendering each object. It should contain one placeholder per key. */
    template: string;

    /**
     * The names of properties of each object to be used in the template. The indexed values are coerced to strings.
     */
    keys: string[];
}

/** The parameters of {@link GeneratorBase.addEscapedChar}. */
export interface IAddEscapedCharParameters {
    /** The map to add the escape to. */
    map: Map<Character, string>;

    /** The code point to escape. */
    key: number;

    /** The code point to put after the backslash. Default: the key. */
    representation?: number;
}

/** The parameters of {@link GeneratorBase.filenameForType}. */
interface IFilenameForTypeParameters {
    /** Whether the name of the declaration file is requested (if the target has such files). */
    forDeclarationFile: boolean;

    /** The type of the file, e.g. `Listener`, which is appended to the grammar name. */
    type: string;

    /** The name of the grammar. */
    grammarName: string;
}

/** Flags used when rendering a collection. */
export interface IRenderCollectionOptions {
    /**
     * The maximum number of characters per line. If not given, everything is rendered in a single line.
     * Don't use this with line breaks in the separator or the result will be unpredictable.
     */
    wrap?: number;

    /** The indentation level for the output. */
    indent?: number;

    /** The string rendered between elements. If not set then ", " is used. */
    separator?: string;

    /** The string to use after the final element. If not given then no separator is rendered. */
    finalSeparator?: string;

    /** The quote character(s) to use for wrapping each element. */
    quote?: string;

    /** The string to use for the final shape of the elements. */
    template?: string;

    /** If set, the `null` value is rendered with the given value, otherwise as the literal "null". */
    null?: string;
}

/**
 * Base class for all target generators. It provides some common functionality and helper methods/fields.
 * The actual code generation is done in the subclasses.
 */
export abstract class GeneratorBase implements ITargetGenerator {
    public abstract readonly id: string;

    public abstract readonly version: string;

    public abstract readonly language: string;

    public abstract readonly languageSpecifiers: string[];

    public abstract readonly codeFileExtension: string;

    public readonly lexerRuleContext: string = "RuleContext";

    public readonly ruleContextNameSuffix: string = "Context";

    public readonly wantsBaseListener: boolean = false;

    public readonly wantsBaseVisitor: boolean = false;

    public readonly supportsOverloadedMethods: boolean = true;

    public readonly isATNSerializedAsInts: boolean = true;

    public readonly inlineTestSetWordSize: number = 64;

    public readonly needsDeclarationFile: boolean = false;

    public readonly declarationFileExtension?: string;

    /**
     * For pure strings of Unicode char, how can we display it in the target language as a literal. Useful for dumping
     * predicates and such that may refer to chars that need to be escaped when represented as strings.
     *
     * @returns The default map with the most common escape sequences. Subclasses can override this method to provide
     *          additional or different escape sequences.
     */
    protected static readonly defaultCharValueEscape = new Map<CodePoint, string>([
        ["\t".codePointAt(0)!, "\\t"],
        ["\b".codePointAt(0)!, "\\b"],
        ["\n".codePointAt(0)!, "\\n"],
        ["\r".codePointAt(0)!, "\\r"],
        ["\f".codePointAt(0)!, "\\f"],
        ["'".codePointAt(0)!, "\\'"],
        ['"'.codePointAt(0)!, '\\"'],
        ["\\".codePointAt(0)!, "\\\\"],
    ]);

    protected abstract readonly reservedWords: Set<string>;

    /**
     * Values that don't change during generation. That usually includes values for frequently used names
     * (recognizer, context, etc.) and other constants (e.g. render for declaration file or not).
     *
     * Instead of passing them around, we keep them here.
     */
    protected readonly invariants: ISharedInvariants = {
        recognizerName: "",
        grammarName: "",
        grammarFileName: "",
        tokenLabelType: "Token",
        declaration: false,
        packageName: "",
    };

    /** Maps lexer call commands (those with parameters) to methods which render that command. */
    private lexerCallCommandMap!: Map<string, (arg: string) => Lines>;

    /**
     * Maps lexer commands (those without parameters) to methods which render that command.
     * Separating both maps allows for quick tests of missing or invalid parameters.
     */
    private lexerCommandMap!: Map<string, (arg: string) => Lines>;

    private actionMap!: Map<OutputModelObjectConstructor, Renderer>;

    /**
     * Code blocks are at the heart of code generation. This map allows easy lookup of the correct render method for a
     * specific output model code object, named a `SrcOp`. Source ops are code snippets that are put together
     * to form the final code.
     */
    private srcOpMap!: Map<OutputModelObjectConstructor, Renderer>;

    /**
     * Constructs a new renderer instance.
     *
     * @param logRendering For debugging: when set to true includes start and end markers for many parts.
     */
    public constructor(protected logRendering = false) { }

    public abstract renderParserFile(parameters: IRenderFileParameters<ParserFile>): string;

    public abstract renderLexerFile(parameters: IRenderFileParameters<LexerFile>): string;

    public abstract renderListenerFile(parameters: IRenderFileParameters<ListenerFile>): string;

    public abstract renderBaseListenerFile(parameters: IRenderFileParameters<ListenerFile>): string;

    public abstract renderVisitorFile(parameters: IRenderFileParameters<VisitorFile>): string;

    public abstract renderBaseVisitorFile(parameters: IRenderFileParameters<VisitorFile>): string;

    public abstract renderTestFile(parameters: IRenderTestFileParameters): string;

    public abstract renderRecRuleReplaceContext(ctxName: string): Lines;

    public abstract renderPrecedencePredicate(precedence: number): Lines;

    public abstract renderRecRuleSetReturnAction(src: string, name: string): Lines;

    public abstract renderRecRuleSetStopToken(): Lines;

    public abstract renderRecRuleSetPrevCtx(): Lines;

    public abstract renderRecRuleLabeledAltStartAction(
        parameters: IRenderRecRuleLabeledAltStartActionParameters): Lines;

    public abstract renderRecRuleAltStartAction(parameters: IRenderRecRuleAltStartActionParameters): Lines;

    public setUp(): void {
        this.actionMap = this.fillActionMap();
        this.srcOpMap = this.fillSrcOpMap();
        this.lexerCommandMap = this.fillLexerCommandMap();
        this.lexerCallCommandMap = this.fillLexerCallCommandMap();
    };

    /**
     * @returns the escape map for the target language. This is used to escape characters in strings.
     * Subclasses can override this method to provide additional or different escape sequences.
     */
    public get charValueEscapeMap(): Map<CodePoint, string> {
        return GeneratorBase.defaultCharValueEscape;
    };

    /**
     * Given a random string of unicode chars, return a new string with optionally appropriate quote characters for
     * target language and possibly with some escaped characters. For example, if the incoming string has actual
     * newline characters, the output of this method would convert them to the two char sequence \n for Java, C,
     * C++, ... The new string has double-quotes around it as well. Example string in memory:
     *
     * ```
     * a"[newlineChar]b'c[carriageReturnChar]d[tab]e\f
     * ```
     * would be converted to the valid string:
     * ```
     * "a\"\nb'c\rd\te\\f"
     * ```
     * or
     * ```
     * a\"\nb'c\rd\te\\f
     * ```
     * depending on the quoted arg.
     *
     * @param s The string to convert.
     * @param quoted If true, the string is quoted. If false, it is not.
     *
     * @returns The converted string.
     */
    public getTargetStringLiteralFromString(s: string, quoted?: boolean): string {
        quoted ??= true;

        let result = "";
        if (quoted) {
            result += '"';
        }

        for (let i = 0; i < s.length;) {
            const c = s.codePointAt(i)!;
            const escaped = (c <= Character.MAX_VALUE) ? this.charValueEscapeMap.get(c) : undefined;
            if (c !== 0x27 && escaped) { // Don't escape single quotes in strings for Java.
                // XXX: remove any special handling for a particular language here.
                result += escaped;
            } else if (this.shouldUseUnicodeEscapeForCodePointInDoubleQuotedString(c)) {
                result += this.createUnicodeEscapedCodePoint(i);
            } else {
                result += String.fromCodePoint(c);
            }

            i += Character.charCount(c);
        }

        if (quoted) {
            result += '"';
        }

        return result;
    }

    public escapeIfNeeded(identifier: string): string {
        return this.reservedWords.has(identifier) ? this.escapeWord(identifier) : identifier;
    }

    public getTokenTypeAsTargetLabel(g: Grammar, ttype: number): string {
        const name = this.escapeIfNeeded(g.getTokenName(ttype) ?? "");

        // If name is not valid, return the token type instead.
        if (Grammar.INVALID_TOKEN_NAME === name) {
            return String(ttype);
        }

        return name;
    }

    public getTokenTypesAsTargetLabels(g: Grammar, tokenTypes: number[]): string[] {
        const labels = new Array<string>(tokenTypes.length);
        for (let i = 0; i < tokenTypes.length; i++) {
            labels[i] = this.getTokenTypeAsTargetLabel(g, tokenTypes[i]);
        }

        return labels;
    }

    public getTargetStringLiteralFromANTLRStringLiteral(
        parameters: IGetTargetStringLiteralFromANTLRStringLiteralParameters): string {
        const { literal, addQuotes, escapeSpecial = false } = parameters;

        let result = "";
        if (addQuotes) {
            result += '"';
        }

        for (let i = 1; i < literal.length - 1;) {
            const codePoint = literal.codePointAt(i)!;
            let toAdvance = Character.charCount(codePoint);
            if (codePoint === 0x5C) { // backslash
                // Anything escaped is what it is! We assume that people know how to escape characters correctly.
                // However we catch anything that does not need an escape in Java (which is what the default
                // implementation is dealing with and remove the escape. The C target does this for instance.
                const escapedChar = literal.charAt(i + toAdvance);
                toAdvance++;
                switch (escapedChar) {
                    // Pass through any escapes that Java also needs
                    case "n":
                    case "r":
                    case "t":
                    case "b":
                    case "f":
                    case "\\": {
                        // Pass the escape through.
                        if (escapeSpecial && escapedChar !== "\\") {
                            result += "\\";
                        }
                        result += "\\" + escapedChar;
                        break;
                    }

                    case "u": { // Either `unnnn` or `u{nnnnnn}`.
                        if (literal.charAt(i + toAdvance) === "{") {
                            while (literal.charAt(i + toAdvance) !== "}") {
                                ++toAdvance;
                            }
                            ++toAdvance;
                        } else {
                            toAdvance += 4;
                        }

                        if (i + toAdvance <= literal.length) { // We might have an invalid \\uAB or something.
                            const fullEscape = literal.substring(i, i + toAdvance);
                            result += this.createUnicodeEscapedCodePoint(
                                CharSupport.getCharValueFromCharInGrammarLiteral(fullEscape), escapeSpecial);
                        }

                        break;
                    }

                    default: {
                        const codePoint = literal.codePointAt(i + toAdvance)!;
                        if (this.shouldUseUnicodeEscapeForCodePointInDoubleQuotedString(codePoint)) {
                            result += this.createUnicodeEscapedCodePoint(codePoint, escapeSpecial);
                        } else {
                            result += escapedChar;
                        }

                        break;
                    }
                }
            } else {
                if (codePoint === 0x22) {
                    // antlr-ng doesn't escape " in literal strings, but every other language needs to do so.
                    result += "\\\"";
                } else if (this.shouldUseUnicodeEscapeForCodePointInDoubleQuotedString(codePoint)) {
                    result += this.createUnicodeEscapedCodePoint(codePoint, escapeSpecial);
                } else {
                    result += String.fromCodePoint(codePoint);
                }
            }

            i += toAdvance;
        }

        if (addQuotes) {
            result += '"';
        }

        return result;
    }

    /**
     * Generates a comma separated list of the elements in the given list. The elements are converted to strings
     * using the `String` constructor. The list is formatted with a maximum of `wrap` elements per line.
     * The list is split into multiple lines if it exceeds the specified wrap length.
     *
     * @param list The list of entries to be formatted. We are using string coercion here, so make sure any
     *             non-primitive type is rendered to a string, before calling this method.
     * @param options The options for formatting the list.
     *
     * @returns A list of strings, each representing a line of the formatted list.
     */
    public renderList(list: Iterable<string | number | null>, options: IRenderCollectionOptions): Lines {
        const result = [];
        const quote = options.quote ?? "";
        const separator = options.separator ?? ", ";

        let line = "";
        for (let item of list) {
            item ??= options.null ?? "null";

            let value;

            if (options.template) {
                value = this.renderTemplate(options.template, `${quote}${item}${quote}`);
            } else {
                value = `${quote}${item}${quote}`;
            }

            line += value + separator;

            // Do we exceed the line length?
            if (options.wrap && line.length > options.wrap) {
                result.push(line);
                line = "";
            }
        }

        if (line.length > 0) {
            // Remove the last separator if no final separator is given. Otherwise replace it.
            if (options.finalSeparator) {
                line = line.slice(0, -separator.length) + options.finalSeparator;
            } else {
                line = line.slice(0, -separator.length);
            }

            result.push(line);
        } else if (result.length > 0) {
            // The last line was just pushed. Add or replace the final separator if needed.
            if (options.finalSeparator) {
                const lastIndex = result.length - 1;
                result[lastIndex] = result[lastIndex].slice(0, -separator.length) + options.finalSeparator;
            } else {
                const lastIndex = result.length - 1;
                result[lastIndex] = result[lastIndex].slice(0, -separator.length);
            }
        }

        return this.formatLines(result, options.indent);
    }

    /**
     * Takes a list of lines and formats them with the specified indentation. It filters out undefined
     * lines, and adds the specified indentation to each line.
     *
     * @param lines The lines to format.
     * @param indentation The number of spaces to use for indentation.
     *
     * @returns The formatted lines.
     */
    public formatLines(lines: Array<string | undefined>, indentation?: number): Lines {
        // First filter all undefined lines.
        const filteredLines = lines.filter(line => {
            return line !== undefined;
        });

        // Then format the lines with the specified indentation.
        const indentationStr = " ".repeat(indentation ?? 0);
        const formattedLines = filteredLines.map(line => {
            if (line.length === 0) {
                return line;
            }

            return `${indentationStr}${line}`;
        });

        return formattedLines;
    }

    /**
     * Converts the first character of the given string to uppercase.
     *
     * @param str The string to convert.
     *
     * @returns The converted string with the first character in uppercase.
     */
    public toTitleCase(str: string): string {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    /**
     * Converts the first character of the given string to lowercase.
     *
     * @param str The string to convert.
     *
     * @returns The converted string with the first character in lowercase.
     */
    public toLowerCase(str: string): string {
        return str.charAt(0).toLowerCase() + str.slice(1);
    }

    /**
     * Renders a template string with the provided parameters. The template can contain placeholders in the
     * format `${0}`, `${1}`, etc., which will be replaced with the corresponding values from the `params` array.
     *
     * @param template The template string to render.
     * @param params The parameters to use for rendering the template.
     *
     * @returns The rendered string.
     */
    public renderTemplate(template: string, ...params: unknown[]): string {
        return template.replace(/\${(\d+)}/g, (match, ...args): string => {
            const paramIndex = parseInt(args[0] as string, 10);

            return params[paramIndex] !== undefined ? params[paramIndex] as string : match;
        });
    }

    /**
     * Renders key/value pairs from a map into a string array using the provided template.
     *
     * @param parameters The map, the indentation and the template for each key/value pair.
     *
     * @returns An array of strings, each representing a rendered key/value pair.
     */
    public renderMap(parameters: IRenderMapParameters): string[] {
        const { map, indent, template } = parameters;
        if (map.size === 0) {
            return [];
        }

        const result = [];
        const indentStr = " ".repeat(indent);

        for (const [key, value] of map) {
            result.push(this.renderTemplate(`${indentStr}${template}`, key, value));
        }

        return result;
    }

    /**
     * Renders a list of objects into a string array using the provided template.
     *
     * @param parameters The list, the indentation, the template and the property names used in the template.
     *
     * @returns An array of strings, each representing a rendered object.
     */
    public renderTemplatedObjectList(parameters: IRenderTemplatedObjectListParameters): Lines {
        const { list, indent, template, keys } = parameters;
        const result: Lines = [];
        const indentStr = " ".repeat(indent);

        for (const obj of list) {
            const printArgs: unknown[] = [];
            for (const key of keys) {
                if (key in obj) {
                    const value = (obj as Record<string, unknown>)[key];
                    printArgs.push(value);
                }
            }

            result.push(this.renderTemplate(`${indentStr}${template}`, ...printArgs));
        }

        return result;
    }

    public getLoopLabel(ast: GrammarAST): string {
        return "loop" + ast.token!.tokenIndex;
    }

    public getLoopCounter(ast: GrammarAST): string {
        return "cnt" + ast.token!.tokenIndex;
    }

    public getRecognizerFileName(parameters: IGetRecognizerFileNameParameters): string {
        const { forDeclarationFile, recognizerName } = parameters;
        const extension = (forDeclarationFile && this.declarationFileExtension)
            ? this.declarationFileExtension
            : this.codeFileExtension;

        return recognizerName + extension;
    }

    public getListenerFileName(forDeclarationFile: boolean, grammarName: string): string {
        return this.filenameForType({ forDeclarationFile, type: "Listener", grammarName });
    }

    public getVisitorFileName(forDeclarationFile: boolean, grammarName: string): string {
        return this.filenameForType({ forDeclarationFile, type: "Visitor", grammarName });
    }

    public getBaseListenerFileName(forDeclarationFile: boolean, grammarName: string): string {
        return this.filenameForType({ forDeclarationFile, type: "BaseListener", grammarName });
    }

    public getBaseVisitorFileName(forDeclarationFile: boolean, grammarName: string): string {
        return this.filenameForType({ forDeclarationFile, type: "BaseVisitor", grammarName });
    }

    public getSerializedATNSegmentLimit(): number {
        return Number.MAX_VALUE;
    }

    public grammarSymbolCausesIssueInGeneratedCode(idNode: GrammarAST): boolean {
        switch (idNode.parent?.getType()) {
            case ANTLRv4Parser.ASSIGN: {
                switch (idNode.parent.parent?.getType()) {
                    case ANTLRv4Parser.ELEMENT_OPTIONS:
                    case ANTLRv4Parser.OPTIONS: {
                        return false;
                    }

                    default: {
                        break;
                    }
                }

                break;
            }

            case ANTLRv4Parser.AT:
            case ANTLRv4Parser.ELEMENT_OPTIONS: {
                return false;
            }

            case ANTLRv4Parser.LEXER_ACTION_CALL: {
                if (idNode.childIndex === 0) {
                    // First child is the command name which is part of the ANTLR language.
                    return false;
                }

                // Arguments to the command should be checked.
                break;
            }

            default: {
                break;
            }

        }

        return this.reservedWords.has(idNode.getText());
    }

    public renderImplicitTokenLabel(tokenName: string): string {
        return tokenName;
    }

    public renderImplicitRuleLabel(ruleName: string): string {
        return ruleName;
    };

    public renderImplicitSetLabel(id: string): string {
        return `_tset${id}`;
    };

    public renderListLabelName(label: string): string {
        return label;
    }

    public getLexerCommandRenderer(commandName: string,
        arg?: string): ((arg: string) => Lines) | (() => Lines) | undefined {
        if (arg !== undefined) {
            return this.lexerCallCommandMap.get(commandName);
        }

        return this.lexerCommandMap.get(commandName);
    }

    public getRuleFunctionContextStructName(r: Rule): string {
        if (r.g.isLexer()) {
            return this.lexerRuleContext;
        }

        return this.toTitleCase(r.name) + this.ruleContextNameSuffix;
    }

    /**
     * Adds an escape sequence for a code point to a map of escapes.
     *
     * @param parameters The map, the code point and its representation after the backslash.
     */
    protected static addEscapedChar(parameters: IAddEscapedCharParameters): void {
        const { map, key, representation = key } = parameters;
        map.set(key, "\\" + representation);
    }

    /**
     * Renders an expression which accesses the current rule context as the typed context class, casting it if
     * necessary.
     *
     * @param ctx The context declaration to access.
     *
     * @returns The typed context expression.
     */
    protected abstract renderTypedContext(ctx: StructDecl): string;

    /**
     * Renders the code block of the outermost alternative of a rule, which sets up the rule context and contains the
     * actions of the alternative.
     *
     * @param t The code block to render.
     *
     * @returns The rendered code lines.
     */
    protected abstract renderCodeBlockForOuterMostAlt(t: CodeBlockForOuterMostAlt): Lines;

    /**
     * Renders the getter declaration in a rule context class for a referenced rule.
     *
     * @param t The getter declaration.
     *
     * @returns The rendered getter code.
     */
    protected abstract renderContextRuleGetterDecl(t: ContextRuleGetterDecl): Lines;

    /**
     * Renders the getter declaration in a rule context class for the list of contexts of a repeatedly referenced
     * rule.
     *
     * @param t The getter declaration.
     *
     * @returns The rendered getter code.
     */
    protected abstract renderContextRuleListGetterDecl(t: ContextRuleListGetterDecl): Lines;

    /**
     * Renders the getter declaration in a rule context class for a referenced token.
     *
     * @param t The getter declaration.
     *
     * @returns The rendered getter code.
     */
    protected abstract renderContextTokenGetterDecl(t: ContextTokenGetterDecl): Lines;

    /**
     * Renders the getter declaration in a rule context class for the list of tokens of a repeatedly referenced
     * token.
     *
     * @param t The getter declaration.
     *
     * @returns The rendered getter code.
     */
    protected abstract renderContextTokenListGetterDecl(t: ContextTokenListGetterDecl): Lines;

    /**
     * Renders the getter declaration in a rule context class for an element of a token list, selected by index.
     *
     * @param t The getter declaration.
     *
     * @returns The rendered getter code.
     */
    protected abstract renderContextTokenListIndexedGetterDecl(
        t: ContextTokenListIndexedGetterDecl): Lines;

    /**
     * Renders the catch clause which handles recognition exceptions in a rule function.
     *
     * @param t The exception clause to render.
     *
     * @returns The rendered exception clause.
     */
    protected abstract renderExceptionClause(t: ExceptionClause): Lines;

    /**
     * Renders an alternative block which can be predicted with LL(1) analysis.
     *
     * @param t The alternative block to render.
     *
     * @returns The rendered block.
     */
    protected abstract renderLL1AltBlock(t: LL1AltBlock): Lines;

    /**
     * Renders an optional block which can be predicted with LL(1) analysis.
     *
     * @param t The optional block to render.
     *
     * @returns The rendered block.
     */
    protected abstract renderLL1OptionalBlock(t: LL1OptionalBlock): Lines;

    /**
     * Renders an optional block with a single alternative which can be predicted with LL(1) analysis.
     *
     * @param t The optional block to render.
     *
     * @returns The rendered block.
     */
    protected abstract renderLL1OptionalBlockSingleAlt(t: LL1OptionalBlockSingleAlt): Lines;

    /**
     * Renders a star loop (`*`) with a single alternative which can be predicted with LL(1) analysis.
     *
     * @param t The loop to render.
     *
     * @returns The rendered loop.
     */
    protected abstract renderLL1StarBlockSingleAlt(t: LL1StarBlockSingleAlt): Lines;

    /**
     * Renders a plus loop (`+`) with a single alternative which can be predicted with LL(1) analysis.
     *
     * @param t The loop to render.
     *
     * @returns The rendered loop.
     */
    protected abstract renderLL1PlusBlockSingleAlt(t: LL1PlusBlockSingleAlt): Lines;

    /**
     * Renders the match of a single token.
     *
     * @param t The token match to render.
     *
     * @returns The rendered match statement.
     */
    protected abstract renderMatchToken(t: MatchToken): Lines;

    /**
     * Renders the match of a token set.
     *
     * @param t The set match to render.
     *
     * @returns The rendered match statement.
     */
    protected abstract renderMatchSet(t: MatchSet): Lines;

    /**
     * Renders the match of a negated token set (`~`).
     *
     * @param t The negated match to render.
     *
     * @returns The rendered match statement.
     */
    protected abstract renderMatchNotSet(t: MatchNotSet): Lines;

    /**
     * Renders the declaration of a rule context variable in a rule function.
     *
     * @param t The declaration to render.
     *
     * @returns The rendered declaration.
     */
    protected abstract renderRuleContextDecl(t: RuleContextDecl): Lines;

    /**
     * Renders the declaration of a list of rule contexts in a rule function.
     *
     * @param t The declaration to render.
     *
     * @returns The rendered declaration.
     */
    protected abstract renderRuleContextListDecl(t: RuleContextListDecl): Lines;

    /**
     * Renders the declaration of a struct or class of the output model, such as a rule context class.
     *
     * @param t The struct declaration to render.
     *
     * @returns The rendered declaration.
     */
    protected abstract renderStructDecl(t: StructDecl): Lines;

    /**
     * Renders an inline test whether the lookahead token is contained in a token set.
     *
     * @param t The set test to render.
     *
     * @returns The rendered test expression.
     */
    protected abstract renderTestSetInline(t: TestSetInline): Lines;

    /**
     * Renders the declaration of a token variable in a rule function.
     *
     * @param t The declaration to render.
     *
     * @returns The rendered declaration.
     */
    protected abstract renderTokenDecl(t: TokenDecl): Lines;

    /**
     * Renders the declaration of a token type variable.
     *
     * @param t The declaration to render.
     *
     * @returns The rendered declaration.
     */
    protected abstract renderTokenTypeDecl(t: TokenTypeDecl): Lines;

    /**
     * Renders the declaration of a list of tokens in a rule function.
     *
     * @param t The declaration to render.
     *
     * @returns The rendered declaration.
     */
    protected abstract renderTokenListDecl(t: TokenListDecl): Lines;

    /**
     * Renders the statement which throws a no viable alternative exception.
     *
     * @param t The throw statement to render.
     *
     * @returns The rendered throw statement.
     */
    protected abstract renderThrowNoViableAlt(t: ThrowNoViableAlt): Lines;

    /**
     * Renders a wildcard match (`.`) which consumes any token.
     *
     * @param t The wildcard match to render.
     *
     * @returns The rendered match statement.
     */
    protected abstract renderWildcard(t: Wildcard): Lines;

    /**
     * Renders the getter declaration in a rule context class for an element of a rule context list, selected by
     * index.
     *
     * @param t The getter declaration.
     *
     * @returns The rendered getter code.
     */
    protected abstract renderContextRuleListIndexedGetterDecl(
        t: ContextRuleListIndexedGetterDecl): Lines;

    /**
     * Renders a star loop (`*`) which is not a single-alternative LL(1) loop.
     *
     * @param t The loop to render.
     *
     * @returns The rendered loop.
     */
    protected abstract renderStarBlock(t: StarBlock): Lines;

    /**
     * Renders a plus loop (`+`) which is not a single-alternative LL(1) loop.
     *
     * @param t The loop to render.
     *
     * @returns The rendered loop.
     */
    protected abstract renderPlusBlock(t: PlusBlock): Lines;

    /**
     * Renders an optional block (`?`) which is not an LL(1) optional block.
     *
     * @param t The optional block to render.
     *
     * @returns The rendered block.
     */
    protected abstract renderOptionalBlock(t: OptionalBlock): Lines;

    /**
     * Renders the statement which captures the lookahead token before testing a prediction guard.
     *
     * @param guard The prediction guard.
     *
     * @returns The capture code.
     */
    protected abstract renderPredictionGuardCapture(guard: PredictionGuard): Lines;

    /**
     * Renders the condition which indicates whether adaptive prediction must still run. It is true when a syntax
     * error was already reported or when the lookahead token can start the consuming alternative.
     *
     * @param guard The prediction guard.
     *
     * @returns The guard condition as code.
     */
    protected abstract renderPredictionGuardTest(guard: PredictionGuard): string;

    /**
     * Renders a block of alternatives which requires adaptive prediction.
     *
     * @param t The alternative block to render.
     *
     * @returns The rendered block.
     */
    protected abstract renderAltBlock(t: AltBlock): Lines;

    /**
     * Renders the invocation of a rule.
     *
     * @param t The rule invocation to render.
     *
     * @returns The rendered invocation.
     */
    protected abstract renderInvokeRule(t: InvokeRule): Lines;

    /**
     * Renders a semantic predicate.
     *
     * @param t The predicate to render.
     *
     * @returns The rendered predicate.
     */
    protected abstract renderSemPred(t: SemPred): Lines;

    /**
     * Renders an action block.
     *
     * @param t The action to render.
     *
     * @returns The rendered action.
     */
    protected abstract renderAction(t: Action): Lines;

    /**
     * Renders a reference to a labeled element (e.g. `$label`).
     *
     * @param t The label reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderLabelRef(t: LabelRef): Lines;

    /**
     * Renders the `skip` lexer command.
     *
     * @returns The rendered command.
     */
    protected abstract renderLexerSkipCommand(): Lines;

    /**
     * Renders the `more` lexer command.
     *
     * @returns The rendered command.
     */
    protected abstract renderLexerMoreCommand(): Lines;

    /**
     * Renders the `popMode` lexer command.
     *
     * @returns The rendered command.
     */
    protected abstract renderLexerPopModeCommand(): Lines;

    /**
     * Renders the `type` lexer command with its token type argument.
     *
     * @param t The token type argument.
     *
     * @returns The rendered command.
     */
    protected abstract renderLexerTypeCommand(t: string): Lines;

    /**
     * Renders the `channel` lexer command with its channel argument.
     *
     * @param t The channel argument.
     *
     * @returns The rendered command.
     */
    protected abstract renderLexerChannelCommand(t: string): Lines;

    /**
     * Renders the `mode` lexer command with its mode argument.
     *
     * @param t The mode argument.
     *
     * @returns The rendered command.
     */
    protected abstract renderLexerModeCommand(t: string): Lines;

    /**
     * Renders the `pushMode` lexer command with its mode argument.
     *
     * @param t The mode argument.
     *
     * @returns The rendered command.
     */
    protected abstract renderLexerPushModeCommand(t: string): Lines;

    /**
     * Renders literal text inside an action.
     *
     * @param t The action text to render.
     *
     * @returns The rendered text.
     */
    protected abstract renderActionText(t: ActionText): Lines;

    /**
     * Renders a reference to a rule argument.
     *
     * @param t The argument reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderArgRef(t: ArgRef): Lines;

    /**
     * Renders a reference to a list label.
     *
     * @param t The list label reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderListLabelRef(t: ListLabelRef): Lines;

    /**
     * Renders a reference to a local variable.
     *
     * @param t The local reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderLocalRef(t: LocalRef): Lines;

    /**
     * Renders a reference to a non-local attribute of another rule (`$rule::attribute`).
     *
     * @param t The attribute reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderNonLocalAttrRef(t: NonLocalAttrRef): Lines;

    /**
     * Renders a reference to a return value of a rule invocation, qualified by its label.
     *
     * @param t The return value reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderQRetValueRef(t: QRetValueRef): Lines;

    /**
     * Renders a reference to a return value of the current rule.
     *
     * @param t The return value reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderRetValueRef(t: RetValueRef): Lines;

    /**
     * Renders a reference to a property of a rule invocation (e.g. `$rule.text`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderRulePropertyRef(t: RulePropertyRef): Lines;

    /**
     * Renders a reference to the context property of a rule invocation (`$rule.ctx`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderRulePropertyRefCtx(t: RulePropertyRefCtx): Lines;

    /**
     * Renders a reference to the parser property of a rule invocation (`$rule.parser`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderRulePropertyRefParser(t: RulePropertyRefParser): Lines;

    /**
     * Renders a reference to the start token property of a rule invocation (`$rule.start`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderRulePropertyRefStart(t: RulePropertyRefStart): Lines;

    /**
     * Renders a reference to the stop token property of a rule invocation (`$rule.stop`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderRulePropertyRefStop(t: RulePropertyRefStop): Lines;

    /**
     * Renders a reference to the text property of a rule invocation (`$rule.text`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderRulePropertyRefText(t: RulePropertyRefText): Lines;

    /**
     * Renders an assignment to a rule attribute.
     *
     * @param t The attribute assignment to render.
     *
     * @returns The rendered assignment.
     */
    protected abstract renderSetAttr(t: SetAttr): Lines;

    /**
     * Renders an assignment to a non-local attribute of another rule (`$rule::attribute = value`).
     *
     * @param t The attribute assignment to render.
     *
     * @returns The rendered assignment.
     */
    protected abstract renderSetNonLocalAttr(t: SetNonLocalAttr): Lines;

    /**
     * Renders a reference to the context property of the current rule (`$ctx`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderThisRulePropertyRefCtx(t: ThisRulePropertyRefCtx): Lines;

    /**
     * Renders a reference to the parser property of the current rule (`$parser`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderThisRulePropertyRefParser(t: ThisRulePropertyRefParser): Lines;

    /**
     * Renders a reference to the start token property of the current rule (`$start`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderThisRulePropertyRefStart(t: ThisRulePropertyRefStart): Lines;

    /**
     * Renders a reference to the stop token property of the current rule (`$stop`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderThisRulePropertyRefStop(t: ThisRulePropertyRefStop): Lines;

    /**
     * Renders a reference to the text property of the current rule (`$text`).
     *
     * @param t The rule property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderThisRulePropertyRefText(t: ThisRulePropertyRefText): Lines;

    /**
     * Renders a reference to the channel property of a token (`$token.channel`).
     *
     * @param t The token property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderTokenPropertyRefChannel(t: TokenPropertyRefChannel): Lines;

    /**
     * Renders a reference to the index property of a token (`$token.index`).
     *
     * @param t The token property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderTokenPropertyRefIndex(t: TokenPropertyRefIndex): Lines;

    /**
     * Renders a reference to the integer property of a token (`$token.int`).
     *
     * @param t The token property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderTokenPropertyRefInt(t: TokenPropertyRefInt): Lines;

    /**
     * Renders a reference to the line property of a token (`$token.line`).
     *
     * @param t The token property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderTokenPropertyRefLine(t: TokenPropertyRefLine): Lines;

    /**
     * Renders a reference to the position property of a token (`$token.pos`).
     *
     * @param t The token property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderTokenPropertyRefPos(t: TokenPropertyRefPos): Lines;

    /**
     * Renders a reference to the text property of a token (`$token.text`).
     *
     * @param t The token property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderTokenPropertyRefText(t: TokenPropertyRefText): Lines;

    /**
     * Renders a reference to the type property of a token (`$token.type`).
     *
     * @param t The token property reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderTokenPropertyRefType(t: TokenPropertyRefType): Lines;

    /**
     * Renders a reference to a token.
     *
     * @param t The token reference to render.
     *
     * @returns The rendered reference.
     */
    protected abstract renderTokenRef(t: TokenRef): Lines;

    /**
     * Renders the addition of an element to a list label (`label+=element`).
     *
     * @param a The label list addition to render.
     *
     * @returns The rendered statement.
     */
    protected abstract renderAddToLabelList(a: AddToLabelList): Lines;

    /**
     * Renders the declaration of a rule attribute, such as an argument, return value or local variable.
     *
     * @param d The attribute declaration to render.
     *
     * @returns The rendered declaration.
     */
    protected abstract renderAttributeDecl(d: AttributeDecl): Lines;

    /**
     * Renders the statement which captures the next token in the input stream.
     *
     * @param d The token capture to render.
     *
     * @returns The rendered capture statement.
     */
    protected abstract renderCaptureNextToken(d: CaptureNextToken): Lines;

    /**
     * Renders the statement which captures the token type of the next token in the input stream.
     *
     * @param d The token type capture to render.
     *
     * @returns The rendered capture statement.
     */
    protected abstract renderCaptureNextTokenType(d: CaptureNextTokenType): Lines;

    /**
     * Renders the dispatch method in a rule context class which calls the visitor method for the current alternative.
     *
     * @param struct The struct declaration.
     *
     * @returns The rendered dispatch method.
     */
    protected abstract renderVisitorDispatchMethod(struct: StructDecl): Lines;

    /**
     * Renders the dispatch method in a rule context class which calls the listener methods for entering and exiting
     * the rule or alternative.
     *
     * @param struct The struct declaration.
     * @param method The listener dispatch method to render.
     *
     * @returns The rendered dispatch method.
     */
    protected abstract renderListenerDispatchMethod(struct: StructDecl,
        method: ListenerDispatchMethod): Lines;

    /**
     * Renders the context class for a labeled alternative of a rule.
     *
     * @param currentRule The rule function containing the alternative.
     * @param struct The struct declaration of the labeled alternative.
     *
     * @returns The rendered context class.
     */
    protected abstract renderAltLabelStructDecl(currentRule: RuleFunction,
        struct: AltLabelStructDecl): Lines;

    /**
     * Renders the function or method which implements a parser rule.
     *
     * @param namedActions The named actions of the grammar, such as header and members.
     * @param currentRule The rule function to render.
     *
     * @returns The rendered rule function.
     */
    protected abstract renderRuleFunction(namedActions: NamedActions,
        currentRule: RuleFunction): Lines;

    /**
     * Renders the function or method which implements a left-recursive parser rule.
     *
     * @param namedActions The named actions of the grammar, such as header and members.
     * @param currentRule The left-recursive rule function to render.
     *
     * @returns The rendered rule function.
     */
    protected abstract renderLeftRecursiveRuleFunction(namedActions: NamedActions,
        currentRule: LeftRecursiveRuleFunction): Lines;

    /**
     * Renders the serialized ATN data for the recognizer.
     *
     * @param model The serialized ATN model.
     *
     * @returns The rendered serialized ATN.
     */
    protected abstract renderSerializedATN(model: SerializedATN): Lines;

    /**
     * Renders the helper function which evaluates the semantic predicates of a rule.
     *
     * @param r The sempred function model.
     *
     * @returns The rendered sempred function.
     */
    protected abstract renderRuleSempredFunction(r: RuleSempredFunction): Lines;

    /**
     * Escapes a Unicode code point according to the syntax of the target language.
     *
     * @param codePoint The Unicode code point to escape.
     * @param escape If true, the code point is escaped with a leading backslash.
     *
     * @returns The escaped code point as a string.
     */
    protected createUnicodeEscapedCodePoint(codePoint: number, escape?: boolean): string {
        let result = this.escapeCodePoint(codePoint);

        if (escape) {
            result = "\\" + result;
        }

        return result;
    }

    protected shouldUseUnicodeEscapeForCodePointInDoubleQuotedString(codePoint: number): boolean {
        return codePoint < 0x20   // Control characters up to but not including space.
            || codePoint === 0x5C // backslash
            || codePoint >= 0x7F; // DEL and beyond (keeps source code 7-bit US-ASCII).
    }

    protected escapeChar(v: number): string {
        return `\\u${v.toString(16).padStart(4, "0")}`;
    }

    protected renderActionChunks(chunks?: ActionChunk[]): Lines {
        const result: Lines = [];

        if (chunks) {
            for (const chunk of chunks) {
                const method = this.actionMap.get(chunk.constructor as OutputModelObjectConstructor);
                if (method) {
                    result.push(...method(chunk));
                } else {
                    throw new Error(`Unhandled action type: ${chunk.constructor.name}`);
                }
            }
        }

        return result;
    }

    /**
     * For any action chunk, what is correctly-typed context struct ptr?
     *
     * @param actionChunk The action chunk to render the context for.
     *
     * @returns The rendered context as a string. If the action chunk does not have a context, an empty string
     *          is returned.
     */
    protected renderContext(actionChunk: ActionChunk): string {
        if (!actionChunk.ctx) {
            return "";
        }

        return this.renderTypedContext(actionChunk.ctx);
    }

    protected renderFileHeader(file: OutputFile): Lines {
        return [`// Generated from ${file.grammarFileName} by antlr-ng ${antlrVersion} (generator ${this.version}). ` +
            "Do not edit!"];
    }

    /**
     * Returns the default message for a predicate context value which is missing at runtime. Generators can
     * override this method to use a different message.
     *
     * @param name The name of the missing predicate variable.
     *
     * @returns The error message.
     */
    protected predicateMissingValueMessage(name: string): string {
        return `Predicate value "${name}" is not set`;
    }

    /**
     * Returns the default message for a predicate function which is missing at runtime. Generators can override
     * this method to use a different message.
     *
     * @param name The name of the missing predicate function.
     *
     * @returns The error message.
     */
    protected predicateMissingFunctionMessage(name: string): string {
        return `Predicate function "${name}" is not set`;
    }

    /**
     * Returns the default message for a predicate function return value with an unexpected runtime type.
     * Generators can override this method to use a different message.
     *
     * @param name The name of the predicate function.
     * @param expected The expected predicate type.
     *
     * @returns The error message.
     */
    protected predicateFunctionReturnTypeMessage(name: string, expected: PredicateType): string {
        return `Predicate function "${name}" must return ${expected}`;
    }

    /**
     * Returns the default message for a division by zero in a predicate expression. Generators can override this
     * method to use a different message.
     *
     * @returns The error message.
     */
    protected predicateDivisionByZeroMessage(): string {
        return "Division by zero in predicate";
    }

    /**
     * Returns the default message for a predicate context value with an unexpected runtime type. Generators can
     * override this method to use a different message.
     *
     * @param name The name of the predicate variable.
     * @param expected The expected predicate type.
     *
     * @returns The error message.
     */
    protected predicateTypeMismatchMessage(name: string, expected: PredicateType): string {
        return `Predicate value "${name}" must be of type ${expected}`;
    }

    protected escapeWord(word: string): string {
        return word + "_";
    }

    /**
     * Escapes a Unicode code point as a Java-style escape sequence. Supplementary code points are rendered as a
     * surrogate pair. Target generators with a different escape syntax override this method.
     *
     * @param codePoint The Unicode code point to escape.
     *
     * @returns The escaped code point as a string.
     */
    protected escapeCodePoint(codePoint: number): string {
        if (Character.isSupplementaryCodePoint(codePoint)) {
            return `\\u${Character.highSurrogate(codePoint).toString(16).toUpperCase().padStart(4, "0")}` +
                `\\u${Character.lowSurrogate(codePoint).toString(16).toUpperCase().padStart(4, "0")}`;
        }

        return `\\u${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
    }

    protected startRendering(section: string): Lines {
        if (this.logRendering) {
            return [`/* Start rendering ${section} */`];
        }

        return [];
    }

    protected endRendering(section: string, lines: Lines): Lines {
        if (this.logRendering) {
            if (lines.length === 1) {
                // Don't render log lines if the section is empty.
                return [];
            }

            lines.push(`/* End rendering ${section} */`);
        }

        return lines;
    }

    /**
     * Appends all lines to the target list. Unlike `target.push(...lines)` this works for very large lists too:
     * the spread passes each line as a separate argument, which exceeds the call stack for about 125k lines.
     * Use it for everything whose size grows with the grammar (whole files, all rule functions, serialized ATN).
     *
     * @param target The list to append to.
     * @param lines The lines to append.
     */
    protected append(target: Lines, lines: Lines): void {
        for (const line of lines) {
            target.push(line);
        }
    }

    protected renderSourceOps(srcOps: Array<SrcOp | null> | undefined): Lines {
        const result: Lines = this.startRendering("SourceOps");

        srcOps?.forEach((srcOp) => {
            if (srcOp) {
                const method = this.srcOpMap.get(srcOp.constructor as OutputModelObjectConstructor);
                if (method) {
                    result.push(...method(srcOp));
                } else {
                    throw new Error(`Unhandled source op type: ${srcOp.constructor.name}`);
                }
            }
        });

        return this.endRendering("SourceOps", result);
    }

    protected renderCodeBlockForAlt(currentAltCodeBlock: CodeBlockForAlt): Lines {
        const result: Lines = this.startRendering("CodeBlockForAlt");

        result.push(...this.renderDecls(currentAltCodeBlock.locals));
        result.push(...this.renderSourceOps(currentAltCodeBlock.preamble));
        result.push(...this.renderSourceOps(currentAltCodeBlock.ops));

        return this.endRendering("CodeBlockForAlt", result);
    }

    protected renderDecls(decls: Iterable<Decl>): Lines {
        const result: Lines = this.startRendering("Decls");

        for (const decl of decls) {
            const method = this.srcOpMap.get(decl.constructor as OutputModelObjectConstructor);
            if (method) {
                result.push(...method(decl));
            } else {
                throw new Error(`Unhandled source op type: ${decl.constructor.name}`);
            }
        }

        return this.endRendering("Decls", result);
    }

    protected renderDispatchMethods(struct: StructDecl): Lines {
        const result: Lines = [];

        for (const method of struct.dispatchMethods) {
            if (method instanceof VisitorDispatchMethod) {
                result.push(...this.renderVisitorDispatchMethod(struct));
            } else if (method instanceof ListenerDispatchMethod) {
                result.push(...this.renderListenerDispatchMethod(struct, method));
            }
        }

        return result;

    }

    protected renderRuleFunctions(namedActions: NamedActions, funcs: RuleFunction[]): Lines {
        const result: Lines = [];

        if (funcs.length > 0) {
            funcs.forEach((f) => {
                if (f instanceof LeftRecursiveRuleFunction) {
                    result.push(...this.renderLeftRecursiveRuleFunction(namedActions, f));
                } else {
                    result.push(...this.renderRuleFunction(namedActions, f));
                }
            });
            result.push("");
        }

        return result;
    }
    private filenameForType({ forDeclarationFile, type, grammarName }: IFilenameForTypeParameters): string {
        const extension = (forDeclarationFile && this.declarationFileExtension)
            ? this.declarationFileExtension
            : this.codeFileExtension;

        return grammarName + type + extension;
    }

    private fillActionMap(): Map<OutputModelObjectConstructor, Renderer> {
        // The types record makes sure that every action chunk class has a renderer.
        return buildRendererMap<ActionChunkTypes>({
            ActionText: { ctor: ActionText, render: this.renderActionText.bind(this) },
            ArgRef: { ctor: ArgRef, render: this.renderArgRef.bind(this) },
            ListLabelRef: { ctor: ListLabelRef, render: this.renderListLabelRef.bind(this) },
            LocalRef: { ctor: LocalRef, render: this.renderLocalRef.bind(this) },
            NonLocalAttrRef: { ctor: NonLocalAttrRef, render: this.renderNonLocalAttrRef.bind(this) },
            QRetValueRef: { ctor: QRetValueRef, render: this.renderQRetValueRef.bind(this) },
            RetValueRef: { ctor: RetValueRef, render: this.renderRetValueRef.bind(this) },
            RulePropertyRef: { ctor: RulePropertyRef, render: this.renderRulePropertyRef.bind(this) },
            RulePropertyRefCtx: { ctor: RulePropertyRefCtx, render: this.renderRulePropertyRefCtx.bind(this) },
            RulePropertyRefParser: { ctor: RulePropertyRefParser, render: this.renderRulePropertyRefParser.bind(this) },
            RulePropertyRefStart: { ctor: RulePropertyRefStart, render: this.renderRulePropertyRefStart.bind(this) },
            RulePropertyRefStop: { ctor: RulePropertyRefStop, render: this.renderRulePropertyRefStop.bind(this) },
            RulePropertyRefText: { ctor: RulePropertyRefText, render: this.renderRulePropertyRefText.bind(this) },
            SetAttr: { ctor: SetAttr, render: this.renderSetAttr.bind(this) },
            SetNonLocalAttr: { ctor: SetNonLocalAttr, render: this.renderSetNonLocalAttr.bind(this) },
            ThisRulePropertyRefCtx: {
                ctor: ThisRulePropertyRefCtx,
                render: this.renderThisRulePropertyRefCtx.bind(this),
            },
            ThisRulePropertyRefParser: {
                ctor: ThisRulePropertyRefParser,
                render: this.renderThisRulePropertyRefParser.bind(this),
            },
            ThisRulePropertyRefStart: {
                ctor: ThisRulePropertyRefStart,
                render: this.renderThisRulePropertyRefStart.bind(this),
            },
            ThisRulePropertyRefStop: {
                ctor: ThisRulePropertyRefStop,
                render: this.renderThisRulePropertyRefStop.bind(this),
            },
            ThisRulePropertyRefText: {
                ctor: ThisRulePropertyRefText,
                render: this.renderThisRulePropertyRefText.bind(this),
            },
            TokenPropertyRefChannel: {
                ctor: TokenPropertyRefChannel,
                render: this.renderTokenPropertyRefChannel.bind(this),
            },
            TokenPropertyRefIndex: { ctor: TokenPropertyRefIndex, render: this.renderTokenPropertyRefIndex.bind(this) },
            TokenPropertyRefInt: { ctor: TokenPropertyRefInt, render: this.renderTokenPropertyRefInt.bind(this) },
            TokenPropertyRefLine: { ctor: TokenPropertyRefLine, render: this.renderTokenPropertyRefLine.bind(this) },
            TokenPropertyRefPos: { ctor: TokenPropertyRefPos, render: this.renderTokenPropertyRefPos.bind(this) },
            TokenPropertyRefText: { ctor: TokenPropertyRefText, render: this.renderTokenPropertyRefText.bind(this) },
            TokenPropertyRefType: { ctor: TokenPropertyRefType, render: this.renderTokenPropertyRefType.bind(this) },
            TokenRef: { ctor: TokenRef, render: this.renderTokenRef.bind(this) },
        });
    }

    private fillSrcOpMap(): Map<OutputModelObjectConstructor, Renderer> {
        // The types record makes sure that every source op class has a renderer.
        return buildRendererMap<SourceOpTypes>({
            AddToLabelList: { ctor: AddToLabelList, render: this.renderAddToLabelList.bind(this) },
            AttributeDecl: { ctor: AttributeDecl, render: this.renderAttributeDecl.bind(this) },
            CaptureNextToken: { ctor: CaptureNextToken, render: this.renderCaptureNextToken.bind(this) },
            CaptureNextTokenType: { ctor: CaptureNextTokenType, render: this.renderCaptureNextTokenType.bind(this) },
            CodeBlockForAlt: { ctor: CodeBlockForAlt, render: this.renderCodeBlockForAlt.bind(this) },
            CodeBlockForOuterMostAlt: {
                ctor: CodeBlockForOuterMostAlt,
                render: this.renderCodeBlockForOuterMostAlt.bind(this),
            },
            ContextRuleGetterDecl: { ctor: ContextRuleGetterDecl, render: this.renderContextRuleGetterDecl.bind(this) },
            ContextRuleListGetterDecl: {
                ctor: ContextRuleListGetterDecl,
                render: this.renderContextRuleListGetterDecl.bind(this),
            },
            ContextRuleListIndexedGetterDecl: {
                ctor: ContextRuleListIndexedGetterDecl,
                render: this.renderContextRuleListIndexedGetterDecl.bind(this),
            },
            ContextTokenGetterDecl: {
                ctor: ContextTokenGetterDecl,
                render: this.renderContextTokenGetterDecl.bind(this),
            },
            ContextTokenListGetterDecl: {
                ctor: ContextTokenListGetterDecl,
                render: this.renderContextTokenListGetterDecl.bind(this),
            },
            ContextTokenListIndexedGetterDecl: {
                ctor: ContextTokenListIndexedGetterDecl,
                render: this.renderContextTokenListIndexedGetterDecl.bind(this),
            },
            ExceptionClause: { ctor: ExceptionClause, render: this.renderExceptionClause.bind(this) },
            LL1AltBlock: { ctor: LL1AltBlock, render: this.renderLL1AltBlock.bind(this) },
            LL1OptionalBlock: { ctor: LL1OptionalBlock, render: this.renderLL1OptionalBlock.bind(this) },
            LL1OptionalBlockSingleAlt: {
                ctor: LL1OptionalBlockSingleAlt,
                render: this.renderLL1OptionalBlockSingleAlt.bind(this),
            },
            LL1StarBlockSingleAlt: { ctor: LL1StarBlockSingleAlt, render: this.renderLL1StarBlockSingleAlt.bind(this) },
            LL1PlusBlockSingleAlt: { ctor: LL1PlusBlockSingleAlt, render: this.renderLL1PlusBlockSingleAlt.bind(this) },
            MatchToken: { ctor: MatchToken, render: this.renderMatchToken.bind(this) },
            MatchSet: { ctor: MatchSet, render: this.renderMatchSet.bind(this) },
            MatchNotSet: { ctor: MatchNotSet, render: this.renderMatchNotSet.bind(this) },
            RuleContextDecl: { ctor: RuleContextDecl, render: this.renderRuleContextDecl.bind(this) },
            RuleContextListDecl: { ctor: RuleContextListDecl, render: this.renderRuleContextListDecl.bind(this) },
            StructDecl: { ctor: StructDecl, render: this.renderStructDecl.bind(this) },
            TestSetInline: { ctor: TestSetInline, render: this.renderTestSetInline.bind(this) },
            TokenDecl: { ctor: TokenDecl, render: this.renderTokenDecl.bind(this) },
            TokenTypeDecl: { ctor: TokenTypeDecl, render: this.renderTokenTypeDecl.bind(this) },
            TokenListDecl: { ctor: TokenListDecl, render: this.renderTokenListDecl.bind(this) },
            ThrowNoViableAlt: { ctor: ThrowNoViableAlt, render: this.renderThrowNoViableAlt.bind(this) },
            Wildcard: { ctor: Wildcard, render: this.renderWildcard.bind(this) },
            StarBlock: { ctor: StarBlock, render: this.renderStarBlock.bind(this) },
            PlusBlock: { ctor: PlusBlock, render: this.renderPlusBlock.bind(this) },
            OptionalBlock: { ctor: OptionalBlock, render: this.renderOptionalBlock.bind(this) },
            AltBlock: { ctor: AltBlock, render: this.renderAltBlock.bind(this) },
            InvokeRule: { ctor: InvokeRule, render: this.renderInvokeRule.bind(this) },
            SemPred: { ctor: SemPred, render: this.renderSemPred.bind(this) },
            Action: { ctor: Action, render: this.renderAction.bind(this) },
        });
    }

    private fillLexerCommandMap(): Map<string, () => Lines> {
        // The record type makes sure that each command in `Constants.LexerCommands` has a renderer.
        const renderers: Record<LexerCommandName, () => Lines> = {
            skip: this.renderLexerSkipCommand.bind(this),
            more: this.renderLexerMoreCommand.bind(this),
            popMode: this.renderLexerPopModeCommand.bind(this),
        };

        return new Map(Object.entries(renderers));
    }

    private fillLexerCallCommandMap(): Map<string, (arg: string) => Lines> {
        const renderers: Record<LexerCallCommandName, (arg: string) => Lines> = {
            type: this.renderLexerTypeCommand.bind(this),
            channel: this.renderLexerChannelCommand.bind(this),
            mode: this.renderLexerModeCommand.bind(this),
            pushMode: this.renderLexerPushModeCommand.bind(this),
        };

        return new Map(Object.entries(renderers));
    }
}
