/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

// C# target generator - based on CSharp.stg template

import {
    antlrVersion, Character, type CodePoint, GeneratorBase, type GrammarASTWithOptions,
    type IRenderFileParameters, type IRenderRecRuleAltStartActionParameters,
    type IRenderRecRuleLabeledAltStartActionParameters, type IRenderTestFileParameters, type ITargetGenerator,
    type Lines, type NamedActions, type OptionalBlockAST, OutputModelObjects, type Rule, type TestPredicateEntries,
} from "@antlr-ng/antlr-ng";
import { PredicateGeneratorBase } from "./PredicateGeneratorBase.js";

export class CSharpTargetGenerator extends PredicateGeneratorBase implements ITargetGenerator {
    public static readonly language = "CSharp";
    public static readonly languageSpecifiers = ["csharp", "c#", "cs"];

    public readonly id = "generator.default.csharp";
    public readonly version = "3.0.0";

    public readonly language = CSharpTargetGenerator.language;
    public readonly languageSpecifiers = CSharpTargetGenerator.languageSpecifiers;

    public override readonly codeFileExtension = ".cs";

    public override readonly lexerRuleContext = "RuleContext";

    public override readonly wantsBaseListener = true;
    public override readonly wantsBaseVisitor = true;
    public override readonly supportsOverloadedMethods = true;
    public override readonly isATNSerializedAsInts = true;
    public override readonly inlineTestSetWordSize = 64;

    /**
     * C# reserved words
     */
    public override readonly reservedWords = new Set([
        "abstract", "as", "base", "bool", "break", "byte", "case", "catch", "char", "checked", "class", "const",
        "continue", "decimal", "default", "delegate", "do", "double", "else", "enum", "event", "explicit", "extern",
        "false", "finally", "fixed", "float", "for", "foreach", "goto", "if", "implicit", "in", "int", "interface",
        "internal", "is", "lock", "long", "namespace", "new", "null", "object", "operator", "out", "override",
        "params", "private", "protected", "public", "readonly", "ref", "return", "sbyte", "sealed", "short", "sizeof",
        "stackalloc", "static", "string", "struct", "switch", "this", "throw", "true", "try", "typeof", "uint", "ulong",
        "unchecked", "unsafe", "ushort", "using", "virtual", "values", "void", "volatile", "while",
    ]);

    private escapeMap: Map<CodePoint, string>;

    public constructor(logRendering = false) {
        super(logRendering);

        // C# character escape sequences
        // https://docs.microsoft.com/en-us/dotnet/csharp/programming-guide/strings/#string-escape-sequences
        this.escapeMap = new Map(GeneratorBase.defaultCharValueEscape);
        this.escapeMap.set(0, "0");
        this.escapeMap.set(0x07, "a");
        this.escapeMap.set(0x08, "b");
        this.escapeMap.set(0x0B, "v");
        this.escapeMap.set(0x1B, "e");
        this.escapeMap.set(0x3F, "?");
    }

    public override renderParserFile(
        { file: parserFile, declaration, options }: IRenderFileParameters<OutputModelObjects.ParserFile>,
    ): string {
        this.invariants.recognizerName = parserFile.parser.name;
        this.invariants.grammarName = parserFile.parser.grammarName;
        this.invariants.grammarFileName = parserFile.parser.grammarFileName;
        this.invariants.tokenLabelType = parserFile.TokenLabelType ?? "IToken";
        this.invariants.accessLevel = parserFile.accessLevel ?? "public";

        const className = parserFile.contextSuperClass
            ? this.renderActionChunks([parserFile.contextSuperClass]).join("") : undefined;
        this.invariants.contextSuperClass = className;

        const result: Lines = this.renderFileHeader(parserFile);

        if (options.package) {
            result.push(`namespace ${options.package} {`);
        }

        result.push(
            ...this.renderAction(parserFile.namedActions.get("header")),
            "using System;",
            "using System.IO;",
            "using System.Text;",
            "using System.Diagnostics;",
            "using System.Collections.Generic;",
            "using Antlr4.Runtime;",
            "using Antlr4.Runtime.Atn;",
            "using Antlr4.Runtime.Misc;",
            "using Antlr4.Runtime.Tree;",
            "using DFA = Antlr4.Runtime.Dfa.DFA;",
            ""
        );

        this.append(result, this.renderParser(parserFile, parserFile.namedActions));

        if (options.package) {
            result.push(`} // namespace ${options.package}`);
        }

        return result.join("\n");
    }

    public override renderLexerFile(
        { file: lexerFile, declaration, options }: IRenderFileParameters<OutputModelObjects.LexerFile>,
    ): string {
        this.invariants.recognizerName = lexerFile.lexer.name;
        this.invariants.grammarName = lexerFile.lexer.grammarName;
        this.invariants.grammarFileName = lexerFile.lexer.grammarFileName;
        this.invariants.tokenLabelType = lexerFile.TokenLabelType ?? "IToken";
        this.invariants.accessLevel = lexerFile.accessLevel ?? "public";

        const result: Lines = this.renderFileHeader(lexerFile);

        if (options.package) {
            result.push(`namespace ${options.package} {`);
        }

        result.push(
            ...this.renderAction(lexerFile.namedActions.get("header")),
            "using System;",
            "using System.IO;",
            "using System.Text;",
            "using Antlr4.Runtime;",
            "using Antlr4.Runtime.Atn;",
            "using Antlr4.Runtime.Misc;",
            "using DFA = Antlr4.Runtime.Dfa.DFA;",
            ""
        );

        this.append(result, this.renderLexer(lexerFile.lexer, lexerFile.namedActions, options.package));

        if (options.package) {
            result.push(`} // namespace ${options.package}`);
        }

        return result.join("\n");
    }

    public override renderBaseListenerFile(
        { file: listenerFile, declaration, options }: IRenderFileParameters<OutputModelObjects.ListenerFile>,
    ): string {
        this.invariants.grammarName = listenerFile.grammarName;
        this.invariants.grammarFileName = listenerFile.grammarFileName;
        this.invariants.tokenLabelType = listenerFile.TokenLabelType ?? "IToken";

        const accessLevel = listenerFile.accessLevel ?? "public";
        const interfaceName = `I${listenerFile.grammarName}Listener`;
        const result: Lines = this.renderFileHeader(listenerFile);

        if (options.package) {
            result.push(`namespace ${options.package} {`);
        }

        result.push(
            ...this.renderAction(listenerFile.namedActions.get("header")),
            ``,
            `using Antlr4.Runtime.Misc;`,
            `using IErrorNode = Antlr4.Runtime.Tree.IErrorNode;`,
            `using ITerminalNode = Antlr4.Runtime.Tree.ITerminalNode;`,
            `using IToken = Antlr4.Runtime.IToken;`,
            `using ParserRuleContext = Antlr4.Runtime.ParserRuleContext;`,
            ``,
            `/// <summary>`,
            `/// This class provides an empty implementation of <see cref="${interfaceName}"/>,`,
            `/// which can be extended to create a listener which only needs to handle a subset`,
            `/// of the available methods.`,
            `/// </summary>`,
            `[System.CodeDom.Compiler.GeneratedCode("ANTLR", "${antlrVersion}")]`,
            `[System.Diagnostics.DebuggerNonUserCode]`,
            `[System.CLSCompliant(false)]`,
            `${accessLevel} partial class ${listenerFile.grammarName}BaseListener : ${interfaceName} {`
        );

        const parserName = listenerFile.parserName;
        const block: Lines = [];
        listenerFile.listenerNames.forEach((lname) => {
            block.push(
                `/// <summary>`
            );

            const listenerName = this.toTitleCase(lname);
            const ruleName = listenerFile.listenerLabelRuleNames.get(lname);
            if (ruleName) {
                block.push(
                    `/// Enter a parse tree produced by the <c>${lname}</c>`,
                    `/// labeled alternative in <see cref="${parserName}.${ruleName}"/>.`
                );
            } else {
                block.push(
                    `/// Enter a parse tree produced by <see cref="${parserName}.${lname}"/>.`
                );
            }

            block.push(
                `/// <para>The default implementation does nothing.</para>`,
                `/// </summary>`,
                `/// <param name="context">The parse tree.</param>`,
                `public virtual void Enter${listenerName}([NotNull] ${parserName}.${listenerName}Context ` +
                `context) { }`,
                `/// <summary>`
            );

            if (ruleName) {
                block.push(
                    `/// Exit a parse tree produced by the <c>${lname}</c>`,
                    `/// labeled alternative in <see cref="${parserName}.${ruleName}"/>.`
                );
            } else {
                block.push(
                    `/// Exit a parse tree produced by <see cref="${parserName}.${lname}"/>.`
                );
            }

            block.push(
                `/// <para>The default implementation does nothing.</para>`,
                `/// </summary>`,
                `/// <param name="context">The parse tree.</param>`,
                `public virtual void Exit${listenerName}([NotNull] ${parserName}.${listenerName}Context ` +
                `context) { }`
            );
        });

        this.append(result, this.formatLines(block, 4));
        result.push(
            ``,
            `    /// <inheritdoc/>`,
            `    /// <remarks>The default implementation does nothing.</remarks>`,
            `    public virtual void EnterEveryRule([NotNull] ParserRuleContext context) { }`,
            `    /// <inheritdoc/>`,
            `    /// <remarks>The default implementation does nothing.</remarks>`,
            `    public virtual void ExitEveryRule([NotNull] ParserRuleContext context) { }`,
            `    /// <inheritdoc/>`,
            `    /// <remarks>The default implementation does nothing.</remarks>`,
            `    public virtual void VisitTerminal([NotNull] ITerminalNode node) { }`,
            `    /// <inheritdoc/>`,
            `    /// <remarks>The default implementation does nothing.</remarks>`,
            `    public virtual void VisitErrorNode([NotNull] IErrorNode node) { }`,
            `}`
        );

        if (options.package) {
            result.push(
                `} // namespace ${options.package}`
            );
        }

        return result.join("\n");
    }

    public override renderBaseVisitorFile(
        { file: visitorFile, declaration, options }: IRenderFileParameters<OutputModelObjects.VisitorFile>,
    ): string {
        this.invariants.grammarName = visitorFile.grammarName;
        this.invariants.grammarFileName = visitorFile.grammarFileName;
        this.invariants.tokenLabelType = visitorFile.TokenLabelType ?? "IToken";

        const accessLevel = visitorFile.accessLevel ?? "public";
        const result: Lines = this.renderFileHeader(visitorFile);
        if (options.package) {
            result.push(
                `namespace ${options.package} {`
            );
        }

        result.push(
            ...this.renderAction(visitorFile.namedActions.get("header")),
            `using Antlr4.Runtime.Misc;`,
            `using Antlr4.Runtime.Tree;`,
            `using IToken = Antlr4.Runtime.IToken;`,
            `using ParserRuleContext = Antlr4.Runtime.ParserRuleContext;`,
            ``
        );

        const grammarName = visitorFile.grammarName;
        result.push(
            `/// <summary>`,
            `/// This class provides an empty implementation of <see cref="I${grammarName}Visitor{Result}"/>,`,
            `/// which can be extended to create a visitor which only needs to handle a subset`,
            `/// of the available methods.`,
            `/// </summary>`,
            `/// <typeparam name="Result">The return type of the visit operation.</typeparam>`,
            `[System.CodeDom.Compiler.GeneratedCode("ANTLR", "${antlrVersion}")]`,
            `[System.Diagnostics.DebuggerNonUserCode]`,
            `[System.CLSCompliant(false)]`,
            `${accessLevel} partial class ${grammarName}BaseVisitor<Result> : AbstractParseTreeVisitor<Result>, ` +
            `I${grammarName}Visitor<Result> {`
        );

        const parserName = visitorFile.parserName;
        const block: Lines = [];
        visitorFile.visitorNames.forEach((lname) => {
            block.push(
                `/// <summary>`
            );

            const labelRuleName = visitorFile.visitorLabelRuleNames.get(lname);
            if (labelRuleName) {
                block.push(
                    `/// Visit a parse tree produced by the <c>${lname}</c>`,
                    `/// labeled alternative in <see cref="${parserName}.${labelRuleName}"/>.`
                );
            } else {
                block.push(
                    `/// Visit a parse tree produced by <see cref="${parserName}.${lname}"/>.`
                );
            }

            block.push(
                `/// <para>`,
                `/// The default implementation returns the result of calling <see cref=` +
                `"AbstractParseTreeVisitor{Result}.VisitChildren(IRuleNode)"/>`,
                `/// on <paramref name="context"/>.`,
                `/// </para>`,
                `/// </summary>`,
                `/// <param name="context">The parse tree.</param>`,
                `/// <return>The visitor result.</return>`
            );

            const listenerName = this.toTitleCase(lname);
            block.push(
                `public virtual Result Visit${listenerName}([NotNull] ${parserName}.${listenerName}Context ` +
                `context) { return VisitChildren(context); }`
            );
        });

        this.append(result, this.formatLines(block, 4));
        result.push(`}`);

        if (options.package) {
            result.push(`
                } // namespace ${options.package}`
            );
        }

        return result.join("\n");
    }

