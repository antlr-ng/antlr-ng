/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { GeneratorBase, type NamedActions } from "../../src/codegen/GeneratorBase.js";
import { ActionText } from "../../src/codegen/model/chunk/ActionText.js";
import type {
    IRenderFileParameters, IRenderRecRuleAltStartActionParameters, IRenderRecRuleLabeledAltStartActionParameters,
    IRenderTestFileParameters, ITargetGenerator, Lines,
} from "../../src/codegen/ITargetGenerator.js";
import type {
    Action, AddToLabelList, AltBlock, AltLabelStructDecl, ArgRef, AttributeDecl,
    CaptureNextToken, CaptureNextTokenType, CodeBlockForOuterMostAlt, ContextRuleGetterDecl,
    ContextRuleListGetterDecl, ContextRuleListIndexedGetterDecl, ContextTokenGetterDecl,
    ContextTokenListGetterDecl, ContextTokenListIndexedGetterDecl, ExceptionClause, InvokeRule, LabelRef,
    LeftRecursiveRuleFunction, LexerFile, ListLabelRef, ListenerDispatchMethod, ListenerFile, LL1AltBlock,
    LL1OptionalBlock, LL1OptionalBlockSingleAlt, LL1PlusBlockSingleAlt, LL1StarBlockSingleAlt, LocalRef,
    MatchNotSet, MatchSet, MatchToken, NonLocalAttrRef, OptionalBlock, ParserFile, PlusBlock, PredictionGuard,
    QRetValueRef, RetValueRef, RuleContextDecl, RuleContextListDecl, RuleFunction, RulePropertyRef,
    RulePropertyRefCtx, RulePropertyRefParser, RulePropertyRefStart, RulePropertyRefStop, RulePropertyRefText,
    RuleSempredFunction, SemPred, SerializedATN, SetAttr, SetNonLocalAttr, StarBlock, StructDecl, TestSetInline,
    ThisRulePropertyRefCtx, ThisRulePropertyRefParser, ThisRulePropertyRefStart, ThisRulePropertyRefStop,
    ThisRulePropertyRefText, ThrowNoViableAlt, TokenDecl, TokenListDecl, TokenPropertyRefChannel,
    TokenPropertyRefIndex, TokenPropertyRefInt, TokenPropertyRefLine, TokenPropertyRefPos, TokenPropertyRefText,
    TokenPropertyRefType, TokenRef, TokenTypeDecl, VisitorFile, Wildcard,
} from "../../src/codegen/model/index.js";

/** Options to configure a {@link TestTargetGenerator}. */
export interface ITestTargetGeneratorOptions {
    /** The generator ID. */
    id?: string;

    /** The generator version. */
    version?: string;

    /** The language name. */
    language?: string;

    /** The language specifiers. */
    languageSpecifiers?: string[];

    /** The code file extension. */
    codeFileExtension?: string;

    /** Whether the generator creates declaration files. */
    needsDeclarationFile?: boolean;

    /** The extension of declaration files, if they are generated. */
    declarationFileExtension?: string;

    /** Whether the generator supports a base listener. */
    wantsBaseListener?: boolean;

    /** Whether the generator supports a base visitor. */
    wantsBaseVisitor?: boolean;
}

/**
 * A minimal target generator for tests which do not depend on the output of a specific target language. It only
 * verifies the code generation pipeline itself; all language-specific details are intentionally omitted.
 */
export class TestTargetGenerator extends GeneratorBase implements ITargetGenerator {
    public readonly id: string;
    public readonly version: string;

    public readonly language: string;
    public readonly languageSpecifiers: string[];

    public override readonly codeFileExtension: string;
    public override readonly needsDeclarationFile: boolean = false;
    public override readonly declarationFileExtension?: string;
    public override readonly wantsBaseListener: boolean = false;
    public override readonly wantsBaseVisitor: boolean = false;
    public override readonly reservedWords = new Set<string>();

    public constructor(logRendering = false, options: ITestTargetGeneratorOptions = {}) {
        super(logRendering);

        this.id = options.id ?? "generator.test";
        this.version = options.version ?? "2.0.0";
        this.language = options.language ?? "Test";
        this.languageSpecifiers = options.languageSpecifiers ?? ["test"];
        this.codeFileExtension = options.codeFileExtension ?? ".txt";
        this.needsDeclarationFile = options.needsDeclarationFile ?? false;
        this.declarationFileExtension = options.declarationFileExtension;
        this.wantsBaseListener = options.wantsBaseListener ?? false;
        this.wantsBaseVisitor = options.wantsBaseVisitor ?? false;
    }

