/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IGenerationOptions } from "../config/config.js";
import type { GrammarAST } from "../tool/ast/GrammarAST.js";
import type { Grammar } from "../tool/Grammar.js";
import type { Rule } from "../tool/Rule.js";
import type { LexerFile } from "./model/LexerFile.js";
import type { ListenerFile } from "./model/ListenerFile.js";
import type { ParserFile } from "./model/ParserFile.js";
import type { VisitorFile } from "./model/VisitorFile.js";

/** Represents a single code point in Unicode. */
export type CodePoint = number;

/**
 * A list of lines of generated code. `undefined` entries are rendered as empty lines.
 */
export type Lines = Array<string | undefined>;

/**
 * Data a generator can fill in when any of the top-level render functions is called. It's then available in all
 * rendering functions, without the need to pass it around.
 */
export interface ISharedInvariants {
    /** The name of the recognizer (parser or lexer) which is currently being generated. */
    recognizerName: string;

    /** The name of the grammar which is currently being generated. */
    grammarName: string;

    /** The file name of the grammar which is currently being generated. */
    grammarFileName: string;

    /** The type used for token labels in the target language. */
    tokenLabelType: string;

    /** If true, we are generating a declaration file (e.g. a header file). */
    declaration: boolean;

    /** Additional target-specific invariants. */
    [stringKey: string]: string | boolean | undefined;
}

/** The parameters of the file render methods of a target generator. */
export interface IRenderFileParameters<TFile> {
    /** The model object for details. */
    file: TFile;

    /** If true, render the declaration file for the file (e.g. a C++ header or a TypeScript definition file). */
    declaration: boolean;

    /** Details for code generation. */
    options: IGenerationOptions;
}

/** A value in a predicate context of a test driver. */
export type TestPredicateValue = boolean | number | string;

/** The type of a predicate value. */
export type TestPredicateType = "boolean" | "number" | "text";

/**
 * A function in a predicate context of a test driver. When called, it prints its name and its arguments to the
 * standard output (e.g. `isReady(x, 2)`) and returns a fixed value.
 */
export interface ITestPredicateFunction {
    /** The types of the parameters of the function, in the order the grammar passes them. */
    parameters: TestPredicateType[];

    /** The value the function returns. */
    result: TestPredicateValue;
}

/** The entries of a predicate context of a test driver, keyed by the name used in the predicate expressions. */
export type TestPredicateEntries = Record<string, TestPredicateValue | ITestPredicateFunction>;

/** The parameters of {@link ITargetGeneratorCallables.renderTestFile}. */
export interface IRenderTestFileParameters {
    /** The name of the grammar to be tested. */
    grammarName: string;

    /** The name of the lexer to be used in the test. */
    lexerName: string;

    /** The name of the parser to be used in the test. */
    parserName: string | undefined;

    /** The start rule of the parser to be used in the test. */
    parserStartRuleName: string | undefined;

    /** If true, the test will show diagnostic errors in the output. */
    showDiagnosticErrors: boolean;

    /** If true, the test will print ATN tracing information. */
    traceATN: boolean;

    /** If true, the test will profile the parsing process. */
    profile: boolean;

    /** If true, the test will show the DFA state information from the lexer. */
    showDFA: boolean;

    /** If true, the test will use a listener to print processing information. */
    useListener: boolean;

    /** If true, the test will use a visitor. This is used mostly to test importing the generated visitor class. */
    useVisitor: boolean;

    /**
     * The prediction mode to be used in the test. This can be one of the following: "LL", "SLL",
     * "LL_EXACT_AMBIG_DETECTION". If undefined, the default prediction mode of the parser will be used.
     */
    predictionMode: string;

    /** If true, the test will build a parse tree from the input string and print it. */
    buildParseTree: boolean;

    /**
     * Entries for the predicate contexts of the lexer and the parser, which are generated for expression predicates.
     * Entries not listed here stay unset. If given, the test catches an exception thrown during recognition and
     * prints its message as a line to the error output.
     */
    predicateContext?: {
        lexer?: TestPredicateEntries;
        parser?: TestPredicateEntries;
    };
}

/** The parameters of {@link ITargetGenerator.renderRecRuleLabeledAltStartAction}. */
export interface IRenderRecRuleLabeledAltStartActionParameters {
    /** The name of the parser. */
    parserName: string;

    /** The name of the rule. */
    ruleName: string;