    public override renderListenerFile(
        { file: listenerFile, declaration, options }: IRenderFileParameters<OutputModelObjects.ListenerFile>,
    ): string {
        this.invariants.grammarName = listenerFile.grammarName;
        this.invariants.grammarFileName = listenerFile.grammarFileName;
        this.invariants.tokenLabelType = listenerFile.TokenLabelType ?? "IToken";

        const accessLevel = listenerFile.accessLevel ?? "public";
        const result: Lines = this.renderFileHeader(listenerFile);
        if (options.package) {
            result.push(
                `namespace ${options.package} {`
            );
        }

        result.push(...this.renderAction(listenerFile.namedActions.get("header")));

        const parserName = listenerFile.parserName;
        result.push(
            `using Antlr4.Runtime.Misc;`,
            `using IParseTreeListener = Antlr4.Runtime.Tree.IParseTreeListener;`,
            `using IToken = Antlr4.Runtime.IToken;`,
            ``,
            `/// <summary>`,
            `/// This interface defines a complete listener for a parse tree produced by`,
            `/// <see cref="${parserName}"/>.`,
            `/// </summary>`,
            `[System.CodeDom.Compiler.GeneratedCode("ANTLR", "${antlrVersion}")]`,
            `[System.CLSCompliant(false)]`,
            `${accessLevel} interface I${listenerFile.grammarName}Listener : IParseTreeListener {`
        );

        const block: Lines = [];
        listenerFile.listenerNames.forEach((lname) => {
            const listenerName = this.toTitleCase(lname);
            block.push(
                `/// <summary>`
            );

            const ruleName = listenerFile.listenerLabelRuleNames.get(lname);
            if (ruleName) {
                block.push(
                    `/// Enter a parse tree produced by the <c>${lname}</c>`,
                    `/// labeled alternative in <see cref="${parserName}.${ruleName}"/>.`
                );
            } else {
                block.push(
                    `/// Enter a parse tree produced by <see cref="${parserName}.${lname}"/>.`
                );
            }

            block.push(
                `/// </summary>`,
                `/// <param name="context">The parse tree.</param>`,
                `void Enter${listenerName}([NotNull] ${parserName}.${listenerName}Context context);`,
                `/// <summary>`
            );

            if (ruleName) {
                block.push(
                    `/// Exit a parse tree produced by the <c>${lname}</c>`,
                    `/// labeled alternative in <see cref="${parserName}.${ruleName}"/>.`
                );
            } else {
                block.push(
                    `/// Exit a parse tree produced by <see cref="${parserName}.${lname}"/>.`
                );
            }

            block.push(
                `/// </summary>`,
                `/// <param name="context">The parse tree.</param>`,
                `void Exit${listenerName}([NotNull] ${parserName}.${listenerName}Context context);`
            );
        });

        this.append(result, this.formatLines(block, 4));
        if (options.package) {
            result.push(`
                } // namespace ${options.package}`
            );
        }

        return result.join(`\n`);
    }

    public override renderVisitorFile(
        { file: visitorFile, declaration, options }: IRenderFileParameters<OutputModelObjects.VisitorFile>,
    ): string {
        this.invariants.grammarName = visitorFile.grammarName;
        this.invariants.grammarFileName = visitorFile.grammarFileName;
        this.invariants.tokenLabelType = visitorFile.TokenLabelType ?? "IToken";

        const accessLevel = visitorFile.accessLevel ?? "public";
        const result: Lines = this.renderFileHeader(visitorFile);
        if (options.package) {
            result.push(
                `namespace ${options.package} {`
            );
        }

        const parserName = visitorFile.parserName;
        result.push(
            ...this.renderAction(visitorFile.namedActions.get("header")), ``,
            `using Antlr4.Runtime.Misc;`,
            `using Antlr4.Runtime.Tree;`,
            `using IToken = Antlr4.Runtime.IToken;`,
            ``,
            `/// <summary>`,
            `/// This interface defines a complete generic visitor for a parse tree produced`,
            `/// by <see cref="${parserName}"/>.`,
            `/// </summary>`,
            `/// <typeparam name="Result">The return type of the visit operation.</typeparam>`,
            `[System.CodeDom.Compiler.GeneratedCode("ANTLR", "${antlrVersion}")]`,
            `[System.CLSCompliant(false)]`,
            `${accessLevel} interface I${visitorFile.grammarName}Visitor<Result> : IParseTreeVisitor<Result> {`
        );

        const block: Lines = [];
        visitorFile.visitorNames.forEach((lname) => {
            const ruleName = visitorFile.visitorLabelRuleNames.get(lname);
            const visitorName = this.toTitleCase(lname);
            result.push(
                `/// <summary>`
            );

            if (ruleName) {
                result.push(
                    `/// Visit a parse tree produced by the <c>${lname}</c>`,
                    `/// labeled alternative in <see cref="${parserName}.${ruleName}"/>.`
                );
            } else {
                result.push(
                    `/// Visit a parse tree produced by <see cref="${parserName}.${lname}"/>.`
                );
            }

            result.push(
                `/// </summary>`,
                `/// <param name="context">The parse tree.</param>`,
                `/// <return>The visitor result.</return>`,
                `Result Visit${visitorName}([NotNull] ${parserName}.${visitorName}Context context);`
            );
        });

        this.append(result, this.formatLines(block, 4));
        if (options.package) {
            result.push(`} // namespace ${options.package}`);
        }

        return result.join("\n");
    }

    public renderLexerRuleContext(): Lines {
        return [
            "RuleContext"
        ];
    }

    public override getRuleFunctionContextStructName(r: Rule): string {
        if (r.g.isLexer()) {
            return this.renderLexerRuleContext().join("");
        }

        return this.toTitleCase(r.name) + this.ruleContextNameSuffix;
    }

    public override renderRecRuleReplaceContext(ctxName: string): Lines {
        const result: Lines = [];

        result.push(
            `_localctx = new ${ctxName}Context(_localctx);`,
            `Context = _localctx;`,
            `_prevctx = _localctx;`
        );

        return result;
    }

    public override renderPrecedencePredicate(precedence: number): Lines {
        return [
            `Precpred(Context, ${precedence})`
        ];
    }

    public override renderRecRuleSetReturnAction(src: string, name: string): Lines {
        return [
            `$${name} = $${src}.${name};`
        ];
    }

    public override renderRecRuleSetStopToken(): Lines {
        return [
            `Context.Stop = TokenStream.LT(-1);`
        ];
    }

    public override renderRecRuleSetPrevCtx(): Lines {
        return [
            "if ( ParseListeners!=null )",
            "    TriggerExitRuleEvent();",
            "_prevctx = _localctx;",
        ];
    }

    public override renderRecRuleLabeledAltStartAction({
        parserName, ruleName, currentAltLabel, label, isListLabel,
    }: IRenderRecRuleLabeledAltStartActionParameters): Lines {

        const result: Lines = this.startRendering("RecRuleLabeledAltStartAction");

        result.push(
            `_localctx = new ${this.toTitleCase(currentAltLabel)}Context(new ` +
            `${this.toTitleCase(ruleName)}Context(_parentctx, _parentState));`
        );

        if (label !== undefined) {
            if (isListLabel) {
                result.push(
                    `((${this.toTitleCase(currentAltLabel)}Context)_localctx).${label}.Add(_prevctx);`
                );
            } else {
                result.push(
                    `((${this.toTitleCase(currentAltLabel)}Context)_localctx).${label} = _prevctx;`
                );
            }
        }

        result.push(`PushNewRecursionContext(_localctx, _startState, RULE_${ruleName});`);

        return this.endRendering("RecRuleLabeledAltStartAction", result);
    }

    public override renderRecRuleAltStartAction({
        parserName, ruleName, ctxName, label, isListLabel,
    }: IRenderRecRuleAltStartActionParameters): Lines {
        const result: Lines = this.startRendering("RecRuleAltStartAction");

        result.push(
            `_localctx = new ${this.toTitleCase(ctxName)}Context(_parentctx, _parentState);`
        );

        if (label !== undefined) {
            if (isListLabel) {
                result.push(
                    `_localctx.${label}.Add(_prevctx);`
                );
            } else {
                result.push(
                    `_localctx.${label} = _prevctx;`
                );
            }
        }

        result.push(
            `PushNewRecursionContext(_localctx, _startState, RULE_${ruleName});`
        );

        return this.endRendering("RecRuleAltStartAction", result);
    }

    public override renderTestFile({
        grammarName, lexerName, parserName, parserStartRuleName, showDiagnosticErrors, traceATN, profile, showDFA,
        useListener, useVisitor, predictionMode, buildParseTree, predicateContext,
    }: IRenderTestFileParameters): string {
        const result: Lines = [];

        result.push(
            `using System;`,
            `using Antlr4.Runtime;`,
            `using Antlr4.Runtime.Atn;`,
            `using Antlr4.Runtime.Tree;`,
            `using System.Text;`,
            ``,
            `public class Test {`,
        );

        if (predicateContext !== undefined) {
            result.push(
                `    private static string PredicateArgument(object value) {`,
                `        return value is bool flag ? (flag ? "true" : "false") : value.ToString();`,
                `    }`,
                ``,
            );
        }

        result.push(
            `    public static void Main(string[] args) {`,
            `        Console.OutputEncoding = Encoding.UTF8;`,
            `        Console.InputEncoding = Encoding.UTF8;`,
            `        var input = CharStreams.fromPath(args[0]);`,
            `        var lex = new ${lexerName}(input);`,
            `        var tokens = new CommonTokenStream(lex);`,
        );
        this.append(result, this.renderTestPredicateAssignments("lex", predicateContext?.lexer));

        const run: Lines = [];
        if (parserName !== undefined) {
            result.push(
                `        var parser = new ${parserName}(tokens);`,
                `        parser.Interpreter.PredictionMode = PredictionMode.${predictionMode};`,
            );
            this.append(result, this.renderTestPredicateAssignments("parser", predicateContext?.parser));

            if (!buildParseTree) {
                result.push(`        parser.BuildParseTree = false;`);
            }

            if (showDiagnosticErrors) {
                result.push(`        parser.AddErrorListener(new DiagnosticErrorListener());`);
            }

            if (traceATN) {
                result.push(`        ParserATNSimulator.trace_atn_sim = true;`);
            }

            run.push(
                `        var tree = parser.${this.escapeIfNeeded(parserStartRuleName ?? "")}();`,
                `        ParseTreeWalker.Default.Walk(new TreeShapeListener(), tree);`,
            );
        } else {
            run.push(
                `        tokens.Fill();`,
                `        foreach (object t in tokens.GetTokens())`,
                `            Console.Out.WriteLine(t);`,
            );

            if (showDFA) {
                run.push(`        Console.Out.Write(lex.Interpreter.GetDFA(Lexer.DEFAULT_MODE).ToLexerString());`);
            }
        }

        if (predicateContext === undefined) {
            this.append(result, run);
        } else {
            result.push(`        try {`);
            this.append(result, run.map((line) => {
                return `    ${line}`;
            }));
            result.push(
                `        } catch (Exception e) {`,
                `            Console.Error.WriteLine(e.Message);`,
                `        }`,
            );
        }

        result.push(
            `    }`,
            `}`,
            ``,
        );

        if (parserName !== undefined) {
            result.push(
                `class TreeShapeListener : IParseTreeListener {`,
                `    public void VisitTerminal(ITerminalNode node) { }`,
                `    public void VisitErrorNode(IErrorNode node) { }`,
                `    public void ExitEveryRule(ParserRuleContext ctx) { }`,
                ``,
                `    public void EnterEveryRule(ParserRuleContext ctx) {`,
                `        for (int i = 0; i < ctx.ChildCount; i++) {`,
                `            IParseTree parent = ctx.GetChild(i).Parent;`,
                `            if (!(parent is IRuleNode) || ((IRuleNode)parent).RuleContext != ctx) {`,
                `                throw new Exception("Invalid parse tree shape detected.");`,
                `            }`,
                `        }`,
                `    }`,
                `}`,
            );
        }

        return result.join("\n");
    }

