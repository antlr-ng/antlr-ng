/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { GeneratorBase, type IRenderTestFileParameters, OutputModelObjects } from "@antlr-ng/antlr-ng";

type PredicateAssignment =
    | { kind: "variable"; variable: OutputModelObjects.PredicateVariableRef; }
    | { kind: "function"; call: OutputModelObjects.PredicateFunctionCall; };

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

    /**
     * Throws an error for targets whose test driver cannot fill predicate contexts yet.
     *
     * @param predicateContext The predicate context entries given for the test driver.
     */
    protected rejectTestPredicateContext(predicateContext: IRenderTestFileParameters["predicateContext"]): void {
        if (predicateContext !== undefined) {
            throw new Error(`The ${this.language} test driver does not support predicate contexts yet.`);
        }
    }

    protected getPredicateExpressionType(expression: OutputModelObjects.PredicateExpressionNode):
    OutputModelObjects.PredicateType {
        if (expression instanceof OutputModelObjects.PredicateNumberLiteral) {
            return "number";
        }

        if (expression instanceof OutputModelObjects.PredicateBooleanLiteral) {
            return "boolean";
        }

        if (expression instanceof OutputModelObjects.PredicateTextLiteral) {
            return "text";
        }

        if (expression instanceof OutputModelObjects.PredicateVariableRef ||
            expression instanceof OutputModelObjects.PredicateFunctionCall) {
            return expression.type;
        }

        if (expression instanceof OutputModelObjects.PredicateUnaryExpression) {
            return expression.operator === "minus" ? "number" : "boolean";
        }

        if (expression instanceof OutputModelObjects.PredicateBinaryExpression) {
            switch (expression.operator) {
                case "add":
                case "subtract":
                case "multiply":
                case "divide": {
                    return "number";
                }

                default: {
                    return "boolean";
                }
            }
        }

        return "boolean";
    }

    /**
     * Renders the local snapshots of all variables and functions referenced by the given expression.
     *
     * @param expression The predicate expression to scan for references.
     *
     * @returns The rendered assignment statements in order of first use.
     */
    protected renderPredicateVariableAssignments(expression: OutputModelObjects.PredicateExpressionNode): string[] {
        const assignments = new Array<PredicateAssignment>();
        this.collectPredicateSymbols(expression, assignments, new Set<string>());

        return assignments.map((assignment) => {
            if (assignment.kind === "variable") {
                return this.renderPredicateVariableValidation(assignment.variable);
            }

            return this.renderPredicateFunctionValidation(assignment.call);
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

        if (expression instanceof OutputModelObjects.PredicateTextLiteral) {
            return this.renderPredicateTextLiteral(expression.value);
        }

        if (expression instanceof OutputModelObjects.PredicateVariableRef) {
            return this.renderPredicateVariableReference(expression);
        }

        if (expression instanceof OutputModelObjects.PredicateFunctionCall) {
            const argumentsList = expression.arguments.map((argument) => {
                return this.renderPredicateExpression(argument);
            });

            return this.renderPredicateFunctionCall(expression, argumentsList);
        }

        if (expression instanceof OutputModelObjects.PredicateUnaryExpression) {
            return `(${this.renderPredicateUnaryOperator(expression.operator)}` +
                `${this.renderPredicateExpression(expression.operand)})`;
        }

        if (expression instanceof OutputModelObjects.PredicateBinaryExpression) {
            const left = this.renderPredicateExpression(expression.left);
            const right = this.renderPredicateExpression(expression.right);

            if (expression.operator === "textEqual" || expression.operator === "textNotEqual") {
                return this.renderPredicateTextEquality(left, right, expression.operator === "textEqual");
            }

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

    protected renderPredicateMissingFunctionMessage(nameExpression: string): string {
        const template = this.predicateMissingFunctionMessage(PredicateGeneratorBase.predicateNamePlaceholder);

        return this.renderPredicateMessageTemplate(template, nameExpression);
    }

    protected renderPredicateTypeMismatchMessage(type: OutputModelObjects.PredicateType,
        nameExpression: string): string {
        const template = this.predicateTypeMismatchMessage(PredicateGeneratorBase.predicateNamePlaceholder, type);

        return this.renderPredicateMessageTemplate(template, nameExpression);
    }

    protected renderPredicateFunctionReturnTypeMessage(type: OutputModelObjects.PredicateType,
        nameExpression: string): string {
        const template = this.predicateFunctionReturnTypeMessage(
            PredicateGeneratorBase.predicateNamePlaceholder, type);

        return this.renderPredicateMessageTemplate(template, nameExpression);
    }

    protected renderPredicateTextLiteral(value: string): string {
        return this.getTargetStringLiteralFromString(value);
    }

    protected renderPredicateTextEquality(left: string, right: string, equal: boolean): string {
        const operator = equal ? "equal" : "notEqual";

        return `(${left} ${this.renderPredicateBinaryOperator(operator)} ${right})`;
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

    protected abstract renderPredicateFunctionValidation(call: OutputModelObjects.PredicateFunctionCall): string;

    /**
     * Renders the type of a function field in the generated predicate context.
     *
     * @param functionInfo The function model.
     *
     * @returns The target language type of the function.
     */
    protected abstract renderPredicateFunctionType(functionInfo: OutputModelObjects.PredicateFunction): string;

    /**
     * Renders a call to a predicate function.
     *
     * @param call The call model.
     * @param argumentsList The rendered argument expressions.
     *
     * @returns The rendered target expression.
     */
    protected abstract renderPredicateFunctionCall(call: OutputModelObjects.PredicateFunctionCall,
        argumentsList: string[]): string;

    protected abstract renderPredicateDivision(left: string, right: string): string;

    private collectPredicateSymbols(expression: OutputModelObjects.PredicateExpressionNode,
        assignments: PredicateAssignment[], seen: Set<string>): void {
        if (expression instanceof OutputModelObjects.PredicateVariableRef) {
            const key = `variable:${expression.name}`;
            if (!seen.has(key)) {
                seen.add(key);
                assignments.push({ kind: "variable", variable: expression });
            }

            return;
        }

        if (expression instanceof OutputModelObjects.PredicateFunctionCall) {
            const key = `function:${expression.name}`;
            if (!seen.has(key)) {
                seen.add(key);
                assignments.push({ kind: "function", call: expression });
            }

            for (const argument of expression.arguments) {
                this.collectPredicateSymbols(argument, assignments, seen);
            }

            return;
        }

        if (expression instanceof OutputModelObjects.PredicateUnaryExpression) {
            this.collectPredicateSymbols(expression.operand, assignments, seen);

            return;
        }

        if (expression instanceof OutputModelObjects.PredicateBinaryExpression) {
            this.collectPredicateSymbols(expression.left, assignments, seen);
            this.collectPredicateSymbols(expression.right, assignments, seen);

            return;
        }

        if (expression instanceof OutputModelObjects.PredicateNumberLiteral ||
            expression instanceof OutputModelObjects.PredicateBooleanLiteral ||
            expression instanceof OutputModelObjects.PredicateTextLiteral ||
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
