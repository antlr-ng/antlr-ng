/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ANTLRv4Parser } from "../../generated/ANTLRv4Parser.js";
import { type LeftRecursiveRule } from "../../tool/LeftRecursiveRule.js";
import type { GrammarAST } from "../../tool/ast/GrammarAST.js";
import type { IOutputModelFactory } from "../IOutputModelFactory.js";
import { RuleFunction, type IRuleFunctionParameters } from "./RuleFunction.js";
import { RuleContextDecl } from "./decl/RuleContextDecl.js";
import { RuleContextListDecl } from "./decl/RuleContextListDecl.js";

/** The parameters of the {@link LeftRecursiveRuleFunction} constructor. */
export interface ILeftRecursiveRuleFunctionParameters extends IRuleFunctionParameters {
    /** The left-recursive rule to generate the function for. */
    rule: LeftRecursiveRule;
}

export class LeftRecursiveRuleFunction extends RuleFunction {
    public constructor(parameters: ILeftRecursiveRuleFunctionParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, r: LeftRecursiveRule, generateListener: boolean,
        generateVisitor: boolean);
    public constructor(...args: [ILeftRecursiveRuleFunctionParameters]
        | [IOutputModelFactory, LeftRecursiveRule, boolean, boolean]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], rule: args[1], generateListener: args[2], generateVisitor: args[3] };
        super(parameters);

        const { factory, rule: r } = parameters;

        const generator = factory.getGenerator()!.targetGenerator;

        // Since we delete x=lr, we have to manually add decls for all labels on left-recur refs to proper structs.
        for (const [idAST, altLabel] of r.leftRecursiveRuleRefLabels) {
            const label = idAST.getText();
            const ruleRefAST = idAST.parent!.children[1] as GrammarAST;
            if (ruleRefAST.getType() === ANTLRv4Parser.RULE_REF) {
                const ctxName = generator.getRuleFunctionContextStructName(r);

                let d: RuleContextDecl;
                if (idAST.parent!.getType() === ANTLRv4Parser.ASSIGN) {
                    d = new RuleContextDecl({ factory, name: label, ctxName });
                } else {
                    d = new RuleContextListDecl({ factory, name: label, ctxName });
                }

                let struct = this.ruleCtx;
                if (this.altLabelCtxs) {
                    const s = this.altLabelCtxs.get(altLabel!);
                    if (s) {
                        struct = s;
                    }

                    // If alt label, use sub ctx.
                }

                // Stick in overall rule's ctx.
                struct.addDecl(d);
            }
        }
    }
}