    // Private helper methods for rendering different parts

    public override renderImplicitTokenLabel(tokenName: string): string {
        return `_t${tokenName}`;
    }

    public override renderImplicitRuleLabel(ruleName: string): string {
        return `_r${ruleName}`;
    }

    public override renderImplicitSetLabel(id: string): string {
        return `_tset${id}`;
    }

    public override renderListLabelName(label: string): string {
        return `_${label}_list`;
    }

    public override escapeIfNeeded(identifier: string): string {
        return this.reservedWords.has(identifier) ? this.escapeWord(identifier) : identifier;
    }

    public override get charValueEscapeMap(): Map<CodePoint, string> {
        return this.escapeMap;
    }

    public override getLoopLabel(ast: GrammarASTWithOptions): string {
        return `loop${ast.token?.tokenIndex ?? 0}`;
    }

    protected override renderFileHeader(file: OutputModelObjects.OutputFile): Lines {
        const result: Lines = [];

        result.push(`//------------------------------------------------------------------------------`);
        result.push(`// <auto-generated>`);
        result.push(`//     This code was generated by a tool.`);
        result.push(`//     ANTLR Version: ${antlrVersion} (generator ${this.version})`);
        result.push(`//`);
        result.push(`//     Changes to this file may cause incorrect behavior and will be lost if`);
        result.push(`//     the code is regenerated.`);
        result.push(`// </auto-generated>`);
        result.push(`//------------------------------------------------------------------------------`);
        result.push(``);
        result.push(`// Unreachable code detected`);
        result.push(`#pragma warning disable 0162`);
        result.push(`// The variable '...' is assigned but its value is never used`);
        result.push(`#pragma warning disable 0219`);
        result.push(`// Missing XML comment for publicly visible type or member '...'`);
        result.push(`#pragma warning disable 1591`);
        result.push(`// Ambiguous reference in cref attribute`);
        result.push(`#pragma warning disable 419`);
        result.push(``);

        return result;
    }

    protected override escapeWord(word: string): string {
        return "@" + word;
    }

    protected override escapeChar(v: number): string {
        return `\\x${v.toString(16).padStart(4, "0")}`;
    }

    protected override renderTypedContext(ctx: OutputModelObjects.StructDecl): string {
        return ctx.provideCopyFrom ? `((${ctx.name})_localctx)` : `_localctx`;
    }

    protected override renderRuleFunction(namedActions: NamedActions,
        currentRule: OutputModelObjects.RuleFunction): Lines {
        const result = this.startRendering("RuleFunction");

        result.push(...this.renderStructDecl(currentRule.ruleCtx));

        currentRule.altLabelCtxs?.forEach((ctx) => {
            result.push(...this.renderAltLabelStructDecl(currentRule, ctx));
        });

        const block: Lines = [``];

        block.push(
            `[RuleVersion(${namedActions.get("version") ?? "0"})]`
        );

        let modifiers = "public";
        if (currentRule.modifiers.length > 0) {
            modifiers = currentRule.modifiers.join(" ");
        }

        const args = currentRule.args?.map((a) => {
            return `${a.type} ${a.escapedName}`;
        }).join(", ") ?? "";
        block.push(`${modifiers} ${currentRule.ctxType} ${currentRule.escapedName}(${args}) {`);

        let ruleCallArgs = "";
        if (currentRule.args) {
            ruleCallArgs = ", " + currentRule.args.map((a) => {
                return a.escapedName;
            });
        }

        const innerBlock: Lines = [];
        innerBlock.push(
            `${currentRule.ctxType} _localctx = new ${currentRule.ctxType}(Context, State${ruleCallArgs});`,
            `EnterRule(_localctx, ${currentRule.startState}, RULE_${currentRule.name});`,
            ...this.renderAction(currentRule.namedActions?.get("init"))
        );

        for (const [_, decl] of currentRule.locals) {
            innerBlock.push(
                ...this.renderTokenTypeDecl(decl)
            );
        }

        innerBlock.push(
            `try {`
        );

        const codeBlock: Lines = [];
        if (currentRule.hasLookaheadBlock) {
            codeBlock.push(`int _alt;`);
        }

        codeBlock.push(
            ...this.renderSourceOps(currentRule.code),
            ...this.renderSourceOps(currentRule.postamble),
            ...this.renderAction(currentRule.namedActions?.get("after"))
        );

        innerBlock.push(
            ...this.formatLines(codeBlock, 4),
            `}`
        );

        if (currentRule.exceptions && currentRule.exceptions.length > 0) {
            currentRule.exceptions.forEach((e) => {
                innerBlock.push(
                    ...this.renderExceptionClause(e)
                );
            });
        } else {
            innerBlock.push(
                `catch (RecognitionException re) {`,
                `    _localctx.exception = re;`,
                `    ErrorHandler.ReportError(this, re);`,
                `    ErrorHandler.Recover(this, re);`,
                `}`
            );
        }

        innerBlock.push(
            `finally {`
        );

        if (currentRule.finallyAction) {
            innerBlock.push(
                `    ${this.renderAction(currentRule.finallyAction)[0]}`
            );
        }

        innerBlock.push(
            `    ExitRule();`,
            `}`,
            `return _localctx;`
        );

        block.push(
            ...this.formatLines(innerBlock, 4),
            `}`
        );

        result.push(
            ...this.formatLines(block, 4)
        );

        return this.endRendering("RuleFunction", result);
    }

    protected override renderLeftRecursiveRuleFunction(namedActions: NamedActions,
        currentRule: OutputModelObjects.LeftRecursiveRuleFunction): Lines {
        const result = this.startRendering("LeftRecursiveRuleFunction");

        result.push(
            ``,
            ...this.renderStructDecl(currentRule.ruleCtx)
        );

        currentRule.altLabelCtxs?.forEach((ctx) => {
            result.push(
                ...this.renderAltLabelStructDecl(currentRule, ctx)
            );
        });
        result.push(
            ``
        );

        const args = currentRule.args?.map((a) => {
            return `${a.type} ${a.escapedName}`;
        }).join(", ") ?? "";

        const block: Lines = [``];

        block.push(
            `[RuleVersion(${namedActions.get("version") ?? "0"})]`
        );

        let modifiers = "public";
        if (currentRule.modifiers.length > 0) {
            modifiers = currentRule.modifiers.join(" ");
        }

        let ruleCallArgs = "";
        if (currentRule.args) {
            ruleCallArgs = ", " + currentRule.args.map((a) => {
                return a.escapedName;
            });
        }

        const escapedName = currentRule.escapedName;
        block.push(
            `${modifiers} ${currentRule.ctxType} ${escapedName}(${args}) {`,
            `	return ${escapedName}(0${ruleCallArgs});`,
            `}`,
            ``,
            `private ${currentRule.ctxType} ${escapedName}(int _p${ruleCallArgs}) {`
        );

        const innerBlock: Lines = [];
        innerBlock.push(
            `ParserRuleContext _parentctx = Context;`,
            `int _parentState = State;`,
            `${currentRule.ctxType} _localctx = new ${currentRule.ctxType}(Context, ` +
            `_parentState${ruleCallArgs.slice(2)});`,
            `${currentRule.ctxType} _prevctx = _localctx;`,
            `int _startState = ${currentRule.startState};`,
            `EnterRecursionRule(_localctx, ${currentRule.startState}, RULE_${currentRule.name}, _p);`,
            ...this.renderAction(currentRule.namedActions?.get("init"))
        );

        for (const [_, decl] of currentRule.locals) {
            innerBlock.push(
                ...this.renderTokenTypeDecl(decl)
            );
        }

        innerBlock.push(
            `try {`
        );

        const codeBlock: Lines = [];
        if (currentRule.hasLookaheadBlock) {
            codeBlock.push(
                `int _alt;`
            );
        }

        codeBlock.push(
            ...this.renderSourceOps(currentRule.code),
            ...this.renderSourceOps(currentRule.postamble),
            ...this.renderAction(currentRule.namedActions?.get("after"))
        );

        innerBlock.push(
            ...this.formatLines(codeBlock, 4),
            `}`,
            `catch (RecognitionException re) {`,
            `   _localctx.exception = re;`,
            `    ErrorHandler.ReportError(this, re);`,
            `    ErrorHandler.Recover(this, re);`,
            `}`,
            `finally {`
        );

        if (currentRule.finallyAction) {
            innerBlock.push(
                `    ${this.renderAction(currentRule.finallyAction)[0]}`
            );
        }

        innerBlock.push(
            `    UnrollRecursionContexts(_parentctx);`,
            `    }`,
            `    return _localctx;`,
            `}`
        );

        block.push(
            ...this.formatLines(innerBlock, 4)
        );
        result.push(
            ...this.formatLines(block, 4)
        );

        return this.endRendering("LeftRecursiveRuleFunction", result);
    }

    protected override renderAddToLabelList(srcOp: OutputModelObjects.AddToLabelList): Lines {
        const ctx = this.renderContext(srcOp.label);

        return [
            `${ctx}.${srcOp.listName}.Add(${this.renderLabelref(srcOp.label)});`
        ];
    }

    protected override renderVisitorDispatchMethod(struct: OutputModelObjects.StructDecl): Lines {
        const derivedFromName = this.toTitleCase(struct.derivedFromName);

        const result: Lines = [];

        const grammarName = this.invariants.grammarName;
        result.push(
            `[System.Diagnostics.DebuggerNonUserCode]`,
            `public override TResult Accept<TResult>(IParseTreeVisitor<TResult> visitor) {`,
            `    I${grammarName}Visitor<TResult> typedVisitor = visitor as I${grammarName}Visitor<TResult>;`,
            `    if (typedVisitor != null) return typedVisitor.Visit${derivedFromName}(this);`,
            `    else return visitor.VisitChildren(this);`,
            `}`
        );

        return result;
    }

    protected override renderListenerDispatchMethod(struct: OutputModelObjects.StructDecl,
        method: OutputModelObjects.ListenerDispatchMethod): Lines {
        const derivedFromName = this.toTitleCase(struct.derivedFromName);

        const result: Lines = [];

        const grammarName = this.invariants.grammarName;
        const enterExit = method.isEnter ? "Enter" : "Exit";
        result.push(
            `[System.Diagnostics.DebuggerNonUserCode]`,
            `public override void ${enterExit}Rule(IParseTreeListener listener) {`,
            `    I${grammarName}Listener typedListener = listener as I${grammarName}Listener;`,
            `    if (typedListener != null) typedListener.${enterExit}${derivedFromName}(this);`,
            `}`
        );

        return result;
    }