    public override renderParserFile(parameters: IRenderFileParameters<ParserFile>): string {
        const parser = parameters.file.parser;
        const result: Lines = [];
        this.append(result, this.renderFileHeader(parameters.file));
        result.push(`parser ${parser.name} (${this.language})`);
        if (parser.superClass instanceof ActionText) {
            result.push(`super ${(parser.superClass.text ?? []).join("")}`);
        }

        for (const [token, value] of parser.tokens) {
            result.push(`token ${token}=${value}`);
        }

        for (const rule of parser.ruleNames) {
            result.push(`rule ${rule}`);
        }

        for (const [name, action] of parameters.file.namedActions) {
            result.push(`named-action ${name} ${this.actionText(action)}`);
        }

        return result.join("\n");
    }

    public override renderLexerFile(parameters: IRenderFileParameters<LexerFile>): string {
        const lexer = parameters.file.lexer;
        const result: Lines = [];
        this.append(result, this.renderFileHeader(parameters.file));
        result.push(`lexer ${lexer.name} (${this.language})`);

        result.push(`channels ${lexer.channelNames.join(",")}`);
        result.push(`modes ${lexer.modes.join(",")}`);

        for (const [token, value] of lexer.tokens) {
            result.push(`token ${token}=${value}`);
        }

        for (const rule of lexer.ruleNames) {
            result.push(`rule ${rule}`);
        }

        for (const [name, action] of parameters.file.namedActions) {
            result.push(`named-action ${name} ${this.actionText(action)}`);
        }

        return result.join("\n");
    }

    public override renderListenerFile(parameters: IRenderFileParameters<ListenerFile>): string {
        return `listener ${parameters.file.parserName}`;
    }

    public override renderBaseListenerFile(parameters: IRenderFileParameters<ListenerFile>): string {
        return `base-listener ${parameters.file.parserName}`;
    }

    public override renderVisitorFile(parameters: IRenderFileParameters<VisitorFile>): string {
        return `visitor ${parameters.file.parserName}`;
    }

    public override renderBaseVisitorFile(parameters: IRenderFileParameters<VisitorFile>): string {
        return `base-visitor ${parameters.file.parserName}`;
    }

    public override renderTestFile(parameters: IRenderTestFileParameters): string {
        return `test ${parameters.grammarName}`;
    }

    public override renderRecRuleReplaceContext(ctxName: string): Lines {
        return [`replace-context ${ctxName}`];
    }

    public override renderPrecedencePredicate(precedence: number): Lines {
        return [`this.precpred(this.context, ${precedence})`];
    }

    public override renderRecRuleSetReturnAction(src: string, name: string): Lines {
        return [`return-action ${src} ${name}`];
    }

    public override renderRecRuleSetStopToken(): Lines {
        return ["stop-token"];
    }

    public override renderRecRuleSetPrevCtx(): Lines {
        return ["previous-context"];
    }

    public override renderRecRuleLabeledAltStartAction(
        parameters: IRenderRecRuleLabeledAltStartActionParameters): Lines {
        return [`labeled-alt ${parameters.ruleName} ${parameters.currentAltLabel}`];
    }

    public override renderRecRuleAltStartAction(parameters: IRenderRecRuleAltStartActionParameters): Lines {
        return [`alt ${parameters.ruleName} ${parameters.ctxName}`];
    }

    protected override renderTypedContext(ctx: StructDecl): string {
        return `ctx(${ctx.name})`;
    }

    protected override renderCodeBlockForOuterMostAlt(t: CodeBlockForOuterMostAlt): Lines {
        return ["outer-alt"];
    }

    protected override renderContextRuleGetterDecl(t: ContextRuleGetterDecl): Lines {
        return ["rule-getter"];
    }

    protected override renderContextRuleListGetterDecl(t: ContextRuleListGetterDecl): Lines {
        return ["rule-list-getter"];
    }

    protected override renderContextRuleListIndexedGetterDecl(t: ContextRuleListIndexedGetterDecl): Lines {
        return ["rule-list-indexed-getter"];
    }

    protected override renderContextTokenGetterDecl(t: ContextTokenGetterDecl): Lines {
        return ["token-getter"];
    }

    protected override renderContextTokenListGetterDecl(t: ContextTokenListGetterDecl): Lines {
        return ["token-list-getter"];
    }

    protected override renderContextTokenListIndexedGetterDecl(t: ContextTokenListIndexedGetterDecl): Lines {
        return ["token-list-indexed-getter"];
    }

    protected override renderExceptionClause(t: ExceptionClause): Lines {
        return ["exception"];
    }

