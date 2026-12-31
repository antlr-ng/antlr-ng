/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import {
    PredicateBinaryExpression as AnalysisPredicateBinaryExpression
} from "../analysis/PredicateBinaryExpression.js";
import { PredicateBooleanLiteral as AnalysisPredicateBooleanLiteral } from "../analysis/PredicateBooleanLiteral.js";
import type {
    PredicateExpressionNode as AnalysisPredicateExpressionNode
} from "../analysis/PredicateExpressionNode.js";
import { PredicateNumberLiteral as AnalysisPredicateNumberLiteral } from "../analysis/PredicateNumberLiteral.js";
import { PredicateUnaryExpression as AnalysisPredicateUnaryExpression } from "../analysis/PredicateUnaryExpression.js";
import { PredicateVariableRef as AnalysisPredicateVariableRef } from "../analysis/PredicateVariableRef.js";
import { PredicateBinaryExpression } from "./model/PredicateBinaryExpression.js";
import { PredicateBooleanLiteral } from "./model/PredicateBooleanLiteral.js";
import { PredicateContext } from "./model/PredicateContext.js";
import type { PredicateExpressionNode, PredicateType } from "./model/PredicateExpression.js";
import { PredicateNumberLiteral } from "./model/PredicateNumberLiteral.js";
import { PredicateUnaryExpression } from "./model/PredicateUnaryExpression.js";
import { PredicateVariable } from "./model/PredicateVariable.js";
import { PredicateVariableRef } from "./model/PredicateVariableRef.js";

/** Converts analyzed predicate expressions into output model objects. */
export class PredicateModelBuilder {
    /**
     * Builds the predicate context of a recognizer from its inferred variables.
     *
     * @param variables The inferred variables and their types.
     *
     * @returns The predicate context model.
     */
    public static buildContext(variables: Map<string, PredicateType>): PredicateContext {
        const list = new Array<PredicateVariable>();
        for (const [name, type] of variables) {
            list.push(new PredicateVariable({ name, type }));
        }

        return new PredicateContext({ variables: list });
    }

    /**
     * Converts an analyzed predicate expression into the output model.
     *
     * @param node The analyzed expression node.
     * @param variables The inferred variables of the recognizer, used to type variable references.
     *
     * @returns The predicate expression model node.
     */
    public static buildExpression(node: AnalysisPredicateExpressionNode,
        variables: Map<string, PredicateType>): PredicateExpressionNode {
        if (node instanceof AnalysisPredicateNumberLiteral) {
            return new PredicateNumberLiteral(node.text);
        }

        if (node instanceof AnalysisPredicateBooleanLiteral) {
            return new PredicateBooleanLiteral(node.value);
        }

        if (node instanceof AnalysisPredicateVariableRef) {
            const type = variables.get(node.name);
            if (type === undefined) {
                throw new Error(`No type found for predicate variable "${node.name}"`);
            }

            return new PredicateVariableRef(node.name, type);
        }

        if (node instanceof AnalysisPredicateUnaryExpression) {
            return new PredicateUnaryExpression(node.operator,
                PredicateModelBuilder.buildExpression(node.operand, variables));
        }

        if (node instanceof AnalysisPredicateBinaryExpression) {
            return new PredicateBinaryExpression(node.operator,
                PredicateModelBuilder.buildExpression(node.left, variables),
                PredicateModelBuilder.buildExpression(node.right, variables));
        }

        throw new Error("Unexpected predicate expression node");
    }
}
