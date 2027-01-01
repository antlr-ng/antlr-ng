/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { IntStream } from "antlr4ng";

import { Character } from "./support/Character.js";
import { ErrorManager } from "./tool/ErrorManager.js";
import { IssueCode } from "./tool/Issues.js";
import type { ActionAST } from "./tool/ast/ActionAST.js";
import type { GrammarAST } from "./tool/ast/GrammarAST.js";
import type { RuleAST } from "./tool/ast/RuleAST.js";
import type { TerminalAST } from "./tool/ast/TerminalAST.js";
import { GrammarTreeVisitor } from "./tree/walkers/GrammarTreeVisitor.js";

/** The parameters for creating an undefined reference checker. */
interface IUndefCheckerParameters {
    /** Whether the grammar is a lexer grammar. */
    isLexer: boolean;

    /** Maps rule names to their ASTs. */
    ruleToAST: Map<string, RuleAST>;

    /** The error manager to report issues to. */
    errorManager: ErrorManager;
}

export class UndefChecker extends GrammarTreeVisitor {
    public badRef = false;

    private isLexer: boolean;
    private ruleToAST: Map<string, RuleAST>;

    public constructor(parameters: IUndefCheckerParameters) {
        const { isLexer, ruleToAST, errorManager } = parameters;
        super(errorManager);
        this.isLexer = isLexer;
        this.ruleToAST = ruleToAST;
    }

    public override tokenRef(ref: TerminalAST): void {
        if (ref.getText() === "EOF") {
            // This is a special predefined reference.
            return;
        }

        if (this.isLexer) {
            this.ruleRef(ref, null);
        }
    }

    public override ruleRef(ref: GrammarAST, arg: ActionAST | null): void {
        const ruleAST: RuleAST | undefined = this.ruleToAST.get(ref.getText());
        const fileName = ref.token?.inputStream?.getSourceName() ?? IntStream.UNKNOWN_SOURCE_NAME;

        if (Character.isUpperCase(this.currentRuleName!.codePointAt(0)!) &&
            Character.isLowerCase(ref.getText().codePointAt(0)!)) {
            this.badRef = true;
            this.errorManager.grammarError(IssueCode.ParserRuleRefInLexerRule, fileName, ref.token!, ref.getText(),
                this.currentRuleName);
        } else if (!ruleAST) {
            this.badRef = true;
            this.errorManager.grammarError(IssueCode.UndefinedRuleRef, fileName, ref.token!, ref.getText());
        }
    }

}