    protected override renderLL1AltBlock(t: LL1AltBlock): Lines {
        return ["ll1-alt"];
    }

    protected override renderLL1OptionalBlock(t: LL1OptionalBlock): Lines {
        return ["ll1-optional"];
    }

    protected override renderLL1OptionalBlockSingleAlt(t: LL1OptionalBlockSingleAlt): Lines {
        return ["ll1-optional-single"];
    }

    protected override renderLL1StarBlockSingleAlt(t: LL1StarBlockSingleAlt): Lines {
        return ["ll1-star"];
    }

    protected override renderLL1PlusBlockSingleAlt(t: LL1PlusBlockSingleAlt): Lines {
        return ["ll1-plus"];
    }

    protected override renderMatchToken(t: MatchToken): Lines {
        return ["match-token"];
    }

    protected override renderMatchSet(t: MatchSet): Lines {
        return ["match-set"];
    }

    protected override renderMatchNotSet(t: MatchNotSet): Lines {
        return ["match-not-set"];
    }

    protected override renderRuleContextDecl(t: RuleContextDecl): Lines {
        return ["rule-context-decl"];
    }

    protected override renderRuleContextListDecl(t: RuleContextListDecl): Lines {
        return ["rule-context-list-decl"];
    }

    protected override renderStructDecl(t: StructDecl): Lines {
        return ["struct-decl"];
    }

    protected override renderTestSetInline(t: TestSetInline): Lines {
        return ["test-set-inline"];
    }

    protected override renderTokenDecl(t: TokenDecl): Lines {
        return ["token-decl"];
    }

    protected override renderTokenTypeDecl(t: TokenTypeDecl): Lines {
        return ["token-type-decl"];
    }

    protected override renderTokenListDecl(t: TokenListDecl): Lines {
        return ["token-list-decl"];
    }

    protected override renderThrowNoViableAlt(t: ThrowNoViableAlt): Lines {
        return ["throw-no-viable-alt"];
    }

    protected override renderWildcard(t: Wildcard): Lines {
        return ["wildcard"];
    }

    protected override renderStarBlock(t: StarBlock): Lines {
        return ["star-block"];
    }

    protected override renderPlusBlock(t: PlusBlock): Lines {
        return ["plus-block"];
    }

    protected override renderOptionalBlock(t: OptionalBlock): Lines {
        return ["optional-block"];
    }

    protected override renderPredictionGuardCapture(guard: PredictionGuard): Lines {
        return ["guard-capture"];
    }

    protected override renderPredictionGuardTest(guard: PredictionGuard): string {
        return "guard-test";
    }

    protected override renderAltBlock(t: AltBlock): Lines {
        return ["alt-block"];
    }

    protected override renderInvokeRule(t: InvokeRule): Lines {
        return ["invoke-rule"];
    }

    protected override renderSemPred(t: SemPred): Lines {
        return ["sem-pred"];
    }

    protected override renderAction(t: Action | undefined): Lines {
        return ["action"];
    }

    protected override renderLabelRef(t: LabelRef): Lines {
        return ["label-ref"];
    }

    protected override renderLexerSkipCommand(): Lines {
        return ["skip"];
    }

    protected override renderLexerMoreCommand(): Lines {
        return ["more"];
    }

    protected override renderLexerPopModeCommand(): Lines {
        return ["popMode"];
    }

    protected override renderLexerTypeCommand(t: string): Lines {
        return [`type ${t}`];
    }

    protected override renderLexerChannelCommand(t: string): Lines {
        return [`channel ${t}`];
    }

    protected override renderLexerModeCommand(t: string): Lines {
        return [`mode ${t}`];
    }

    protected override renderLexerPushModeCommand(t: string): Lines {
        return [`pushMode ${t}`];
    }

    protected override renderActionText(t: ActionText): Lines {
        return ["action-text"];
    }

    protected override renderArgRef(t: ArgRef): Lines {
        return ["arg-ref"];
    }

    protected override renderListLabelRef(t: ListLabelRef): Lines {
        return ["list-label-ref"];
    }

    protected override renderLocalRef(t: LocalRef): Lines {
        return ["local-ref"];
    }

    protected override renderNonLocalAttrRef(t: NonLocalAttrRef): Lines {
        return ["non-local-attr-ref"];
    }

    protected override renderQRetValueRef(t: QRetValueRef): Lines {
        return ["qualified-ret-value-ref"];
    }

    protected override renderRetValueRef(t: RetValueRef): Lines {
        return ["ret-value-ref"];
    }

    protected override renderRulePropertyRef(t: RulePropertyRef): Lines {
        return ["rule-property-ref"];
    }