    /** The label of the alternative. */
    currentAltLabel: string;

    /** The label of the left recursive rule reference, if any. */
    label: string | undefined;

    /** If true, the label is a list label. */
    isListLabel: boolean;
}

/** The parameters of {@link ITargetGenerator.renderRecRuleAltStartAction}. */
export interface IRenderRecRuleAltStartActionParameters {
    /** The name of the parser. */
    parserName: string;

    /** The name of the rule. */
    ruleName: string;

    /** The name of the rule context. */
    ctxName: string;

    /** The label of the left recursive rule reference, if any. */
    label: string | undefined;

    /** If true, the label is a list label. */
    isListLabel: boolean;
}

/** The parameters of {@link ITargetGenerator.getRecognizerFileName}. */
export interface IGetRecognizerFileNameParameters {
    /** If true, the file name is for a declaration file (e.g. TParser.h), otherwise for a code file. */
    forDeclarationFile: boolean;

    /** The name of the recognizer, such as TParser or TLexer. */
    recognizerName: string;

    /**
     * True if the recognizer is a lexer, false if it is a parser. Needed for targets that name files after the
     * grammar and the kind of recognizer instead of using the recognizer name. Undefined if not known.
     */
    isLexer?: boolean;
}

/** The parameters of {@link ITargetGenerator.getTargetStringLiteralFromANTLRStringLiteral}. */
export interface IGetTargetStringLiteralFromANTLRStringLiteralParameters {
    /** The string literal to convert. */
    literal: string;

    /** If true, the string is quoted. If false, it is not. */
    addQuotes: boolean;

    /** If true, escape special characters. Default: false. */
    escapeSpecial?: boolean;
}

/**
 * This interface contains all methods of the target generator, which can be called to render specific
 * output model objects.
 */
export interface ITargetGeneratorCallables {
    /**
     * Renders a `ParserFile` output model.
     *
     * @param parameters The model object, the declaration flag and the generation options.
     *
     * @returns The generated code as a string.
     */
    renderParserFile(parameters: IRenderFileParameters<ParserFile>): string;

    /**
     * Renders a `LexerFile` output model.
     *
     * @param parameters The model object, the declaration flag and the generation options.
     *
     * @returns The generated code as a string.
     */
    renderLexerFile(parameters: IRenderFileParameters<LexerFile>): string;

    /**
     * Renders a `ListenerFile` output model.
     *
     * @param parameters The model object, the declaration flag and the generation options.
     *
     * @returns The generated code as a string.
     */
    renderListenerFile(parameters: IRenderFileParameters<ListenerFile>): string;

    /**
     * Renders a base version of a `ListenerFile` output model. This base class implements all methods of the listener
     * interface as empty methods. This is useful for the user to create a custom listener class by extending
     * this base class and overriding only the methods of interest.
     *
     * Languages that support optional methods (e.g. TypeScript) don't need such a base class. Custom listeners can
     * simply implement the interface and override only the methods of interest. The code generator has to insert
     * code to test if the method is implemented or not.
     *
     * @param parameters The model object, the declaration flag and the generation options.
     *
     * @returns The generated code as a string.
     */
    renderBaseListenerFile(parameters: IRenderFileParameters<ListenerFile>): string;

    /**
     * Renders a `VisitorFile` output model.
     *
     * @param parameters The model object, the declaration flag and the generation options.
     *
     * @returns The generated code as a string.
     */
    renderVisitorFile(parameters: IRenderFileParameters<VisitorFile>): string;

    /**
     * Renders a base version of a `VisitorFile` output model. This base class implements all methods of the visitor
     * interface as empty methods. This is useful for the user to create a custom visitors class by extending
     * this base class and overriding only the methods of interest.
     *
     * Languages that support optional methods (e.g. TypeScript) don't need such a base class. Custom listeners can
     * simply implement the interface and override only the methods of interest. The code generator has to insert
     * code to test if the method is implemented or not.
     *
     * @param parameters The model object, the declaration flag and the generation options.
     *
     * @returns The generated code as a string.
     */
    renderBaseVisitorFile(parameters: IRenderFileParameters<VisitorFile>): string;

    /**
     * Returns the label name for an implicitly labeled token reference, which is needed when an action refers to a
     * token by its name without an explicit label.
     *
     * @param tokenName The name of the token reference.
     *
     * @returns The implicit label name.
     */
    renderImplicitTokenLabel(tokenName: string): string;

