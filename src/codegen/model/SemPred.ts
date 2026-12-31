/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ActionAST } from "../../tool/ast/ActionAST.js";
import { PredAST } from "../../tool/ast/PredAST.js";
import { PrecedencePredicateAST } from "../../tool/ast/PrecedencePredicateAST.js";
import { ActionTranslator } from "../ActionTranslator.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { PredicateModelBuilder } from "../PredicateModelBuilder.js";
import { Action } from "./Action.js";
import { ActionChunk } from "./chunk/ActionChunk.js";
import type { PredicateExpressionNode } from "./PredicateExpression.js";
import { PrecedencePredicate } from "./PrecedencePredicate.js";

export class SemPred extends Action {

    /**
     * The user-specified terminal option `fail`, if it was used and the value is a string literal. For example:
     *
     * `{pred}?<fail='message'>`
     */
    public msg!: string;

    /** The predicate expression in expression mode, or the internal precedence predicate for left recursion. */
    public readonly expression?: PredicateExpressionNode;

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
        super(factory, ast instanceof PrecedencePredicateAST ? undefined : ast);
        const gen = factory.getGenerator()!;

        if (ast instanceof PrecedencePredicateAST) {
            this.expression = new PrecedencePredicate(ast.precedence);
            this.predicate = gen.targetGenerator.getTargetStringLiteralFromString("");

            return;
        }

        // Remove the outer braces and the trailing question mark.
        let predicate = ast.getText().substring(1, ast.getText().length - 2).trim();
        if (predicate.startsWith("{") && predicate.endsWith("}")) {
            predicate = predicate.substring(1, predicate.length - 2);
        }

        this.predicate = gen.targetGenerator.getTargetStringLiteralFromString(predicate);

        if (factory.grammar.predicateSyntax === "expression") {
            if (ast instanceof PredAST) {
                const semantics = factory.grammar.predicateSemantics;
                const info = semantics?.expressions.get(ast);
                if (semantics && info) {
                    this.expression = PredicateModelBuilder.buildExpression(info.expression, semantics.variables);
                }
            }

            return;
        }

        const failNode = ast.getOptionAST("fail");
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
