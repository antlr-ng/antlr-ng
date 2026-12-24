/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ActionAST } from "../../tool/ast/ActionAST.js";
import { ActionTranslator } from "../ActionTranslator.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { Action } from "./Action.js";
import { ActionChunk } from "./chunk/ActionChunk.js";

export class SemPred extends Action {

    /**
     * The user-specified terminal option `fail`, if it was used and the value is a string literal. For example:
     *
     * `{pred}?<fail='message'>`
     */
    public msg!: string;

    /** The predicate string with <code>{</code> and <code>}?</code> stripped from the ends. */
    public predicate: string;

    /**
     * The translated chunks of the user-specified terminal option `fail`, if it was used and the value is an action.
     * For example:
     *
     * `{pred}?<fail={"Java literal"}>`
     */
    public failChunks?: ActionChunk[];

    public constructor(factory: IOutputModelFactory, ast: ActionAST) {
        super(factory, ast);
        const failNode = ast.getOptionAST("fail");
        const gen = factory.getGenerator()!;

        // Remove the outer braces and the trailing question mark.
        this.predicate = ast.getText().substring(1, ast.getText().length - 2).trim();
        if (this.predicate.startsWith("{") && this.predicate.endsWith("}")) {
            this.predicate = this.predicate.substring(1, this.predicate.length - 2);
        }

        this.predicate = gen.targetGenerator.getTargetStringLiteralFromString(this.predicate);
        if (!failNode) {
            return;
        }

        if (failNode instanceof ActionAST) {
            const failActionNode = failNode;
            const rf = factory.getCurrentRuleFunction();
            this.failChunks = ActionTranslator.translateAction({
                factory, rf, tokenWithinAction: failActionNode.token!, node: failActionNode,
            });
        } else {
            this.msg = gen.targetGenerator.getTargetStringLiteralFromANTLRStringLiteral({
                literal: failNode.getText(),
                addQuotes: true,
                escapeSpecial: true,
            });
        }
    }

}