    /**
     * Returns the label name for an implicitly labeled rule reference, which is needed when an action refers to a
     * rule by its name without an explicit label.
     *
     * @param ruleName The name of the referenced rule.
     *
     * @returns The implicit label name.
     */
    renderImplicitRuleLabel(ruleName: string): string;

    /**
     * Returns the label name for an implicitly labeled set or wildcard, which needs a label when an action refers to
     * it.
     *
     * @param id The unique identifier of the set or wildcard, usually the token index of the set.
     *
     * @returns The implicit label name.
     */
    renderImplicitSetLabel(id: string): string;

    /**
     * Returns the name of the list which holds the elements of a list label (`x+=`).
     *
     * @param label The label as written in the grammar.
     *
     * @returns The name of the list.
     */
    renderListLabelName(label: string): string;

    /**
     * Escapes an identifier if it is a reserved word in the target language.
     *
     * @param identifier The identifier to escape.
     *
     * @returns The escaped identifier, or the unchanged identifier if no escaping is needed.
     */
    escapeIfNeeded(identifier: string): string;

    /**
     * Renders the content of the unit test file with the given parameters. The test file is used to execute a single
     * unit test for a grammar. It contains the necessary imports, the test function and the code to parse
     * a given input string with the specified parser and lexer.
     *
     * @param parameters The names, options and flags for the test file.
     *
     * @returns The rendered test file as a string.
     */
    renderTestFile(parameters: IRenderTestFileParameters): string;
}

/** Defines the structure for a target generator. */
export interface ITargetGenerator extends ITargetGeneratorCallables {
    /** A unique identifier for the generator. */
    readonly id: string;

    /** The version of the generator. The major version must match the generator API version required by antlr-ng. */
    readonly version: string;

    /** The human readably language name for the generator. */
    readonly language: string;

    /** A list of specifiers that can be used to identify this language (not case sensitive). */
    readonly languageSpecifiers: string[];

    /** Does this target need a declaration file (e.g. a C/C++ header file or type definitions for JavaScript)? */
    readonly needsDeclarationFile?: boolean;

    /** The extension to be used for generated files which contain code (including the dot). */
    readonly codeFileExtension: string;

    /** The extension to be used for generated files which contain type definitions (including the dot). */
    readonly declarationFileExtension?: string;

    /** The name of the rule context class used for generated lexer action functions. */
    readonly lexerRuleContext: string;

    /** The rule context name is the rule followed by a suffix, e.g. r becomes rContext. */
    readonly ruleContextNameSuffix: string;

    /**
     * Does this target want a base listener class to be generated? Some languages (e.g. TypeScript) support optional
     * methods in interfaces, so a base listener class is not needed.
     */
    readonly wantsBaseListener: boolean;

    /**
     * Does this target want a base visitor class to be generated? Some languages (e.g. TypeScript) support optional
     * methods in interfaces, so a base visitor class is not needed.
     */
    readonly wantsBaseVisitor: boolean;

    /** Does this target support overloaded methods? */
    readonly supportsOverloadedMethods: boolean;

    /**
     * Can the serialized ATN represented as a sequence of integers instead of characters?
     * This is usually more efficient for memory usage and speed, but the serialized ATN can
     * become large for large grammars, which exceeds limits on array size in some target languages.
     */
    readonly isATNSerializedAsInts: boolean;

    /**
     * How many bits should be used to do inline token type tests? Java assumes a 64-bit word for bitsets. Must be a
     * valid word size for your target like 8, 16, 32, 64, etc...
     */
    readonly inlineTestSetWordSize: number;

    /**
     * Used to initialize the generator. This is called once before any generation takes place.
     * This method *cannot* be called from the constructor, as it needs to create lookup maps
     * that use the `this` reference. Classes which override this method *must* call `super.setUp()` first.
     */
    setUp(): void;

    /**
     * Renders the code which replaces the current rule context with a new context for the given context name and
     * updates the previous context variable.
     *
     * @param ctxName The name of the context to instantiate.
     *
     * @returns The context replacement code.
     */
    renderRecRuleReplaceContext(ctxName: string): Lines;

    /**
     * Renders the precedence predicate which guards an alternative of a left-recursive rule.
     *
     * @param precedence The precedence of the alternative.
     *
     * @returns The predicate code.
     */
    renderPrecedencePredicate(precedence: number): Lines;

