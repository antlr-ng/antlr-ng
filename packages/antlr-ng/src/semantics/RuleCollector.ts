/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import {
    GrammarTreeVisitor, type IDiscoverLexerRuleParameters, type IDiscoverRuleParameters
} from "../tree/walkers/GrammarTreeVisitor.js";

import { LeftRecursiveRuleAnalyzer } from "../analysis/LeftRecursiveRuleAnalyzer.js";
import { DictType } from "../misc/types.js";
import { Utils } from "../misc/Utils.js";
import { ScopeParser } from "../parse/ScopeParser.js";
import { ActionAST } from "../tool/ast/ActionAST.js";
import { AltAST } from "../tool/ast/AltAST.js";
import { GrammarAST } from "../tool/ast/GrammarAST.js";
import type { GrammarRootAST } from "../tool/ast/GrammarRootAST.js";
import { Grammar } from "../tool/Grammar.js";
import { LeftRecursiveRule } from "../tool/LeftRecursiveRule.js";
import { Rule } from "../tool/Rule.js";

export class RuleCollector extends GrammarTreeVisitor {

    /** Which grammar are we checking? */
    public g: Grammar;

    public nameToRuleMap = new Map<string, Rule>();
    public ruleToAltLabels = new Map<string, GrammarAST[]>();
    public altLabelToRuleName = new Map<string, string>();
    private grammarCaseInsensitive = false;

    public constructor(g: Grammar) {
        super(g.tool.errorManager);

        this.g = g;
    }

    public process(ast: GrammarRootAST): void {
        this.visitGrammar(ast);
    }

    public override discoverRule(parameters: IDiscoverRuleParameters): void {
        const { arg, returns, locals, actions } = parameters;
        const rule = parameters.rule!;
        const id = parameters.id!;
        const numAlts = parameters.block!.children.length;
        let r: Rule;
        if (LeftRecursiveRuleAnalyzer.hasImmediateRecursiveRuleRefs(rule, id.getText())) {
            r = new LeftRecursiveRule({ g: this.g, name: id.getText(), ast: rule });
        } else {
            r = new Rule({ g: this.g, name: id.getText(), ast: rule, numberOfAlts: numAlts });
        }

        this.nameToRuleMap.set(r.name, r);

        if (arg !== undefined) {
            r.args = ScopeParser.parseTypedArgList({ action: arg, s: arg.getText(), g: this.g });
            r.args.type = DictType.Argument;
            r.args.ast = arg;
            arg.resolver = r.alt[this.currentOuterAltNumber];
        }

        if (returns !== undefined) {
            r.retvals = ScopeParser.parseTypedArgList({ action: returns, s: returns.getText(), g: this.g });
            r.retvals.type = DictType.Return;
            r.retvals.ast = returns;
        }

        if (locals !== undefined) {
            r.locals = ScopeParser.parseTypedArgList({ action: locals, s: locals.getText(), g: this.g });
            r.locals.type = DictType.Local;
            r.locals.ast = locals;
        }

        for (const a of actions) {
            // a = ^(AT ID ACTION)
            const action = a!.children[1] as ActionAST;
            r.namedActions.set(a!.children[0].getText(), action);
            action.resolver = r;
        }
    }

    public override discoverOuterAlt(alt: AltAST): void {
        if (alt.altLabel && this.currentRuleName) {
            let altLabels = this.ruleToAltLabels.get(this.currentRuleName);
            if (altLabels === undefined) {
                altLabels = [];
                this.ruleToAltLabels.set(this.currentRuleName, altLabels);
            }
            altLabels.push(alt.altLabel);

            const altLabel = alt.altLabel.getText();
            this.altLabelToRuleName.set(Utils.capitalize(altLabel), this.currentRuleName);
            this.altLabelToRuleName.set(Utils.decapitalize(altLabel), this.currentRuleName);
        }
    }

    public override grammarOption(id: GrammarAST, valueAST: GrammarAST): void {
        const caseInsensitive = this.getCaseInsensitiveValue(id, valueAST);
        if (caseInsensitive !== null) {
            this.grammarCaseInsensitive = caseInsensitive;
        }
    }

    public override discoverLexerRule({ rule, id, modifiers, options, block }: IDiscoverLexerRuleParameters): void {
        let currentCaseInsensitive = this.grammarCaseInsensitive;
        if (options !== null) {
            for (const child of options.children) {
                const childAST = child as GrammarAST;
                const caseInsensitive = this.getCaseInsensitiveValue(childAST.children[0] as GrammarAST,
                    childAST.children[1] as GrammarAST);
                if (caseInsensitive !== null) {
                    currentCaseInsensitive = caseInsensitive;
                }
            }
        }

        const numAlts = block.children.length;
        const r = new Rule({
            g: this.g,
            name: id!.getText(),
            ast: rule!,
            numberOfAlts: numAlts,
            lexerMode: this.currentModeName,
            caseInsensitive: currentCaseInsensitive,
        });
        if (modifiers.length != 0) {
            r.modifiers = modifiers;
        }

        this.nameToRuleMap.set(r.name, r);
    }

    private getCaseInsensitiveValue(optionID: GrammarAST, valueAST: GrammarAST): boolean | null {
        const optionName = optionID.getText();
        if (optionName === Grammar.caseInsensitiveOptionName) {
            const valueText = valueAST.getText();
            if (valueText === "true") {
                return true;
            }

            if (valueText === "false") {
                return false;
            }
        }

        return null;
    }
}