    protected override renderAttributeDecl(d: OutputModelObjects.AttributeDecl): Lines {
        return [
            `${d.type} ${d.escapedName}` + (d.initValue ? ` = ${d.initValue};` : ``)
        ];
    }

    protected override renderCaptureNextToken(d: OutputModelObjects.CaptureNextToken): Lines {
        return [
            `${d.varName} = TokenStream.LT(1);`
        ];
    }

    protected override renderCaptureNextTokenType(srcOp: OutputModelObjects.CaptureNextTokenType): Lines {
        return [
            `${srcOp.varName} = TokenStream.LA(1);`
        ];
    }

    protected override renderCodeBlockForAlt(currentAltCodeBlock: OutputModelObjects.CodeBlockForAlt): Lines {
        const result: Lines = this.startRendering("CodeBlockForAlt");

        result.push(
            "{",
            ...this.renderDecls(currentAltCodeBlock.locals),
            ...this.renderSourceOps(currentAltCodeBlock.preamble),
            ...this.renderSourceOps(currentAltCodeBlock.ops),
            "}"
        );

        return this.endRendering("CodeBlockForAlt", result);
    }

    protected override renderCodeBlockForOuterMostAlt(
        currentOuterMostAltCodeBlock: OutputModelObjects.CodeBlockForOuterMostAlt): Lines {
        const result: Lines = this.startRendering("CodeBlockForOuterMostAlt");

        if (currentOuterMostAltCodeBlock.altLabel) {
            result.push(
                `_localctx = new ${this.toTitleCase(currentOuterMostAltCodeBlock.altLabel)}Context(_localctx);`
            );
        }

        result.push(
            `EnterOuterAlt(_localctx, ${currentOuterMostAltCodeBlock.alt.altNum});`,
            ...this.renderCodeBlockForAlt(currentOuterMostAltCodeBlock)
        );

        return this.endRendering("CodeBlockForOuterMostAlt", result);
    }

    protected override renderContextRuleGetterDecl(r: OutputModelObjects.ContextRuleGetterDecl): Lines {
        const result = this.startRendering("ContextRuleGetterDecl");

        result.push(
            `[System.Diagnostics.DebuggerNonUserCode] public ${r.ctxName} ${r.escapedName}() {`,
            `	return GetRuleContext<${r.ctxName}>(0);`,
            `}`
        );

        return this.endRendering("ContextRuleGetterDecl", result);
    }

    protected override renderContextRuleListGetterDecl(r: OutputModelObjects.ContextRuleListGetterDecl): Lines {
        const result = this.startRendering("ContextRuleListGetterDecl");

        result.push(
            `[System.Diagnostics.DebuggerNonUserCode] public ${r.ctxName}[] ${r.escapedName}() {`,
            `	return GetRuleContexts<${r.ctxName}>();`,
            `}`
        );

        return this.endRendering("ContextRuleListGetterDecl", result);
    }

    protected override renderContextTokenGetterDecl(t: OutputModelObjects.ContextTokenGetterDecl): Lines {
        const result = this.startRendering("ContextTokenGetterDecl");

        const tokenType = this.renderTokenTypeName(t.name);
        result.push(`
            [System.Diagnostics.DebuggerNonUserCode] public ITerminalNode ` +
            `${tokenType}() { return GetToken(${this.invariants.recognizerName}.${tokenType}, 0); }`
        );

        return this.endRendering("ContextTokenGetterDecl", result);
    }

    protected override renderContextTokenListGetterDecl(t: OutputModelObjects.ContextTokenListGetterDecl): Lines {
        const result = this.startRendering("ContextTokenListGetterDecl");

        const tokenType = this.renderTokenTypeName(t.name);
        result.push(
            `[System.Diagnostics.DebuggerNonUserCode] public ITerminalNode[] ` +
            `${tokenType}() { return GetTokens(${this.invariants.recognizerName}.${tokenType}); }`
        );

        return this.endRendering("ContextTokenListGetterDecl", result);
    }

    protected override renderContextTokenListIndexedGetterDecl(
        t: OutputModelObjects.ContextTokenListIndexedGetterDecl): Lines {
        const result = this.startRendering("ContextTokenListIndexedGetterDecl");

        const tokenType = this.renderTokenTypeName(t.name);
        result.push(
            `[System.Diagnostics.DebuggerNonUserCode] public ITerminalNode ${tokenType}(int i) {`,
            `	return GetToken(${this.invariants.recognizerName}.${tokenType}, i);`,
            `}`
        );

        return this.endRendering("ContextTokenListIndexedGetterDecl", result);
    }

    protected override renderContextRuleListIndexedGetterDecl(
        r: OutputModelObjects.ContextRuleListIndexedGetterDecl): Lines {
        const result = this.startRendering("ContextRuleListIndexedGetterDecl");

        result.push(
            `[System.Diagnostics.DebuggerNonUserCode] public ${r.ctxName} ${r.escapedName}(int i) {`,
            `	return GetRuleContext<${r.ctxName}>(i);`,
            `}`
        );

        return this.endRendering("ContextRuleListIndexedGetterDecl", result);
    }

    protected override renderExceptionClause(srcOp: OutputModelObjects.ExceptionClause): Lines {
        const result = this.startRendering("ExceptionClause");

        result.push(
            `catch (${this.renderActionChunks(srcOp.catchArg.chunks)}) {`,
            ...this.formatLines(this.renderAction(srcOp.catchAction), 4),
            "}"
        );

        return this.endRendering("ExceptionClause", result);
    }

    protected override renderLL1AltBlock(choice: OutputModelObjects.LL1AltBlock): Lines {
        const result = this.startRendering("LL1AltBlock");

        result.push(
            `State = ${choice.stateNumber};`,
            `ErrorHandler.Sync(this);`
        );

        if (choice.label) {
            result.push(
                `${this.renderLabelref(choice.label)} = TokenStream.LT(1);`
            );
        }

        result.push(
            ...this.renderSourceOps(choice.preamble),
            `switch (TokenStream.LA(1)) {`
        );

        const block: Lines = [];
        for (let i = 0; i < choice.alts.length; ++i) {
            const tokens = choice.altLook[i];
            block.push(...this.renderCases(tokens));

            const alt = choice.alts[i] as OutputModelObjects.CodeBlockForAlt | undefined;
            if (alt) {
                if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                    block.push(
                        ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                    );
                } else {
                    block.push(
                        ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                    );
                }
            }

            block.push(`    break;`);
        }

        result.push(...block);
        result.push(`    default:`);

        const noViableAltObject = choice.getThrowNoViableAlt(choice.factory!, choice.ast!,
            this.invariants.grammarFileName);
        result.push(
            ...this.formatLines(this.renderThrowNoViableAlt(noViableAltObject), 4),
            `}`
        );

