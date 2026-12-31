/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { GeneratorBase, OutputModelObjects } from "@antlr-ng/antlr-ng";

/**
 * Base class for the default target generators. It renders the target-independent predicate expression model and
 * provides helpers shared by all default targets.
 */
export abstract class PredicateGeneratorBase extends GeneratorBase {
    private static readonly predicateNamePlaceholder = "\u0001";

    protected getPredicateContextTypeName(recognizerName: string): string {
        return `${recognizerName}PredicateContext`;
    }

    protected getPredicateFieldName(name: string): string {
        return this.escapeIfNeeded(name);
    }

    protected getPredicateLocalName(name: string): string {
        return this.escapeIfNeeded(`predicate_${name}`);
    }

    protected renderPredicateVariableAssignments(expression: OutputModelObjects.PredicateExpressionNode): string[] {
        const variables = new Map<string, OutputModelObjects.PredicateVariableRef>();
        this.collectPredicateVariables(expression, variables);

        return Array.from(variables.values(), (variable) => {
            return this.renderPredicateVariableValidation(variable);
        });
    }

    protected renderPredicateVariableReference(variable: OutputModelObjects.PredicateVariableRef): string {
        return this.getPredicateLocalName(variable.name);
    }

    protected renderPredicateExpression(expression: OutputModelObjects.PredicateExpressionNode): string {
        if (expression instanceof OutputModelObjects.PredicateNumberLiteral) {
            return expression.text;
        }

        if (expression instanceof OutputModelObjects.PredicateBooleanLiteral) {
            return this.renderPredicateBooleanLiteral(expression.value);
        }

        if (expression instanceof OutputModelObjects.PredicateVariableRef) {
            return this.renderPredicateVariableReference(expression);
        }

        if (expression instanceof OutputModelObjects.PredicateUnaryExpression) {
            return `(${this.renderPredicateUnaryOperator(expression.operator)}` +
                `${this.renderPredicateExpression(expression.operand)})`;
        }

        if (expression instanceof OutputModelObjects.PredicateBinaryExpression) {
            const left = this.renderPredicateExpression(expression.left);
            const right = this.renderPredicateExpression(expression.right);

            if (expression.operator === "divide") {
                return this.renderPredicateDivision(left, right);
            }

            return `(${left} ${this.renderPredicateBinaryOperator(expression.operator)} ${right})`;
        }

        if (expression instanceof OutputModelObjects.PrecedencePredicate) {
            return this.renderPrecedencePredicate(expression.precedence).join("");
        }

        throw new Error("Unknown predicate expression node.");
    }

    /**
     * Returns the message literal to use when a predicate fails because of a precedence predicate.
     *
     * @param predicate The predicate model.
     * @param expression The rendered target code of the predicate expression.
     *
     * @returns The escaped target string literal for the failure message.
     */
    protected renderPredicateFailureMessage(predicate: OutputModelObjects.SemPred, expression: string): string {
        if (predicate.expression instanceof OutputModelObjects.PrecedencePredicate) {
            return this.getTargetStringLiteralFromString(expression);
        }

        return predicate.predicate;
    }

    protected renderPredicateMissingMessage(nameExpression: string): string {
        const template = this.predicateMissingValueMessage(PredicateGeneratorBase.predicateNamePlaceholder);

        return this.renderPredicateMessageTemplate(template, nameExpression);
    }

    protected renderPredicateTypeMismatchMessage(type: OutputModelObjects.PredicateType,
        nameExpression: string): string {
        const template = this.predicateTypeMismatchMessage(PredicateGeneratorBase.predicateNamePlaceholder, type);

        return this.renderPredicateMessageTemplate(template, nameExpression);
    }

    protected predicateDivisionByZeroLiteral(): string {
        return this.getTargetStringLiteralFromString(this.predicateDivisionByZeroMessage());
    }

    protected renderPredicateMessageConcatenation(parts: string[]): string {
        return parts.join(" + ");
    }

    protected renderPredicateBooleanLiteral(value: boolean): string {
        return value ? "true" : "false";
    }

    protected renderPredicateUnaryOperator(operator: OutputModelObjects.PredicateUnaryOperator): string {
        return operator === "minus" ? "-" : "!";
    }

    protected renderPredicateBinaryOperator(operator: OutputModelObjects.PredicateBinaryOperator): string {
        switch (operator) {
            case "add": {
                return "+";
            }

            case "subtract": {
                return "-";
            }

            case "multiply": {
                return "*";
            }

            case "equal": {
                return "==";
            }

            case "notEqual": {
                return "!=";
            }

            case "less": {
                return "<";
            }

            case "lessEqual": {
                return "<=";
            }

            case "greater": {
                return ">";
            }

            case "greaterEqual": {
                return ">=";
            }

            case "and": {
                return "&&";
            }

            case "or": {
                return "||";
            }

            default: {
                throw new Error(`Unknown predicate binary operator: ${operator}`);
            }
        }
    }

    protected abstract renderPredicateVariableValidation(variable: OutputModelObjects.PredicateVariableRef): string;

    protected abstract renderPredicateDivision(left: string, right: string): string;

    private collectPredicateVariables(expression: OutputModelObjects.PredicateExpressionNode,
        variables: Map<string, OutputModelObjects.PredicateVariableRef>): void {
        if (expression instanceof OutputModelObjects.PredicateVariableRef) {
            if (!variables.has(expression.name)) {
                variables.set(expression.name, expression);
            }

            return;
        }

        if (expression instanceof OutputModelObjects.PredicateUnaryExpression) {
            this.collectPredicateVariables(expression.operand, variables);

            return;
        }

        if (expression instanceof OutputModelObjects.PredicateBinaryExpression) {
            this.collectPredicateVariables(expression.left, variables);
            this.collectPredicateVariables(expression.right, variables);

            return;
        }

        if (expression instanceof OutputModelObjects.PredicateNumberLiteral ||
            expression instanceof OutputModelObjects.PredicateBooleanLiteral ||
            expression instanceof OutputModelObjects.PrecedencePredicate) {
            return;
        }

        throw new Error("Unknown predicate expression node.");
    }

    private renderPredicateMessageTemplate(template: string, nameExpression: string): string {
        const chunks = template.split(PredicateGeneratorBase.predicateNamePlaceholder);
        if (chunks.length === 1) {
            return this.getTargetStringLiteralFromString(template);
        }

        const parts: string[] = [];
        for (let i = 0; i < chunks.length; i++) {
            if (chunks[i] !== "") {
                parts.push(this.getTargetStringLiteralFromString(chunks[i]));
            }
            if (i < chunks.length - 1) {
                parts.push(nameExpression);
            }
        }

        if (parts.length === 1) {
            return parts[0];
        }

        return this.renderPredicateMessageConcatenation(parts);
    }
}