    /**
     * Renders the assignment which copies a rule return value from the context named `src` into the current rule
     * return value named `name`.
     *
     * @param src The name of the source context.
     * @param name The name of the return value to copy.
     *
     * @returns The assignment code.
     */
    renderRecRuleSetReturnAction(src: string, name: string): Lines;

    /**
     * Renders the code which sets the stop token of the current rule context to the token before the current
     * lookahead.
     *
     * @returns The stop token assignment code.
     */
    renderRecRuleSetStopToken(): Lines;

    /**
     * Renders the code which stores the current rule context in the previous context variable before entering the
     * loop over the alternatives of a left-recursive rule (including notifying parse listeners where needed).
     *
     * @returns The code that saves the current context.
     */
    renderRecRuleSetPrevCtx(): Lines;

    /**
     * Renders the start action of a labeled alternative of a left-recursive rule, which creates the labeled rule
     * context and links it to its parent.
     *
     * @param parameters The details of the labeled alternative.
     *
     * @returns The start action code.
     */
    renderRecRuleLabeledAltStartAction(parameters: IRenderRecRuleLabeledAltStartActionParameters): Lines;

    /**
     * Renders the start action of an alternative of a left-recursive rule, which creates the rule context and links
     * it to its parent.
     *
     * @param parameters The details of the alternative.
     *
     * @returns The start action code.
     */
    renderRecRuleAltStartAction(parameters: IRenderRecRuleAltStartActionParameters): Lines;

    /**
     * Returns the renderer for the given lexer command, selected by whether the command has an argument.
     *
     * @param commandName The name of the lexer command.
     * @param arg The argument of the command, if any.
     *
     * @returns The renderer, or undefined if no renderer is registered for the command.
     */
    getLexerCommandRenderer(commandName: string, arg?: string): ((arg: string) => Lines) | (() => Lines) | undefined;

    /**
     * Returns the name of the runtime class used in the struct definition of the given rule's function.
     *
     * @param r The rule to get the context struct name for.
     *
     * @returns The context class name (default: `RuleContext` for a lexer and `<name><ruleContextNameSuffix>` for a
     *          parser, where `<name>` is written in title case).
     */
    getRuleFunctionContextStructName(r: Rule): string;

    /**
     * Given a random string of unicode chars, return a new string with optionally appropriate quote characters for
     * target language and possibly with some escaped characters.
     *
     * @param s The string to be converted.
     * @param quoted If true, the string will be quoted.
     *
     * @returns The converted string.
     */
    getTargetStringLiteralFromString(s: string, quoted?: boolean): string;

    /**
     * Returns the label for a loop, derived from the token index of the loop's occurrence in the grammar.
     *
     * @param ast The loop node in the grammar AST.
     *
     * @returns The loop label.
     */
    getLoopLabel(ast: GrammarAST): string;

    /**
     * Generate TParser.java and TLexer.java from T.g4 if combined, else just use T.java as output regardless of type.
     *
     * @param parameters The declaration flag, the recognizer name and whether it is a lexer.
     *
     * @returns The file name for the recognizer, such as TParser.java or TLexer.cpp.
     */
    getRecognizerFileName(parameters: IGetRecognizerFileNameParameters): string;

    /**
     * A given grammar T, return the listener name such as TListener.java, if we're using the Java target.
     *
     * @param forDeclarationFile If true, the file name will be for a declaration file (e.g. TParser.h), otherwise
     *        it will be for a code file (e.g. TParser.java).
     * @param grammarName The name of the grammar, which determines the base name of the listener.
     *
     * @returns The file name for the listener, such as TListener.java or TListener.ts.
     */
    getListenerFileName(forDeclarationFile: boolean, grammarName: string): string;

    /**
     * A given grammar T, return the visitor name such as TVisitor.java, if we're using the Java target.
     *
     * @param forDeclarationFile If true, the file name will be for a declaration file (e.g. TParser.h), otherwise
     *        it will be for a code file (e.g. TParser.java).
     * @param grammarName The name of the grammar, which determines the base name of the listener.
     *
     * @returns The file name for the visitor, such as TVisitor.java or TVisitor.ts.
     */
    getVisitorFileName(forDeclarationFile: boolean, grammarName: string): string;