        return this.endRendering("LL1AltBlock", result);
    }

    protected override renderLL1OptionalBlock(choice: OutputModelObjects.LL1OptionalBlock): Lines {
        const result: Lines = [];
        result.push(`State = ${choice.stateNumber};`);

        result.push(
            `ErrorHandler.Sync(this);`,
            `switch (TokenStream.LA(1)) {`
        );

        const block: Lines = [];
        for (let i = 0; i < choice.altLook.length; ++i) {
            const tokens = choice.altLook[i];
            block.push(...this.renderCases(tokens));

            const alt = choice.alts[i] as OutputModelObjects.CodeBlockForAlt | undefined;
            if (alt) {
                if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                    block.push(
                        ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                    );
                } else {
                    block.push(
                        ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                    );
                }
            }

            block.push(
                `    break;`
            );
        }

        result.push(
            ...block,
            `default:`,
            `    break;`,
            `}`
        );

        return result;
    }

    protected override renderLL1OptionalBlockSingleAlt(
        choice: OutputModelObjects.LL1OptionalBlockSingleAlt): Lines {
        const result: Lines = this.startRendering("LL1OptionalBlockSingleAlt");

        result.push(
            `State = ${choice.stateNumber};`,
            `ErrorHandler.Sync(this);`,
            ...this.renderSourceOps(choice.preamble),
            `if (${this.renderSourceOps([choice.expr]).join("")}) {`
        );

        choice.alts.forEach((alt, index) => {
            if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                result.push(
                    ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                );
            } else {
                result.push(
                    ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                );
            }
        });
        result.push(
            `}`,
            ``
        );

        return this.endRendering("LL1OptionalBlockSingleAlt", result);

    }

    protected override renderLL1StarBlockSingleAlt(choice: OutputModelObjects.LL1StarBlockSingleAlt): Lines {
        const result: Lines = this.startRendering("LL1StarBlockSingleAlt");

        result.push(
            `State = ${choice.stateNumber};`,
            `ErrorHandler.Sync(this);`,
            ...this.renderSourceOps(choice.preamble)
        );

        const srcOps = choice.loopExpr ? [choice.loopExpr] : undefined;
        const rendered = this.renderSourceOps(srcOps);
        if (rendered.length === 1) {
            result.push(
                `while (${rendered.shift()}) {`
            );
        } else {
            result.push(
                `while (${rendered.shift()}`,
                ...rendered,
                `) {`
            );
        }

        choice.alts.forEach((alt) => {
            if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                result.push(
                    ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                );
            } else {
                result.push(
                    ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                );
            }
        });

        result.push(
            `    State = ${choice.loopBackStateNumber};`,
            `    ErrorHandler.Sync(this);`,
            ...this.formatLines(this.renderSourceOps(choice.iteration), 4),
            `}`
        );

        return this.endRendering("LL1StarBlockSingleAlt", result);
    }

    protected override renderLL1PlusBlockSingleAlt(choice: OutputModelObjects.LL1PlusBlockSingleAlt): Lines {
        const result: Lines = this.startRendering("LL1PlusBlockSingleAlt");

        result.push(
            `State = ${choice.blockStartStateNumber};`, // Alt left block decision.
            `ErrorHandler.Sync(this);`,
            ...this.renderSourceOps(choice.preamble),
            `do {`
        );

        choice.alts.forEach((alt) => {
            if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                result.push(
                    ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                );
            } else {
                result.push(
                    ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                );
            }
        });

        result.push(
            `    State = ${choice.stateNumber};`, // Loop back/exit decision.
            `    ErrorHandler.Sync(this);`,
            ...this.formatLines(this.renderSourceOps(choice.iteration), 4)
        );

        const srcOps = choice.loopExpr ? [choice.loopExpr] : undefined;
        result.push(
            `} while ( ${this.renderSourceOps(srcOps).join("")} );`
        );

        return this.endRendering("LL1PlusBlockSingleAlt", result);
    }

    protected override renderMatchToken(m: OutputModelObjects.MatchToken): Lines {
        const result: Lines = this.startRendering("MatchToken");

        result.push(
            `State = ${m.stateNumber};`
        );

        let line = "";
        if (m.labels.length > 0) {
            for (const l of m.labels) {
                line += `${this.renderLabelref(l)} = `;
            }
        }
        result.push(
            `${line}Match(${this.renderTokenTypeName(m.name!)});`
        );

        return this.endRendering("MatchToken", result);
    }

    protected override renderMatchSet(m: OutputModelObjects.MatchSet): Lines {
        return this.renderCommonSetStuff(m, false);
    }

    protected override renderMatchNotSet(m: OutputModelObjects.MatchNotSet): Lines {
        return this.renderCommonSetStuff(m, true);
    }

    protected override renderRuleContextDecl(srcOp: OutputModelObjects.RuleContextDecl): Lines {
        return [`${srcOp.ctxName} ${srcOp.escapedName};`];
    }

    protected override renderRuleContextListDecl(ruleDecl: OutputModelObjects.RuleContextListDecl): Lines {
        return [`IList<${ruleDecl.ctxName}> ${ruleDecl.escapedName} = new List<${ruleDecl.ctxName}>();`];
    }

    protected override renderStructDecl(struct: OutputModelObjects.StructDecl): Lines {
        const result = this.startRendering("StructDecl");

        const escapedName = struct.escapedName;
        const superClass = this.invariants.contextSuperClass ?? "ParserRuleContext";
        const accessLevel = this.invariants.accessLevel ?? "public";

        let interfaces = "";
        if (struct.interfaces.length > 0) {
            interfaces = struct.interfaces.map((i) => {
                return this.renderAction(i as OutputModelObjects.Action).join("");
            }).join(", ");
        }

        result.push(
            ``,
            `${accessLevel} partial class ${escapedName} : ${superClass}${interfaces} {`
        );

        const decls = this.renderDecls(struct.attrs);

        // Have to separate the first and last entries if logging is enabled, to avoid prefixing them with "public".
        let startLogEntry: string | undefined = undefined;
        let endLogEntry: string | undefined = undefined;

        if (this.logRendering && decls.length > 0) {
            startLogEntry = decls.shift();
            endLogEntry = decls.pop();
        }

        if (startLogEntry) {
            result.push(
                `    ${startLogEntry}`
            );
        }

        result.push(
            ...decls.map((d) => {
                return `    public ${d}`;
            })
        );

        if (endLogEntry) {
            result.push(
                `    ${endLogEntry}`
            );
        }

        const block: Lines = [];
        block.push(
            ...this.renderDecls(struct.getters)
        );

        let attrs = "";
        if (struct.ctorAttrs.length > 0) {
            block.push(
                `public ${escapedName}(ParserRuleContext parent, int invokingState) : base(parent, invokingState) { }`
            );

            attrs = ", " + struct.ctorAttrs.map((a) => {
                return this.renderAttributeDecl(a);
            }).join(", ");
        }

        block.push(
            `public ${escapedName}(ParserRuleContext parent, int invokingState${attrs})`,
            `    : base(parent, invokingState)`,
            `{`
        );

        struct.ctorAttrs.forEach((a) => {
            block.push(
                `    this.${a.escapedName} = ${a.escapedName};`
            );
        });

        block.push(
            `}`,
            `public override int RuleIndex { get { return RULE_${struct.derivedFromName}; } }`
        );

        // Don't need copy unless we have subclasses.
        if (struct.provideCopyFrom) {
            block.push(
                `public ${escapedName}() { }`,
                `public virtual void CopyFrom(${escapedName} context) {`,
                `    base.CopyFrom(context);`
            );
            struct.ctorAttrs.forEach((a) => {
                block.push(
                    `    this.${a.escapedName} = ${a.escapedName};`
                );
            });

            block.push(
                `}`
            );
        }

        result.push(
            ...this.formatLines(block, 4),
            ...this.renderDispatchMethods(struct)
        );

        struct.extensionMembers.forEach((e) => {
            result.push(
                this.renderAction(e as OutputModelObjects.Action).join("")
            );
        });

        result.push(
            `}`
        );

        return this.endRendering("StructDecl", this.formatLines(result, 4));
    }

    protected override renderAltLabelStructDecl(currentRule: OutputModelObjects.RuleFunction,
        struct: OutputModelObjects.AltLabelStructDecl): Lines {
        const result = this.startRendering("AltLabelStructDecl");

        const escapedName = struct.escapedName;
        const accessLevel = this.invariants.accessLevel ?? "public";
        result.push(
            `${accessLevel} partial class ${escapedName} : ${this.toTitleCase(currentRule.name)}Context {`
        );

        const decls = this.renderDecls(struct.attrs);

        // Have to separate the first and last entries if logging is enabled, to avoid prefixing them with "public".
        let startLogEntry: string | undefined = undefined;
        let endLogEntry: string | undefined = undefined;

        if (this.logRendering && decls.length > 0) {
            startLogEntry = decls.shift();
            endLogEntry = decls.pop();
        }

        if (startLogEntry) {
            result.push(
                `    ${startLogEntry}`
            );
        }

        result.push(
            ...decls.map((d) => {
                return `    public ${d}`;
            })
        );

        if (endLogEntry) {
            result.push(
                `    ${endLogEntry}`
            );
        }

        result.push(
            ...this.formatLines(this.renderDecls(struct.getters), 4),
            `	public ${escapedName}(${this.toTitleCase(currentRule.name)}Context context) { CopyFrom(context); }`,
            ...this.formatLines(this.renderDispatchMethods(struct), 4),
            `}`,
            ``
        );

        return this.endRendering("AltLabelStructDecl", result);
    }

    protected override renderTestSetInline(s: OutputModelObjects.TestSetInline): Lines {
        const result = this.startRendering("TestSetInline");

        const localLines: Lines = [];
        s.bitsets.forEach((bits) => {
            const rest = bits.tokens.length > 2 ? bits.tokens.slice(2) : [];
            if (rest.length > 0) {
                const comparison = this.renderBitsetBitfieldComparison(s, bits);
                localLines.push(
                    ...comparison
                );
            } else {
                localLines.push(
                    this.renderBitsetInlineComparison(s, bits)
                );
            }
        });

        // Special case: render all lines on a single line.
        result.push(
            localLines.join(" || ")
        );

        return this.endRendering("TestSetInline", result);
    }

    protected override renderTokenDecl(t: OutputModelObjects.TokenDecl): Lines {
        return [
            `${this.invariants.tokenLabelType} ${this.renderTokenTypeName(t.escapedName)};`
        ];
    }

    protected override renderTokenTypeDecl(srcOp: OutputModelObjects.TokenTypeDecl): Lines {
        return [
            `int ${this.renderTokenTypeName(srcOp.escapedName)};`
        ];
    }

    protected override renderTokenListDecl(t: OutputModelObjects.TokenListDecl): Lines {
        return [
            `IList<IToken> ${this.renderTokenTypeName(t.escapedName)} = new List<IToken>();`
        ];
    }

    protected override renderThrowNoViableAlt(srcOp: OutputModelObjects.ThrowNoViableAlt): Lines {
        return [
            "throw new NoViableAltException(this);"
        ];
    }

    protected override renderWildcard(w: OutputModelObjects.Wildcard): Lines {
        const result: Lines = this.startRendering("Wildcard");

        result.push(
            `State = ${w.stateNumber};`
        );

        let labels = "";
        if (w.labels.length > 0) {
            for (const l of w.labels) {
                labels += `${this.renderLabelref(l)} = `;
            }
        }

        result.push(
            `${labels}MatchWildcard();`
        );

        return result;;
    }

    protected override renderStarBlock(choice: OutputModelObjects.StarBlock): Lines {
        const result: Lines = this.startRendering("StarBlock");

        const blockAST = choice.ast as OptionalBlockAST;
        const prediction = `Interpreter.AdaptivePredict(TokenStream,${choice.decision},Context)`;
        result.push(
            `State = ${choice.stateNumber};`,
            `ErrorHandler.Sync(this);`,
            ...this.renderLoopPrediction(choice, prediction),
            `while ( _alt!=${choice.exitAlt} && _alt!=global::Antlr4.Runtime.Atn.ATN.INVALID_ALT_NUMBER ) {`
        );

        const block: Lines = [];
        block.push(
            `if ( _alt==1${!blockAST.greedy ? "+1" : ""} ) {`,
            ...this.formatLines(this.renderSourceOps(choice.iteration), 4)
        );

        choice.alts.forEach((alt) => {
            if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                block.push(
                    ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                );
            } else {
                block.push(
                    ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                );
            }
        });

        block.push(
            `}`,
            `State = ${choice.loopBackStateNumber};`,
            `ErrorHandler.Sync(this);`,
            ...this.renderLoopPrediction(choice, prediction),
        );

        result.push(
            ...this.formatLines(block, 4),
            `}`
        );

        return this.endRendering("StarBlock", result);
    }

    protected override renderPlusBlock(choice: OutputModelObjects.PlusBlock): Lines {
        const result: Lines = this.startRendering("PlusBlock");

        const blockAST = choice.ast as OptionalBlockAST;
        result.push(
            `State = ${choice.blockStartStateNumber};`, //  Alt block decision.
            `ErrorHandler.Sync(this);`,
            `_alt = 1${!blockAST.greedy ? "+1" : ""};`,
            `do {`
        );

        const switchBlock: Lines = [];
        switchBlock.push(
            `switch (_alt) {`
        );
        const caseBlock: Lines = [];

        for (let i = 0; i < choice.alts.length; ++i) {
            const alt = choice.alts[i];

            // Alt numbers are 1-based, so we add 1 to the index.
            caseBlock.push(
                `case ${i + 1}${!blockAST.greedy ? "+1" : ""}:`
            );

            if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                caseBlock.push(
                    ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                );
            } else {
                caseBlock.push(
                    ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                );
            }
            caseBlock.push(
                `    break;`
            );
        }

        caseBlock.push(
            ``,
            `default:`
        );

        const noViableAltObject = choice.getThrowNoViableAlt(choice.factory!, choice.ast!,
            this.invariants.grammarFileName);
        caseBlock.push(
            ...this.formatLines(this.renderThrowNoViableAlt(noViableAltObject), 4)
        );

        switchBlock.push(
            ...caseBlock,
            `}`,
            `State = ${choice.loopBackStateNumber};`, // Loopback/exit decision.
            `ErrorHandler.Sync(this);`,
            ...this.renderLoopPrediction(choice, `Interpreter.AdaptivePredict(TokenStream,${choice.decision},Context)`),
        );

        result.push(
            ...this.formatLines(switchBlock, 4),
            `} while ( _alt!=${choice.exitAlt} && _alt!=global::Antlr4.Runtime.Atn.ATN.INVALID_ALT_NUMBER );`
        );

        return this.endRendering("PlusBlock", result);
    }

    protected override renderOptionalBlock(choice: OutputModelObjects.OptionalBlock): Lines {
        const result: Lines = this.startRendering("OptionalBlock");

        const guard = choice.predictionGuard;
        result.push(
            `State = ${choice.stateNumber};`,
            `ErrorHandler.Sync(this);`,
        );

        if (guard) {
            result.push(...this.renderPredictionGuardCapture(guard));
            result.push(`if (${this.renderPredictionGuardTest(guard)}) {`);
        }

        result.push(`${guard ? "    " : ""}switch ( Interpreter.AdaptivePredict(TokenStream,` +
            `${choice.decision},Context) ) {`);

        const block: Lines = [];
        const blockAST = choice.ast as OptionalBlockAST;
        choice.alts.forEach((alt, index) => {
            // Alt numbers are 1-based, so we add 1 to the index.
            block.push(
                `case ${index + 1}${!blockAST.greedy ? "+1" : ""}:`
            );

            if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                block.push(
                    ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                );
            } else {
                block.push(
                    ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                );
            }
            block.push(
                `    break;`
            );
        });

        result.push(
            ...(guard ? this.formatLines(block, 4) : block),
            `${guard ? "    " : ""}}`
        );

        if (guard) {
            result.push(`}`);
        }

        return this.endRendering("OptionalBlock", result);
    }

    protected override renderAltBlock(choice: OutputModelObjects.AltBlock): Lines {
        const result: Lines = this.startRendering("AltBlock");

        result.push(
            `State = ${choice.stateNumber};`,
            `ErrorHandler.Sync(this);`
        );

        if (choice.label) {
            result.push(
                `${this.renderLabelref(choice.label)} = TokenStream.LT(1);`
            );
        }

        result.push(
            ...this.renderSourceOps(choice.preamble),
            `switch ( Interpreter.AdaptivePredict(TokenStream,${choice.decision},Context) ) {`
        );

        const block: Lines = [];
        choice.alts.forEach((alt, index) => {
            // Alt numbers are 1-based, so we add 1 to the index.
            block.push(
                `case ${index + 1}:`
            );

            if (alt instanceof OutputModelObjects.CodeBlockForOuterMostAlt) {
                block.push(
                    ...this.formatLines(this.renderCodeBlockForOuterMostAlt(alt), 4)
                );
            } else {
                block.push(
                    ...this.formatLines(this.renderCodeBlockForAlt(alt), 4)
                );
            }
            block.push(
                `    break;`
            );
        });

        result.push(
            ...block,
            `}`
        );

        return this.endRendering("AltBlock", result);
    }

    protected override renderPredictionGuardCapture(guard: OutputModelObjects.PredictionGuard): Lines {
        return [`${guard.test.varName} = TokenStream.LA(1);`];
    }

    protected override renderPredictionGuardTest(guard: OutputModelObjects.PredictionGuard): string {
        const test = this.renderTestSetInline(guard.test).join("");

        return `NumberOfSyntaxErrors > 0 || ${test}`;
    }

    protected override renderInvokeRule(r: OutputModelObjects.InvokeRule): Lines {
        const result: Lines = this.startRendering("InvokeRule");

        result.push(
            `State = ${r.stateNumber};`
        );

        let labels = "";
        if (r.labels.length > 0) {
            for (const l of r.labels) {
                labels += `${this.renderLabelref(l)} = `;
            }
        }

        let args = "";
        const ast = r.ast as GrammarASTWithOptions | undefined;
        const precedence = ast?.getOptionString("p");
        if (precedence) {
            args += precedence;

            if (r.argExprsChunks) {
                args += ", " + this.renderActionChunks(r.argExprsChunks);
            }
        }

        result.push(
            `${labels}${r.escapedName}(${args});`
        );

        return this.endRendering("InvokeRule", result);
    }

    protected override renderSemPred(p: OutputModelObjects.SemPred): Lines {
        const result: Lines = this.startRendering("SemPred");

        result.push(
            `State = ${p.stateNumber};`
        );

        if (p.expression) {
            const validation = this.renderPredicateVariableAssignments(p.expression);
            result.push(...validation);
        }

        const expression = p.expression ? this.renderPredicateExpression(p.expression) : undefined;
        const chunks = expression ?? this.renderActionChunks(p.chunks);
        const predicateMessage = expression
            ? this.renderPredicateFailureMessage(p, expression)
            : p.predicate;
        const failChunks = this.renderActionChunks(p.failChunks);
        result.push(
            `if (!(${chunks})) throw new FailedPredicateException(this, ` +
            `${predicateMessage}${failChunks.length > 0 ? failChunks + ", " : (p.msg ? p.msg + ", " : "")});`
        );

        return this.endRendering("SemPred", result);
    }

    protected override renderPredicateVariableValidation(variable: OutputModelObjects.PredicateVariableRef): string {
        const field = this.getPredicateFieldName(variable.name);
        const local = this.getPredicateLocalName(variable.name);

        return `var ${local} = PredicateValue(this.PredicateContext.${field}, ` +
            `${this.getTargetStringLiteralFromString(variable.name)});`;
    }

    protected override renderPredicateFunctionValidation(call: OutputModelObjects.PredicateFunctionCall): string {
        const field = this.getPredicateFieldName(call.name);
        const local = this.getPredicateLocalName(call.name);

        return `var ${local} = PredicateFunction(this.PredicateContext.${field}, ` +
            `${this.getTargetStringLiteralFromString(call.name)});`;
    }

    protected override renderPredicateFunctionType(functionInfo: OutputModelObjects.PredicateFunction): string {
        const typeArguments = [...functionInfo.parameters, functionInfo.returnType].map((type) => {
            return this.getPredicateTypeName(type);
        });

        return `Func<${typeArguments.join(", ")}>?`;
    }

    protected override renderPredicateFunctionCall(call: OutputModelObjects.PredicateFunctionCall,
        argumentsList: string[]): string {
        const local = this.getPredicateLocalName(call.name);

        return `${local}(${argumentsList.join(", ")})`;
    }

    protected override renderPredicateDivision(left: string, right: string): string {
        return `PredicateDivide(${left}, ${right})`;
    }

    protected override renderAction(srcOp: OutputModelObjects.Action | undefined): Lines {
        if (!srcOp) {
            return [];
        }

        const result: Lines = [];
        result.push(...this.renderActionChunks(srcOp.chunks));

        return result;
    }

    protected renderRuleActionFunction(r: OutputModelObjects.RuleActionFunction): Lines {
        const result = this.startRendering("RuleActionFunction");

        result.push(
            `private void ${r.name}_action(${r.ctxType} _localctx, int actionIndex) {`,
            `    switch (actionIndex) {`
        );

        for (const [index, action] of r.actions) {
            result.push(
                `    case ${index}: ${this.renderAction(action).join(" ")} break;`
            );
        }

        result.push(
            `    }`,
            `}`
        );

        return this.endRendering("RuleActionFunction", result);
    }

    protected override renderRuleSempredFunction(r: OutputModelObjects.RuleSempredFunction): Lines {
        const result = this.startRendering("RuleSempredFunction");

        result.push(
            `private bool ${r.name}_sempred(${r.ctxType} _localctx, int predIndex) {`,
            `    switch (predIndex) {`
        );

        for (const [index, action] of r.actions) {
            const actionText = action.expression
                ? this.renderPredicateExpression(action.expression)
                : this.renderAction(action).join("").trimStart();
            const validation = action.expression ? this.renderPredicateVariableAssignments(action.expression) : [];
            if (validation.length > 0) {
                result.push(
                    `    case ${index}:`,
                    ...this.formatLines(validation, 8),
                    `        return ${actionText};`
                );
            } else {
                result.push(
                    `    case ${index}: return ${actionText};`
                );
            }
        }

        result.push(
            `    }`,
            `    return true;`,
            `}`
        );

        return this.endRendering("RuleSempredFunction", result);
    }

    protected override renderSerializedATN(model: OutputModelObjects.SerializedATN): Lines {
        const result = this.startRendering("SerializedATN");

        result.push(
            ``,
            `private static int[] _serializedATN = {`,
        );
        this.append(result, this.renderList(model.serialized, { wrap: 69, indent: 4, separator: "," }));
        result.push(
            `};`,
            ``,
            `public static readonly ATN _ATN =`,
            `	new ATNDeserializer().Deserialize(_serializedATN);`,
            ``,
            ``
        );

        return this.endRendering("SerializedATN", result);
    }

    /**
     * This method is part of the automated rendering of action chunks.
     *
     * @param t The ActionText chunk to render.
     *
     * @returns Lines representing the action text.
     */
    protected override renderActionText(t: OutputModelObjects.ActionText): Lines {
        return t.text ?? [];
    }

    /**
     * Watch out, we have two methods with the same name but different casing!
     * `renderLabelRef` renders LabelRef action chunks.
     *
     * @param t The LabelRef to render.
     *
     * @returns Lines representing the labelref.
     */
    protected override renderLabelRef(t: OutputModelObjects.LabelRef): Lines {
        const result = [this.renderContext(t) + `.${t.escapedName}`];

        return result;
    }

    /**
     * Watch out, we have two methods with the same name but different casing!
     * `renderLabelref` renders labels (actually Decls) which are not action chunks.
     *
     * @param t The Decl to render as labelref.
     *
     * @returns Lines representing the labelref.
     */
    protected renderLabelref(t: OutputModelObjects.Decl): Lines {
        let line = "";
        if (!t.isLocal) {
            line = `${this.renderTypedContext(t.ctx)}.`;
        }

        return [line + t.escapedName];
    }

    protected renderCases(tokens: OutputModelObjects.ITokenInfo[]): Lines {
        const result: Lines = this.startRendering("Cases");

        for (const t of tokens) {
            result.push(
                `case ${this.renderTokenTypeName(t.name)}:`
            );
        }

        return this.endRendering("Cases", result);
    }

    // Lexer command methods
    protected override renderLexerSkipCommand(): Lines {
        return [
            "Skip();"
        ];
    }

    protected override renderLexerMoreCommand(): Lines {
        return [
            "More();"
        ];
    }

    protected override renderLexerPopModeCommand(): Lines {
        return [
            "PopMode();"
        ];
    }

    protected override renderLexerTypeCommand(arg: string): Lines {
        return [
            `_type = ${this.renderTokenTypeName(arg)};`
        ];
    }

    protected override renderLexerChannelCommand(arg: string): Lines {
        return [
            `_channel = ${arg === "HIDDEN"
                ? "Hidden"
                : arg === "DEFAULT_TOKEN_CHANNEL"
                    ? "DefaultTokenChannel" : arg};`
        ];
    }

    protected override renderLexerModeCommand(arg: string): Lines {
        return [
            `_mode = ${arg === "DEFAULT_MODE" ? "DefaultMode" : arg};`
        ];
    }

    protected override renderLexerPushModeCommand(arg: string): Lines {
        return [
            `PushMode(${arg === "DEFAULT_MODE" ? "DefaultMode" : arg});`
        ];
    }

    protected override renderArgRef(t: OutputModelObjects.ArgRef): Lines {
        return [
            `_localctx.${t.escapedName}`
        ];
    }

    protected override renderListLabelRef(t: OutputModelObjects.ListLabelRef): Lines {
        const ctx = this.renderContext(t);
        const name = this.renderListLabelName(t.escapedName);

        return [
            `${ctx}?.${name}`
        ];
    }

    protected override renderLocalRef(a: OutputModelObjects.LocalRef): Lines {
        return [
            `_localctx.${a.escapedName}`
        ];
    }

    protected override renderNonLocalAttrRef(s: OutputModelObjects.NonLocalAttrRef): Lines {
        return [
            `((${this.toTitleCase(s.ruleName)}Context)getInvokingContext(${s.ruleIndex})).${s.escapedName}`
        ];
    }

    protected override renderQRetValueRef(a: OutputModelObjects.QRetValueRef): Lines {
        const ctx = this.renderContext(a);

        return [
            `${ctx}.${a.dict}!.${a.escapedName}`
        ];
    }

    protected override renderRetValueRef(t: OutputModelObjects.RetValueRef): Lines {
        return [
            `_localctx.${t.escapedName}`
        ];
    }

    protected override renderRulePropertyRef(t: OutputModelObjects.RulePropertyRef): Lines {
        const ctx = this.renderContext(t);
        const ref = `${ctx}.${this.escapeIfNeeded(t.label)}`;

        return [
            `(${ref} != null ? (${ref}.start) : null)`
        ];
    }

    protected override renderRulePropertyRefCtx(t: OutputModelObjects.RulePropertyRefCtx): Lines {
        const ctx = this.renderContext(t);
        const ref = `${ctx}.${this.escapeIfNeeded(t.label)}`;

        return [ref];
    }

    protected override renderRulePropertyRefParser(t: OutputModelObjects.RulePropertyRefParser): Lines {
        return [
            `this`
        ];
    }

    protected override renderRulePropertyRefStart(t: OutputModelObjects.RulePropertyRefStart): Lines {
        const ctx = this.renderContext(t);
        const ref = `${ctx}.${this.escapeIfNeeded(t.label)}`;

        return [
            `(${ref} != null ? (${ref}.Start) : null)`
        ];
    }

    protected override renderRulePropertyRefStop(t: OutputModelObjects.RulePropertyRefStop): Lines {
        const ctx = this.renderContext(t);
        const ref = `${ctx}.${this.escapeIfNeeded(t.label)}`;

        return [
            `(${ref} != null ? (${ref}.Stop) : null)`
        ];
    }

    protected override renderRulePropertyRefText(t: OutputModelObjects.RulePropertyRefText): Lines {
        const ctx = this.renderContext(t);
        const ref = `${ctx}.${this.escapeIfNeeded(t.label)}`;

        return [
            `(${ref} != null ? TokenStream.GetText(${ref}.Start, ${ref}.Stop) : null)`
        ];
    }

    protected override renderSetAttr(s: OutputModelObjects.SetAttr): Lines {
        const ctx = this.renderContext(s);

        const rhsChunks = s.rhsChunks.map((c) => {
            return this.renderActionChunks([c]);
        }).join("");

        return [
            `${ctx}.${s.escapedName} = ${rhsChunks};`
        ];
    }

    protected override renderSetNonLocalAttr(s: OutputModelObjects.SetNonLocalAttr): Lines {
        const rhsChunks = s.rhsChunks.map((c) => {
            return this.renderActionChunks([c]);
        }).join("");

        return [
            `((${this.toTitleCase(s.ruleName)}Context)GetInvokingContext(${s.ruleIndex})).${s.escapedName} = ` +
            `${rhsChunks};`
        ];
    }

    protected override renderThisRulePropertyRefCtx(t: OutputModelObjects.ThisRulePropertyRefCtx): Lines {
        return [
            "_localctx"
        ];
    }

    protected override renderThisRulePropertyRefParser(t: OutputModelObjects.ThisRulePropertyRefParser): Lines {
        return [
            "this"
        ];
    }

    protected override renderThisRulePropertyRefStart(t: OutputModelObjects.ThisRulePropertyRefStart): Lines {
        return [
            `_localctx.Start`
        ];
    }

    protected override renderThisRulePropertyRefStop(t: OutputModelObjects.ThisRulePropertyRefStop): Lines {
        return [
            `_localctx.Stop`
        ];
    }

    protected override renderThisRulePropertyRefText(t: OutputModelObjects.ThisRulePropertyRefText): Lines {
        return [
            `TokenStream.GetText(_localctx.Start, TokenStream.LT(-1))`
        ];
    }

    protected override renderTokenPropertyRefChannel(t: OutputModelObjects.TokenPropertyRefChannel): Lines {
        const ctx = this.renderContext(t);

        const label = this.renderTokenTypeName(this.escapeIfNeeded(t.label));

        return [
            `(${ctx}.${label} != null ? ${ctx}.${label}.Channel:0)`
        ];
    }

    protected override renderTokenPropertyRefIndex(t: OutputModelObjects.TokenPropertyRefIndex): Lines {
        const ctx = this.renderContext(t);

        const label = this.renderTokenTypeName(this.escapeIfNeeded(t.label));

        return [
            `(${ctx}.${label} != null ? ${ctx}.${label}.TokenIndex:0)`
        ];
    }

    protected override renderTokenPropertyRefInt(t: OutputModelObjects.TokenPropertyRefInt): Lines {
        const ctx = this.renderContext(t);

        const label = this.renderTokenTypeName(this.escapeIfNeeded(t.label));

        return [
            `(${ctx}.${label}!=null?int.Parse(${ctx}.` + `${label}.Text):0)`
        ];
    }

    protected override renderTokenPropertyRefLine(t: OutputModelObjects.TokenPropertyRefLine): Lines {
        const ctx = this.renderContext(t);

        const label = this.renderTokenTypeName(this.escapeIfNeeded(t.label));

        return [
            `(${ctx}.${label}!=null ? ${ctx}.${label}.Line:0)`
        ];
    }

    protected override renderTokenPropertyRefPos(t: OutputModelObjects.TokenPropertyRefPos): Lines {
        const ctx = this.renderContext(t);

        const label = this.renderTokenTypeName(this.escapeIfNeeded(t.label));

        return [
            `(${ctx}.${label} != null ? ${ctx}.${label}.CharPositionInLine:0)`
        ];
    }

    protected override renderTokenPropertyRefText(t: OutputModelObjects.TokenPropertyRefText): Lines {
        const ctx = this.renderContext(t);

        const label = this.renderTokenTypeName(this.escapeIfNeeded(t.label));

        return [
            `(${ctx}.${label} != null ? ${ctx}.${label}.GetText() : "")`
        ];
    }

    protected override renderTokenPropertyRefType(t: OutputModelObjects.TokenPropertyRefType): Lines {
        const ctx = this.renderContext(t);

        const label = this.renderTokenTypeName(this.escapeIfNeeded(t.label));

        return [
            `(${ctx}.${label} != null ? ${ctx}.${label}.Type:0)`];
    }

    protected override renderTokenRef(t: OutputModelObjects.TokenRef): Lines {
        const ctx = this.renderContext(t);

        return [
            `${ctx}.${t.escapedName}`
        ];
    }

    protected override escapeCodePoint(codePoint: number): string {
        if (Character.isSupplementaryCodePoint(codePoint)) {
            return `\\U${codePoint.toString(16).toUpperCase().padStart(8, "0")}`;
        }

        return `\\u${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
    }

    private renderTestPredicateAssignments(recognizer: string, entries: TestPredicateEntries | undefined): Lines {
        const renderValue = (value: boolean | number | string): string => {
            switch (typeof value) {
                case "boolean": {
                    return String(value);
                }

                case "number": {
                    return `${value}L`;
                }

                default: {
                    return this.getTargetStringLiteralFromString(value);
                }
            }
        };

        const result: Lines = [];
        for (const [name, entry] of Object.entries(entries ?? {})) {
            const target = `${recognizer}.PredicateContext.${this.getPredicateFieldName(name)}`;
            if (typeof entry === "object") {
                const parameters = entry.parameters.map((_, index) => {
                    return `p${index}`;
                });
                const argumentsList = entry.parameters.map((_, index) => {
                    return `PredicateArgument(p${index})`;
                }).join(` + ", " + `);
                const print = entry.parameters.length === 0
                    ? `Console.Out.WriteLine(${this.getTargetStringLiteralFromString(name + "()")});`
                    : `Console.Out.WriteLine(${this.getTargetStringLiteralFromString(name + "(")} + ` +
                    `${argumentsList} + ")");`;

                result.push(
                    `        ${target} = (${parameters.join(", ")}) => {`,
                    `            ${print}`,
                    `            return ${renderValue(entry.result)};`,
                    `        };`,
                );
            } else {
                result.push(`        ${target} = ${renderValue(entry)};`);
            }
        }

        return result;
    }

    private getPredicateTypeName(type: OutputModelObjects.PredicateType): string {
        switch (type) {
            case "boolean": {
                return "bool";
            }

            case "text": {
                return "string";
            }

            default: {
                return "long";
            }
        }
    }

    private renderPredicateContextType(recognizerName: string,
        context: OutputModelObjects.PredicateContext): Lines {
        const result: Lines = [`public class ${this.getPredicateContextTypeName(recognizerName)}`, `{`];
        for (const variable of context.variables) {
            const field = this.getPredicateFieldName(variable.name);
            const type = `${this.getPredicateTypeName(variable.type)}?`;
            result.push(`    public ${type} ${field};`);
        }
        for (const functionInfo of context.functions) {
            const field = this.getPredicateFieldName(functionInfo.name);
            result.push(`    public ${this.renderPredicateFunctionType(functionInfo)} ${field};`);
        }
        result.push(`}`, ``);

        return result;
    }

    private renderPredicateSupport(): Lines {
        return [
            `    private static long PredicateValue(long? value, string name)`,
            `    {`,
            `        if (value == null)`,
            `        {`,
            `            throw new InvalidOperationException(${this.renderPredicateMissingMessage("name")});`,
            `        }`,
            `        return value.Value;`,
            `    }`,
            ``,
            `    private static bool PredicateValue(bool? value, string name)`,
            `    {`,
            `        if (value == null)`,
            `        {`,
            `            throw new InvalidOperationException(${this.renderPredicateMissingMessage("name")});`,
            `        }`,
            `        return value.Value;`,
            `    }`,
            ``,
            `    private static string PredicateValue(string? value, string name)`,
            `    {`,
            `        if (value == null)`,
            `        {`,
            `            throw new InvalidOperationException(${this.renderPredicateMissingMessage("name")});`,
            `        }`,
            `        return value;`,
            `    }`,
            ``,
            `    private static T PredicateFunction<T>(T? value, string name) where T : class`,
            `    {`,
            `        if (value == null)`,
            `        {`,
            `            throw new InvalidOperationException(${this.renderPredicateMissingFunctionMessage("name")});`,
            `        }`,
            `        return value;`,
            `    }`,
            ``,
            `    private static long PredicateDivide(long left, long right)`,
            `    {`,
            `        if (right == 0)`,
            `        {`,
            `            throw new DivideByZeroException(${this.predicateDivisionByZeroLiteral()});`,
            `        }`,
            `        return left / right;`,
            `    }`,
            ``,
        ];
    }

    private renderParser(parserFile: OutputModelObjects.ParserFile,
        namedActions: Map<string, OutputModelObjects.Action>): Lines {
        const parser = parserFile.parser;

        const result: Lines = [];

        const parserName = this.toTitleCase(this.invariants.recognizerName);
        const superClass = parser.superClass ? this.renderActionChunks([parser.superClass]) : "Parser";
        const accessLevel = this.invariants.accessLevel ?? "public";
        if (parser.predicateContext) {
            this.append(result, this.renderPredicateContextType(parserName, parser.predicateContext));
        }
        result.push(
            `[System.CodeDom.Compiler.GeneratedCode("ANTLR", "${antlrVersion}")]`,
            `[System.CLSCompliant(false)]`,
            `${accessLevel} partial class ${parserName} : ${superClass} {`,
            `    protected static DFA[] decisionToDFA;`,
            `    protected static PredictionContextCache sharedContextCache = new PredictionContextCache();`
        );
        if (parser.predicateContext) {
            const contextType = this.getPredicateContextTypeName(parserName);
            result.push(`    public ${contextType} PredicateContext = new ${contextType}();`);
            result.push(``);
        }

        if (parser.tokens.size > 0) {
            result.push(
                `    public const int`,
                ...this.renderList(this.renderMap({ map: parser.tokens, indent: 0, template: "${0}=${1}" }),
                    { wrap: 69, indent: 8, separator: ", ", finalSeparator: ";" })
            );
        }

        if (parser.rules.length > 0) {
            result.push(
                `    public const int`
            );

            const ruleAssignments: string[] = [];
            parser.rules.forEach((m, i) => {
                ruleAssignments.push(
                    `RULE_${m.name} = ${i}`
                );
            });
            result.push(
                ...this.renderList(ruleAssignments, { wrap: 69, indent: 8, separator: ", ", finalSeparator: ";" })
            );
        }

        result.push(
            `    public static readonly string[] ruleNames = {`,
            ...this.renderList(parser.ruleNames, { wrap: 69, indent: 8, quote: '"', separator: ", " }),
            `    };`,
            ``,

            ...this.renderVocabulary(parser.literalNames, parser.symbolicNames),
            ``,

            `    public override string GrammarFileName { get { return "${parser.grammarFileName}"; } }`,
            ``,
            `    public override string[] RuleNames { get { return ruleNames; } }`,
            ``,
            `    public override int[] SerializedAtn { get { return _serializedATN; } }`,
            ``,
            `    static ${parserName}() {`,
            `        decisionToDFA = new DFA[_ATN.NumberOfDecisions];`,
            `        for (int i = 0; i < _ATN.NumberOfDecisions; i++) {`,
            `            decisionToDFA[i] = new DFA(_ATN.GetDecisionState(i), i);`,
            `        }`,
            `    }`,
            ``,

            ...this.renderAction(namedActions.get("members")),
            `    public ${parserName}(ITokenStream input) : this(input, Console.Out, Console.Error) { }`,
            ``,
            `    public ${parserName}(ITokenStream input, TextWriter output, TextWriter errorOutput)`,
            `    : base(input, output, errorOutput)`,
            `{`,
            `    Interpreter = new ParserATNSimulator(this, _ATN, decisionToDFA, sharedContextCache);`,
            `}`,
        );
        this.append(result, this.renderRuleFunctions(namedActions, parser.funcs));

        if (parser.sempredFuncs.size > 0) {
            result.push(
                `    public override bool Sempred(RuleContext _localctx, int ruleIndex, int predIndex) {`,
                `        switch (ruleIndex) {`
            );

            const funcs: Lines = [];
            const cases: Lines = [];
            parser.sempredFuncs.values().forEach((f) => {
                funcs.push(
                    ...this.renderRuleSempredFunction(f)
                );

                let line = `case ${f.ruleIndex}: `;
                line += `return ${f.name}_sempred((${f.ctxType})_localctx, predIndex);`;
                cases.push(
                    line
                );
            });

            this.append(result, this.formatLines(cases, 8));
            result.push(
                `        }`,
                `        return true;`,
                `    }`,
            );
            this.append(result, this.formatLines(funcs, 8));
        }

        if (parser.predicateContext) {
            result.push(``);
            this.append(result, this.renderPredicateSupport());
        }

        result.push(``);
        this.append(result, this.renderSerializedATN(parser.atn));
        result.push(`}`);

        return result;
    }

    private renderLexer(lexer: OutputModelObjects.Lexer, namedActions: Map<string, OutputModelObjects.Action>,
        namespaceName?: string): Lines {

        const result: Lines = [];

        const baseClass = lexer.superClass ? this.renderActionChunks([lexer.superClass]) : "Lexer";
        const accessLevel = this.invariants.accessLevel ?? "public";
        if (lexer.predicateContext) {
            this.append(result, this.renderPredicateContextType(lexer.name, lexer.predicateContext));
        }
        result.push(
            `[System.CodeDom.Compiler.GeneratedCode("ANTLR", "${antlrVersion}")]`,
            `[System.CLSCompliant(false)]`,
            `${accessLevel} partial class ${lexer.name} : ${baseClass} {`,
            `    protected static DFA[] decisionToDFA;`,
            `    protected static PredictionContextCache sharedContextCache = new PredictionContextCache();`
        );
        if (lexer.predicateContext) {
            const contextType = this.getPredicateContextTypeName(lexer.name);
            result.push(`    public ${contextType} PredicateContext = new ${contextType}();`);
            result.push(``);
        }

        if (lexer.tokens.size > 0) {
            result.push(
                `    public const int`,
                ...this.renderList(this.renderMap({ map: lexer.tokens, indent: 0, template: "${0}=${1}" }),
                    { wrap: 69, indent: 8, separator: ", ", finalSeparator: ";" })
            );
        }

        if (lexer.escapedChannels.size > 0) {
            result.push(
                `    public const int`,
                ...this.renderList(this.renderMap({ map: lexer.escapedChannels, indent: 0, template: "${0} = ${1}" }),
                    { wrap: 69, indent: 8, separator: ", ", finalSeparator: ";" })
            );
        }

        if (lexer.escapedModeNames.length > 1) {
            result.push(
                `    public const int`,
                ...this.renderList(lexer.escapedModeNames.slice(1).map((m, i) => {
                    return `${m} = ${i + 1}`;
                }), { wrap: 69, indent: 8, separator: ", ", finalSeparator: ";" }),
            );
        }

        result.push(
            `    public static string[] channelNames = {`,
            ...this.renderList(["DEFAULT_TOKEN_CHANNEL", "HIDDEN", ...lexer.channelNames],
                { wrap: 69, quote: '"', indent: 8 }),
            `    };`,
            ``,
            `    public static string[] modeNames = {`,
            ...this.renderList(lexer.modes, { wrap: 69, quote: '"', indent: 8 }),
            `    };`,
            ``,
            `    public static readonly string[] ruleNames = {`,
            ...this.renderList(lexer.ruleNames, { wrap: 69, quote: '"', indent: 8 }),
            `    };`,
            ``,

            ...this.renderAction(namedActions.get("members")),

            ``,
            `	public ${lexer.name}(ICharStream input)`,
            `	: this(input, Console.Out, Console.Error) { }`,
            ``,
            `	public ${lexer.name}(ICharStream input, TextWriter output, TextWriter errorOutput)`,
            `	: base(input, output, errorOutput)`,
            `	{`,
            `		Interpreter = new LexerATNSimulator(this, _ATN, decisionToDFA, sharedContextCache);`,
            `	}`,
            ``,

            ...this.formatLines(this.renderVocabulary(lexer.literalNames, lexer.symbolicNames), 4),
            ``,

            `	public override string GrammarFileName { get { return "${lexer.grammarFileName}"; } }`,
            ``,
            `	public override string[] RuleNames { get { return ruleNames; } }`,
            ``,
            `	public override string[] ChannelNames { get { return channelNames; } }`,
            ``,
            `	public override string[] ModeNames { get { return modeNames; } }`,
            ``,
            `	public override int[] SerializedAtn { get { return _serializedATN; } }`,
            ``,
            `	static ${lexer.name}() {`,
            `		decisionToDFA = new DFA[_ATN.NumberOfDecisions];`,
            `		for (int i = 0; i < _ATN.NumberOfDecisions; i++) {`,
            `			decisionToDFA[i] = new DFA(_ATN.GetDecisionState(i), i);`,
            `		}`,
            `	}`,
        );
        this.append(result, this.formatLines(this.renderActionHandlers(lexer), 4));
        if (lexer.predicateContext) {
            result.push(``);
            this.append(result, this.renderPredicateSupport());
        }
        this.append(result, this.formatLines(this.renderSerializedATN(lexer.atn), 4));
        result.push(`}`);

        return result;
    }

    private renderVocabulary(literalNames: Array<string | null>, symbolicNames: Array<string | null>): Lines {
        const result: Lines = this.startRendering("Vocabulary");

        result.push(
            `private static readonly string[] _LiteralNames = {`,
            ...this.renderList(literalNames, { wrap: 69, indent: 4, null: "null", separator: ", " }),
            `};`,
            `private static readonly string[] _SymbolicNames = {`,
            ...this.renderList(symbolicNames, { wrap: 69, indent: 4, null: "null", separator: ", " }),
            `};`,
            `public static readonly IVocabulary DefaultVocabulary = new Vocabulary(_LiteralNames, _SymbolicNames);`,
            ``,
            `[NotNull]`,
            `public override IVocabulary Vocabulary`,
            `{`,
            `	get`,
            `	{`,
            `		return DefaultVocabulary;`,
            `	}`,
            `}`
        );

        return this.endRendering("Vocabulary", result);
    }

    private renderActionHandlers(lexer: OutputModelObjects.Lexer): Lines {
        const result: Lines = this.startRendering("actionHandlers");

        if (lexer.actionFuncs.size > 0) {
            result.push(
                `public override void Action(RuleContext _localctx, int ruleIndex, int actionIndex) {`
            );

            const block: Lines = [];
            block.push(
                `switch (ruleIndex) {`
            );

            for (const f of lexer.actionFuncs.values()) {
                let line = `case ${f.ruleIndex} : `;

                const cast = lexer.modes.length === 0 ? ` as ${f.ctxType}` : "";

                line += `${f.name}_action(_localctx${cast}, actionIndex); break;`;
                block.push(
                    line
                );
            }

            block.push(
                `}`
            );

            this.append(result, this.formatLines(block, 4));
            result.push("}");

            for (const [_, func] of lexer.actionFuncs) {
                result.push(
                    ...this.formatLines(this.renderRuleActionFunction(func), 0)
                );
            }

        }

        if (lexer.sempredFuncs.size > 0) {
            result.push(
                `public override bool Sempred(RuleContext _localctx, int ruleIndex, int predIndex) {`,
                `    switch (ruleIndex) {`
            );

            const funcs: Lines = [];
            lexer.sempredFuncs.forEach((f) => {
                let line = `case ${f.ruleIndex} : `;
                line += `return ${f.name}_sempred(_localctx${lexer.modes.length === 0 ? "as " + f.ctxType : ""}` +
                    `, predIndex);`;
                result.push(
                    line
                );

                funcs.push(
                    ...this.renderRuleSempredFunction(f)
                );
            });

            result.push(
                `    }`,
                `    return true;`,
                `}`,
            );
            this.append(result, funcs);
        }

        return this.endRendering("actionHandlers", result);
    }

    /**
     * Produces smaller bytecode only when `bits` contains more than two items.
     *
     * @param s The set of bits to test.
     * @param bits The bits to test in the set.
     *
     * @returns The lines of code implementing the test.
     */
    private renderBitsetBitfieldComparison(s: OutputModelObjects.TestSetInline,
        bits: OutputModelObjects.Bitset): Lines {
        const result = this.startRendering("BitsetBitfieldComparison");

        // To stay close to the old generator's output, we render the two lines as one with embedded line break.
        result.push(
            `(${this.renderTestShiftInRange(this.renderOffsetShiftVar(s.varName, bits.shift))} && ` +
            `((1L << ${this.renderOffsetShiftVar(s.varName, bits.shift)}) & ${bits.calculated}L) != 0)`
        );

        return this.endRendering("BitsetBitfieldComparison", result);
    }

    private renderBitsetInlineComparison(s: OutputModelObjects.TestSetInline,
        bits: OutputModelObjects.Bitset): string {
        return bits.tokens.map((t) => {
            return `${s.varName}==${t.name}`;
        }).join(" || ");
    }

    private renderOffsetShiftVar(shiftAmount: string, offset: bigint): string {
        // The offset is negative when the set contains EOF (-1), so it must be applied as well.
        return offset !== 0n ? `(${shiftAmount} - ${offset})` : shiftAmount;
    }

    private renderTestShiftInRange(shiftAmount: string): string {
        return `((${shiftAmount}) & ~0x3f) == 0`;
    };

    private renderCommonSetStuff(m: OutputModelObjects.MatchSet, invert: boolean): Lines {
        const result: Lines = this.startRendering("CommonSetStuff");

        result.push(
            `State = ${m.stateNumber};`
        );

        if (m.labels.length > 0) {
            let labels = "";
            for (const l of m.labels) {
                labels += `${this.renderLabelref(l)} = `;
            }
            result.push(
                `${labels}TokenStream.LT(1);`
            );
        }

        if (m.capture instanceof OutputModelObjects.CaptureNextTokenType) {
            result.push(
                this.renderCaptureNextTokenType(m.capture)[0]
            );
        } else {
            result.push(
                this.renderCaptureNextToken(m.capture)[0]
            );
        }

        if (invert) {
            result.push(
                `if ( ${m.expr.varName} <= 0 || ${this.renderTestSetInline(m.expr).join("")} ) {`
            );
        } else {
            result.push(
                `if ( !(${this.renderTestSetInline(m.expr).join("")}) ) {`
            );
        }

        let labels = "";
        if (m.labels.length > 0) {
            for (const l of m.labels) {
                labels += `${this.renderLabelref(l)} = `;
            }
        }

        result.push(
            `    ${labels}ErrorHandler.RecoverInline(this);`,

            `}`, `else {`,
            `    ErrorHandler.ReportMatch(this);`,
            `    Consume();`,
            `}`
        );

        return this.endRendering("CommonSetStuff", result);
    }

    private renderTokenTypeName(name: string): string {
        return name === "EOF" ? "Eof" : name;
    }

    /**
     * Renders the prediction of a loop iteration, guarded when the loop has a usable FIRST-set rejection
     * guard.
     *
     * @param choice The loop choice.
     * @param prediction The target-specific adaptive prediction expression.
     *
     * @returns The rendered prediction lines.
     */
    private renderLoopPrediction(choice: OutputModelObjects.StarBlock | OutputModelObjects.PlusBlock,
        prediction: string): Lines {
        const guard = choice.predictionGuard;
        if (!guard) {
            return [`_alt = ${prediction};`];
        }

        return [
            ...this.renderPredictionGuardCapture(guard),
            `_alt = ${guard.exitAlt};`,
            `if (${this.renderPredictionGuardTest(guard)}) {`,
            `    _alt = ${prediction};`,
            `}`,
        ];
    };
}