    protected override renderRulePropertyRefCtx(t: RulePropertyRefCtx): Lines {
        return ["rule-property-ref-ctx"];
    }

    protected override renderRulePropertyRefParser(t: RulePropertyRefParser): Lines {
        return ["rule-property-ref-parser"];
    }

    protected override renderRulePropertyRefStart(t: RulePropertyRefStart): Lines {
        return ["rule-property-ref-start"];
    }

    protected override renderRulePropertyRefStop(t: RulePropertyRefStop): Lines {
        return ["rule-property-ref-stop"];
    }

    protected override renderRulePropertyRefText(t: RulePropertyRefText): Lines {
        return ["rule-property-ref-text"];
    }

    protected override renderSetAttr(t: SetAttr): Lines {
        return ["set-attr"];
    }

    protected override renderSetNonLocalAttr(t: SetNonLocalAttr): Lines {
        return ["set-non-local-attr"];
    }

    protected override renderThisRulePropertyRefCtx(t: ThisRulePropertyRefCtx): Lines {
        return ["this-rule-property-ref-ctx"];
    }

    protected override renderThisRulePropertyRefParser(t: ThisRulePropertyRefParser): Lines {
        return ["this-rule-property-ref-parser"];
    }

    protected override renderThisRulePropertyRefStart(t: ThisRulePropertyRefStart): Lines {
        return ["this-rule-property-ref-start"];
    }

    protected override renderThisRulePropertyRefStop(t: ThisRulePropertyRefStop): Lines {
        return ["this-rule-property-ref-stop"];
    }

    protected override renderThisRulePropertyRefText(t: ThisRulePropertyRefText): Lines {
        return ["this-rule-property-ref-text"];
    }

    protected override renderTokenPropertyRefChannel(t: TokenPropertyRefChannel): Lines {
        return ["token-property-ref-channel"];
    }

    protected override renderTokenPropertyRefIndex(t: TokenPropertyRefIndex): Lines {
        return ["token-property-ref-index"];
    }

    protected override renderTokenPropertyRefInt(t: TokenPropertyRefInt): Lines {
        return ["token-property-ref-int"];
    }

    protected override renderTokenPropertyRefLine(t: TokenPropertyRefLine): Lines {
        return ["token-property-ref-line"];
    }

    protected override renderTokenPropertyRefPos(t: TokenPropertyRefPos): Lines {
        return ["token-property-ref-pos"];
    }

    protected override renderTokenPropertyRefText(t: TokenPropertyRefText): Lines {
        return ["token-property-ref-text"];
    }

    protected override renderTokenPropertyRefType(t: TokenPropertyRefType): Lines {
        return ["token-property-ref-type"];
    }

    protected override renderTokenRef(t: TokenRef): Lines {
        return ["token-ref"];
    }

    protected override renderAddToLabelList(a: AddToLabelList): Lines {
        return ["add-to-label-list"];
    }

    protected override renderAttributeDecl(d: AttributeDecl): Lines {
        return ["attribute-decl"];
    }

    protected override renderCaptureNextToken(d: CaptureNextToken): Lines {
        return ["capture-next-token"];
    }

    protected override renderCaptureNextTokenType(d: CaptureNextTokenType): Lines {
        return ["capture-next-token-type"];
    }

    protected override renderVisitorDispatchMethod(struct: StructDecl): Lines {
        return ["visitor-dispatch"];
    }

    protected override renderListenerDispatchMethod(struct: StructDecl,
        method: ListenerDispatchMethod): Lines {
        return ["listener-dispatch"];
    }

    protected override renderAltLabelStructDecl(currentRule: RuleFunction,
        struct: AltLabelStructDecl): Lines {
        return ["alt-label-struct"];
    }

    protected override renderRuleFunction(namedActions: NamedActions,
        currentRule: RuleFunction): Lines {
        return [`rule ${currentRule.name}`];
    }

    protected override renderLeftRecursiveRuleFunction(namedActions: NamedActions,
        currentRule: LeftRecursiveRuleFunction): Lines {
        return [`left-recursive-rule ${currentRule.name}`];
    }

    protected override renderSerializedATN(model: SerializedATN): Lines {
        return ["serialized-atn"];
    }

    protected override renderRuleSempredFunction(r: RuleSempredFunction): Lines {
        return ["rule-sempred"];
    }

    private actionText(action: Action): string {
        let result = "";
        for (const chunk of action.chunks) {
            if (chunk instanceof ActionText) {
                result += (chunk.text ?? []).filter((line): line is string => {
                    return line !== undefined;
                }).join("\n");
            }
        }

        return result;
    }
}