    /**
     * A given grammar T, return a blank listener implementation such as TBaseListener.java, if we're using the
     * Java target.
     *
     * @param forDeclarationFile If true, the file name will be for a declaration file (e.g. TParser.h), otherwise
     *        it will be for a code file (e.g. TParser.java).
     * @param grammarName The name of the grammar, which determines the base name of the listener.
     *
     * @returns The file name for the base listener, such as TBaseListener.java or TBaseListener.ts.
     */
    getBaseListenerFileName(forDeclarationFile: boolean, grammarName: string): string;

    /**
     * A given grammar T, return a blank visitor implementation such as TBaseListener.java, if we're using the
     * Java target.
     *
     * @param forDeclarationFile If true, the file name will be for a declaration file (e.g. TParser.h), otherwise
     *        it will be for a code file (e.g. TParser.java).
     * @param grammarName The name of the grammar, which determines the base name of the listener.
     *
     * @returns The file name for the base visitor, such as TBaseVisitor.java or TBaseVisitor.ts.
     */
    getBaseVisitorFileName(forDeclarationFile: boolean, grammarName: string): string;

    /**
     * Gets the maximum number of 16-bit unsigned integers that can be encoded in a single segment (a declaration in
     * target language) of the serialized ATN. E.g., in C++, a small segment length results in multiple decls like:
     *
     *   static const int32_t serializedATNSegment1[] = {
     *     0x7, 0x12, 0x2, 0x13, 0x7, 0x13, 0x2, 0x14, 0x7, 0x14, 0x2, 0x15, 0x7,
     *        0x15, 0x2, 0x16, 0x7, 0x16, 0x2, 0x17, 0x7, 0x17, 0x2, 0x18, 0x7,
     *        0x18, 0x2, 0x19, 0x7, 0x19, 0x2, 0x1a, 0x7, 0x1a, 0x2, 0x1b, 0x7,
     *        0x1b, 0x2, 0x1c, 0x7, 0x1c, 0x2, 0x1d, 0x7, 0x1d, 0x2, 0x1e, 0x7,
     *        0x1e, 0x2, 0x1f, 0x7, 0x1f, 0x2, 0x20, 0x7, 0x20, 0x2, 0x21, 0x7,
     *        0x21, 0x2, 0x22, 0x7, 0x22, 0x2, 0x23, 0x7, 0x23, 0x2, 0x24, 0x7,
     *        0x24, 0x2, 0x25, 0x7, 0x25, 0x2, 0x26,
     *   };
     *
     * instead of one big one. Targets are free to ignore this like JavaScript does.
     *
     * This is primarily needed by Java target to limit size of any single ATN string to 65k length.
     *
     * {@link SerializedATN.getSegments}
     *
     * @returns the serialized ATN segment limit
     */
    getSerializedATNSegmentLimit(): number;

    /**
     * Get a meaningful name for a token type useful during code generation. Literals without associated names
     * are converted to the string equivalent of their integer values. Used to generate x==ID and x==34 type
     * comparisons etc...  Essentially we are looking for the most obvious way to refer to a token type in the
     * generated code.
     *
     * @param g The grammar object containing the token names.
     * @param ttype The token type to convert to a label.
     *
     * @returns The token type as a label. If the token type is not defined in the grammar, it returns the
     *          string representation of the token type.
     */
    getTokenTypeAsTargetLabel(g: Grammar, ttype: number): string;

    /**
     * Converts from an TypeScript string literal found in a grammar file to an equivalent string literal in the target
     * language.
     *
     * For Java, this is the translation `'a\n"'` -> `"a\n\""`. Expect single quotes around the incoming literal.
     * Just flip the quotes and replace double quotes with `\"`.
     *
     * Note that we have decided to allow people to use '\"' without penalty, so we must build the target string in
     * a loop as {@link String.replaceAll} cannot handle both `\"` and `"` without a lot of messing around.
     *
     * @param parameters The literal, the quote flag and the escape flag.
     *
     * @returns The converted string.
     */
    getTargetStringLiteralFromANTLRStringLiteral(
        parameters: IGetTargetStringLiteralFromANTLRStringLiteralParameters,
    ): string;

    /** Allows to transform a token identifier to a different string (e.g. to avoid keyword collisions). */
    tokenNameTransformer?: (name: string) => string;

    /** Allows to alter a grammar text before it is processed by antlr-ng. */
    inputFilter?: (grammar: string) => string;

    /**
     * Allows to alter the output of antlr-ng after it was processed by the generator
     * (e.g. to remove unwanted parts). This is called once per generated file, right before it is written to
     * the file system.
     */
    outputFilter?: (code: string) => string;
}
