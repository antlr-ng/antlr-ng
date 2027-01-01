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
import {
    PredicateFunctionCall as AnalysisPredicateFunctionCall
} from "../analysis/PredicateFunctionCall.js";
import { PredicateNumberLiteral as AnalysisPredicateNumberLiteral } from "../analysis/PredicateNumberLiteral.js";
import { PredicateTextLiteral as AnalysisPredicateTextLiteral } from "../analysis/PredicateTextLiteral.js";
import { PredicateUnaryExpression as AnalysisPredicateUnaryExpression } from "../analysis/PredicateUnaryExpression.js";
import { PredicateVariableRef as AnalysisPredicateVariableRef } from "../analysis/PredicateVariableRef.js";
import type { IPredicateSemanticInfo } from "../semantics/IPredicateSemanticInfo.js";
import { PredicateBinaryExpression } from "./model/PredicateBinaryExpression.js";
import { PredicateBooleanLiteral } from "./model/PredicateBooleanLiteral.js";
import { PredicateContext } from "./model/PredicateContext.js";
import type { PredicateExpressionNode } from "./model/PredicateExpression.js";
import { PredicateFunction } from "./model/PredicateFunction.js";
import { PredicateFunctionCall } from "./model/PredicateFunctionCall.js";
import { PredicateNumberLiteral } from "./model/PredicateNumberLiteral.js";
import { PredicateTextLiteral } from "./model/PredicateTextLiteral.js";
import { PredicateUnaryExpression } from "./model/PredicateUnaryExpression.js";
import { PredicateVariable } from "./model/PredicateVariable.js";
import { PredicateVariableRef } from "./model/PredicateVariableRef.js";

/** Converts analyzed predicate expressions into output model objects. */
export class PredicateModelBuilder {
    /**
     * Builds the predicate context of a recognizer from its inferred variables and functions.
     *
     * @param semantics The inferred variables and functions of the recognizer.
     *
     * @returns The predicate context model.
     */
    public static buildContext(semantics: IPredicateSemanticInfo): PredicateContext {
        const variables = new Array<PredicateVariable>();
        for (const [name, type] of semantics.variables) {
            variables.push(new PredicateVariable({ name, type }));
        }

        const functions = new Array<PredicateFunction>();
        for (const [name, info] of semantics.functions) {
            functions.push(new PredicateFunction({
                name, parameters: info.parameters, returnType: info.returnType,
            }));
        }

        return new PredicateContext({ variables, functions });
    }

    /**
     * Converts an analyzed predicate expression into the output model.
     *
     * @param node The analyzed expression node.
     * @param semantics The inferred variables and functions of the recognizer.
     *
     * @returns The predicate expression model node.
     */
    public static buildExpression(node: AnalysisPredicateExpressionNode,
        semantics: IPredicateSemanticInfo): PredicateExpressionNode {
        if (node instanceof AnalysisPredicateNumberLiteral) {
            return new PredicateNumberLiteral(node.text);
        }

        if (node instanceof AnalysisPredicateBooleanLiteral) {
            return new PredicateBooleanLiteral(node.value);
        }

        if (node instanceof AnalysisPredicateTextLiteral) {
            return new PredicateTextLiteral(node.value);
        }

        if (node instanceof AnalysisPredicateVariableRef) {
            const type = semantics.variables.get(node.name);
            if (type === undefined) {
                throw new Error(`No type found for predicate variable "${node.name}"`);
            }

            return new PredicateVariableRef(node.name, type);
        }

        if (node instanceof AnalysisPredicateFunctionCall) {
            const info = semantics.functions.get(node.name);
            if (info === undefined) {
                throw new Error(`No signature found for predicate function "${node.name}"`);
            }

            const argumentsList = node.arguments.map((argument) => {
                return PredicateModelBuilder.buildExpression(argument, semantics);
            });

            return new PredicateFunctionCall(node.name, argumentsList, info.returnType);
        }

        if (node instanceof AnalysisPredicateUnaryExpression) {
            return new PredicateUnaryExpression(node.operator,
                PredicateModelBuilder.buildExpression(node.operand, semantics));
        }

        if (node instanceof AnalysisPredicateBinaryExpression) {
            const left = PredicateModelBuilder.buildExpression(node.left, semantics);
            const right = PredicateModelBuilder.buildExpression(node.right, semantics);
            if ((node.operator === "equal" || node.operator === "notEqual") && node.operandType === "text") {
                const operator = node.operator === "equal" ? "textEqual" : "textNotEqual";

                return new PredicateBinaryExpression(operator, left, right);
            }

            return new PredicateBinaryExpression(node.operator, left, right);
        }

        throw new Error("Unexpected predicate expression node");
    }
}
