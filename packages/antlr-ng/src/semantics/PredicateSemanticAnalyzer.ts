/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ANTLRv4Parser } from "../generated/ANTLRv4Parser.js";
import { PredicateExpressionIsland } from "../analysis/PredicateExpressionIsland.js";
import { PredicateBooleanLiteral } from "../analysis/PredicateBooleanLiteral.js";
import { PredicateBinaryExpression } from "../analysis/PredicateBinaryExpression.js";
import type {
    IPredicateExpressionPosition, PredicateBinaryOperator, PredicateType
} from "../analysis/PredicateExpression.js";
import type { PredicateExpressionNode } from "../analysis/PredicateExpressionNode.js";
import { PredicateFunctionCall } from "../analysis/PredicateFunctionCall.js";
import { PredicateNumberLiteral } from "../analysis/PredicateNumberLiteral.js";
import { PredicateTextLiteral } from "../analysis/PredicateTextLiteral.js";
import { PredicateUnaryExpression } from "../analysis/PredicateUnaryExpression.js";
import { PredicateVariableRef } from "../analysis/PredicateVariableRef.js";
import { IssueCode } from "../tool/Issues.js";
import type { Grammar } from "../tool/Grammar.js";
import { PredAST } from "../tool/ast/PredAST.js";
import { PrecedencePredicateAST } from "../tool/ast/PrecedencePredicateAST.js";
import type {
    IPredicateExpressionInfo, IPredicateFunctionInfo, IPredicateSemanticInfo
} from "./IPredicateSemanticInfo.js";

const allPredicateTypes: ReadonlySet<PredicateType> = new Set<PredicateType>(["number", "boolean", "text"]);
const booleanPredicateTypes: ReadonlySet<PredicateType> = new Set<PredicateType>(["boolean"]);
const numberPredicateTypes: ReadonlySet<PredicateType> = new Set<PredicateType>(["number"]);
const textPredicateTypes: ReadonlySet<PredicateType> = new Set<PredicateType>(["text"]);
const equalityPredicateTypes: ReadonlySet<PredicateType> = new Set<PredicateType>(["number", "text"]);

/** A set of allowed predicate types, connected to other classes by unification. */
interface ITypeClass {
    parent?: ITypeClass;
    allowed: Set<PredicateType>;
}

/** A recorded use of a predicate symbol in the analyzed expressions. */
interface IPredicateTypeUse {
    kind: "variable" | "functionReturn" | "functionParameter";
    name: string;
    parameterIndex?: number;
    allowed?: ReadonlySet<PredicateType>;
    node: PredicateExpressionNode;
    position: IPredicateExpressionPosition;
    equalitySibling?: PredicateExpressionNode;
    typeClass: ITypeClass;
    fileName: string;
}

/** The inference state of a predicate function. */
interface IPredicateFunctionState {
    name: string;
    arity: number;
    returnClass: ITypeClass;
    parameterClasses: ITypeClass[];
}

/** A diagnostic which is reported when the validation walk reaches a node. */
interface IPendingDiagnostic {
    code: IssueCode;
    arg?: unknown;
    arg2?: unknown;
    arg3?: unknown;
}

/** A parsed predicate expression with the grammar file it belongs to. */
interface IParsedPredicate {
    expression: PredicateExpressionNode;
    fileName: string;
}

type ResolvedPredicateType =
    | { kind: "type"; type: PredicateType; }
    | { kind: "unresolved"; }
    | { kind: "conflict"; };

/** Parses and type-checks all predicate expressions in a grammar. */
export class PredicateSemanticAnalyzer {
    private readonly expressions = new Map<PredAST, IPredicateExpressionInfo>();
    private readonly variables = new Map<string, PredicateType>();
    private readonly functions = new Map<string, IPredicateFunctionInfo>();
    private readonly parsedPredicates = new Array<IParsedPredicate>();
    private readonly variableClasses = new Map<string, ITypeClass>();
    private readonly functionStates = new Map<string, IPredicateFunctionState>();
    private readonly nodeClasses = new Map<PredicateExpressionNode, ITypeClass>();
    private readonly nodeFileNames = new Map<PredicateExpressionNode, string>();
    private readonly uses = new Array<IPredicateTypeUse>();
    private readonly equalityNodes = new Array<PredicateBinaryExpression>();
    private readonly pendingDiagnostics = new Map<PredicateExpressionNode, IPendingDiagnostic[]>();
    private readonly reportedVariables = new Set<string>();
    private readonly reportedFunctions = new Set<string>();
    private readonly reportedNameConflicts = new Set<string>();
    private readonly nameKinds = new Map<string, "variable" | "function">();

    public constructor(private readonly g: Grammar) {
    }

    /**
     * Analyzes all user predicates in the grammar.
     *
     * @returns The parsed expressions and the inferred variables and functions of this recognizer scope.
     */
    public process(): IPredicateSemanticInfo {
        const predicates = this.g.ast.getNodesWithType(ANTLRv4Parser.SEMPRED);
        for (const predicate of predicates) {
            if (!(predicate instanceof PredAST) || predicate instanceof PrecedencePredicateAST) {
                continue;
            }

            this.processPredicate(predicate);
        }

        for (const parsed of this.parsedPredicates) {
            this.constrainExpression(parsed.expression, booleanPredicateTypes, parsed.fileName);
        }

        this.resolveEqualityOperands();
        this.collectConflictDiagnostics();
        this.resolveSymbols();
        this.validatePredicates();

        return { expressions: this.expressions, variables: this.variables, functions: this.functions };
    }

    private static binaryResultType(operator: PredicateBinaryOperator): PredicateType {
        switch (operator) {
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

    private static typeSet(type: PredicateType): ReadonlySet<PredicateType> {
        switch (type) {
            case "number": {
                return numberPredicateTypes;
            }

            case "boolean": {
                return booleanPredicateTypes;
            }

            default: {
                return textPredicateTypes;
            }
        }
    }

    private processPredicate(predicate: PredAST): void {
        const fileName = predicate.g.fileName;

        const predicateText = predicate.getText();
        const expressionText = predicateText.substring(1, predicateText.length - 2);
        const start: IPredicateExpressionPosition = {
            line: predicate.token?.line ?? 1,
            column: (predicate.token?.column ?? 0) + 1,
        };

        const result = PredicateExpressionIsland.parse(expressionText, start);
        if (result.errors.length > 0) {
            for (const error of result.errors) {
                const arg = error.code === IssueCode.PredicateExpressionSyntaxError ? error.message : undefined;
                this.g.tool.errorManager.grammarError(error.code, fileName, {
                    line: error.line, column: error.column,
                }, arg);
            }

            return;
        }

        if (result.expression === undefined) {
            return;
        }

        this.expressions.set(predicate, {
            expression: result.expression,
            type: "boolean",
            operatorStyle: result.operatorStyle,
        });
        this.parsedPredicates.push({ expression: result.expression, fileName });
    }

    private createTypeClass(): ITypeClass {
        return { allowed: new Set(allPredicateTypes) };
    }

    private findClass(typeClass: ITypeClass): ITypeClass {
        let root = typeClass;
        while (root.parent !== undefined) {
            root = root.parent;
        }

        let current = typeClass;
        while (current.parent !== undefined) {
            const next = current.parent;
            current.parent = root;
            current = next;
        }

        return root;
    }

    private restrictClass(typeClass: ITypeClass, allowed: ReadonlySet<PredicateType>): void {
        const root = this.findClass(typeClass);
        for (const type of [...root.allowed]) {
            if (!allowed.has(type)) {
                root.allowed.delete(type);
            }
        }
    }

    private unifyClasses(left: ITypeClass, right: ITypeClass): void {
        const leftRoot = this.findClass(left);
        const rightRoot = this.findClass(right);
        if (leftRoot === rightRoot) {
            return;
        }

        rightRoot.parent = leftRoot;
        for (const type of [...leftRoot.allowed]) {
            if (!rightRoot.allowed.has(type)) {
                leftRoot.allowed.delete(type);
            }
        }
    }

    private getVariableClass(name: string): ITypeClass {
        let typeClass = this.variableClasses.get(name);
        if (typeClass === undefined) {
            typeClass = this.createTypeClass();
            this.variableClasses.set(name, typeClass);
        }

        return typeClass;
    }

    private restrictNodeClass(node: PredicateExpressionNode,
        allowed: ReadonlySet<PredicateType>): ITypeClass {
        let typeClass = this.nodeClasses.get(node);
        if (typeClass === undefined) {
            typeClass = this.createTypeClass();
            this.nodeClasses.set(node, typeClass);
        }

        this.restrictClass(typeClass, allowed);

        return typeClass;
    }

    private constrainExpression(node: PredicateExpressionNode, expected: ReadonlySet<PredicateType> | undefined,
        fileName: string, equalitySibling?: PredicateExpressionNode): void {
        this.nodeFileNames.set(node, fileName);

        if (node instanceof PredicateNumberLiteral) {
            this.restrictNodeClass(node, numberPredicateTypes);
            if (expected !== undefined) {
                this.restrictNodeClass(node, expected);
            }

            return;
        }

        if (node instanceof PredicateBooleanLiteral) {
            this.restrictNodeClass(node, booleanPredicateTypes);
            if (expected !== undefined) {
                this.restrictNodeClass(node, expected);
            }

            return;
        }

        if (node instanceof PredicateTextLiteral) {
            this.restrictNodeClass(node, textPredicateTypes);
            if (expected !== undefined) {
                this.restrictNodeClass(node, expected);
            }

            return;
        }

        if (node instanceof PredicateVariableRef) {
            const typeClass = this.getVariableClass(node.name);
            this.nodeClasses.set(node, typeClass);
            if (expected !== undefined) {
                this.restrictClass(typeClass, expected);
            }

            this.uses.push({
                kind: "variable", name: node.name, allowed: expected, node, position: node.position,
                equalitySibling, typeClass, fileName,
            });

            return;
        }

        if (node instanceof PredicateFunctionCall) {
            this.constrainFunctionCall(node, expected, fileName, equalitySibling);

            return;
        }

        const typeClass = this.createTypeClass();
        this.nodeClasses.set(node, typeClass);

        if (node instanceof PredicateUnaryExpression) {
            const operandTypes = node.operator === "minus" ? numberPredicateTypes : booleanPredicateTypes;
            this.restrictClass(typeClass, operandTypes);
            if (expected !== undefined) {
                this.restrictClass(typeClass, expected);
            }
            this.constrainExpression(node.operand, operandTypes, fileName);

            return;
        }

        if (!(node instanceof PredicateBinaryExpression)) {
            throw new Error("Unexpected predicate expression node");
        }

        const resultType = PredicateSemanticAnalyzer.binaryResultType(node.operator);
        this.restrictClass(typeClass, PredicateSemanticAnalyzer.typeSet(resultType));
        if (expected !== undefined) {
            this.restrictClass(typeClass, expected);
        }

        if (node.operator === "and" || node.operator === "or") {
            this.constrainExpression(node.left, booleanPredicateTypes, fileName);
            this.constrainExpression(node.right, booleanPredicateTypes, fileName);

            return;
        }

        if (node.operator === "equal" || node.operator === "notEqual") {
            this.constrainExpression(node.left, equalityPredicateTypes, fileName, node.right);
            this.constrainExpression(node.right, equalityPredicateTypes, fileName, node.left);
            const leftClass = this.nodeClasses.get(node.left);
            const rightClass = this.nodeClasses.get(node.right);
            if (leftClass !== undefined && rightClass !== undefined) {
                this.unifyClasses(leftClass, rightClass);
            }
            this.equalityNodes.push(node);

            return;
        }

        if (node.operator === "less" || node.operator === "lessEqual" || node.operator === "greater"
            || node.operator === "greaterEqual") {
            this.constrainExpression(node.left, numberPredicateTypes, fileName);
            this.constrainExpression(node.right, numberPredicateTypes, fileName);

            return;
        }

        this.constrainExpression(node.left, numberPredicateTypes, fileName);
        this.constrainExpression(node.right, numberPredicateTypes, fileName);
    }

    private constrainFunctionCall(node: PredicateFunctionCall, expected: ReadonlySet<PredicateType> | undefined,
        fileName: string, equalitySibling?: PredicateExpressionNode): void {
        let state = this.functionStates.get(node.name);
        if (state === undefined) {
            state = {
                name: node.name,
                arity: node.arguments.length,
                returnClass: this.createTypeClass(),
                parameterClasses: node.arguments.map(() => {
                    return this.createTypeClass();
                }),
            };
            this.functionStates.set(node.name, state);
        }

        const returnClass = state.returnClass;
        this.nodeClasses.set(node, returnClass);
        if (expected !== undefined) {
            this.restrictClass(returnClass, expected);
        }

        this.uses.push({
            kind: "functionReturn", name: node.name, allowed: expected, node, position: node.position,
            equalitySibling, typeClass: returnClass, fileName,
        });

        const arityMatches = node.arguments.length === state.arity;
        for (let i = 0; i < node.arguments.length; i++) {
            const argument = node.arguments[i];
            this.constrainExpression(argument, undefined, fileName);
            if (!arityMatches) {
                continue;
            }

            const argumentClass = this.nodeClasses.get(argument);
            const parameterClass = state.parameterClasses[i];
            if (argumentClass !== undefined) {
                this.unifyClasses(argumentClass, parameterClass);
            }
            this.uses.push({
                kind: "functionParameter", name: node.name, parameterIndex: i, node: argument,
                position: argument.position, typeClass: parameterClass, fileName,
            });
        }
    }

    private resolvedTypeOfClass(typeClass: ITypeClass): ResolvedPredicateType {
        const allowed = this.findClass(typeClass).allowed;
        if (allowed.size === 0) {
            return { kind: "conflict" };
        }

        if (allowed.size === 1) {
            return { kind: "type", type: [...allowed][0] };
        }

        if (allowed.size === 2 && allowed.has("number") && allowed.has("text")) {
            return { kind: "type", type: "number" };
        }

        return { kind: "unresolved" };
    }

    private resolveEqualityOperands(): void {
        for (const node of this.equalityNodes) {
            const leftClass = this.nodeClasses.get(node.left);
            if (leftClass === undefined) {
                continue;
            }

            const resolved = this.resolvedTypeOfClass(leftClass);
            if (resolved.kind === "type" && resolved.type !== "boolean") {
                node.operandType = resolved.type;
            }
        }
    }

    private resolveSymbols(): void {
        for (const [name, typeClass] of this.variableClasses) {
            const resolved = this.resolvedTypeOfClass(typeClass);
            if (resolved.kind === "type") {
                this.variables.set(name, resolved.type);
            }
        }

        for (const [name, state] of this.functionStates) {
            const returnResolved = this.resolvedTypeOfClass(state.returnClass);
            if (returnResolved.kind !== "type") {
                continue;
            }

            const parameters = new Array<PredicateType>();
            let allResolved = true;
            for (const parameterClass of state.parameterClasses) {
                const resolved = this.resolvedTypeOfClass(parameterClass);
                if (resolved.kind !== "type") {
                    allResolved = false;
                    break;
                }
                parameters.push(resolved.type);
            }

            if (allResolved) {
                this.functions.set(name, { parameters, returnType: returnResolved.type });
            }
        }
    }

    private collectConflictDiagnostics(): void {
        const usesByClass = new Map<ITypeClass, IPredicateTypeUse[]>();
        for (const use of this.uses) {
            const root = this.findClass(use.typeClass);
            if (root.allowed.size > 0) {
                continue;
            }

            let list = usesByClass.get(root);
            if (list === undefined) {
                list = [];
                usesByClass.set(root, list);
            }
            list.push(use);
        }

        for (const [root, uses] of usesByClass) {
            this.collectSymbolConflictDiagnostics(root, uses);
        }

        for (const node of this.equalityNodes) {
            const leftClass = this.nodeClasses.get(node.left);
            if (leftClass === undefined || this.findClass(leftClass).allowed.size > 0) {
                continue;
            }

            this.collectEqualityConflictDiagnostics(node);
        }
    }

    private collectSymbolConflictDiagnostics(root: ITypeClass, uses: IPredicateTypeUse[]): void {
        const groups = new Map<string, IPredicateTypeUse[]>();
        for (const use of uses) {
            const key = `${use.kind}:${use.name}:${use.parameterIndex ?? -1}`;
            let group = groups.get(key);
            if (group === undefined) {
                group = [];
                groups.set(key, group);
            }
            group.push(use);
        }

        for (const group of groups.values()) {
            this.collectGroupConflictDiagnostics(root, group);
        }
    }

    private collectGroupConflictDiagnostics(root: ITypeClass, groupUses: IPredicateTypeUse[]): void {
        let establishedType: PredicateType | undefined;
        for (const use of groupUses) {
            const isEqualityOperand = use.equalitySibling !== undefined;
            let type: PredicateType | undefined;
            if (use.kind === "functionParameter") {
                type = this.effectiveNodeType(use.node, root);
            } else if (isEqualityOperand) {
                type = this.effectiveNodeType(use.equalitySibling, root)
                    ?? this.singletonGroupType(groupUses);
            } else if (use.allowed?.size === 1) {
                type = [...use.allowed][0];
            } else {
                type = this.singletonGroupType(groupUses);
            }

            if (type === undefined) {
                continue;
            }

            if (isEqualityOperand && type === "boolean") {
                this.addPendingDiagnostic(use.node, {
                    code: IssueCode.PredicateTypeMismatch, arg: "number or text", arg2: "boolean",
                });
                establishedType ??= "boolean";

                continue;
            }

            if (establishedType === undefined) {
                establishedType = type;

                continue;
            }

            if (establishedType === type) {
                continue;
            }

            if (isEqualityOperand && establishedType === "boolean") {
                this.addPendingDiagnostic(use.node, {
                    code: IssueCode.PredicateTypeMismatch, arg: "number or text", arg2: "boolean",
                });
            } else {
                this.addSymbolConflictDiagnostic(use, establishedType, type);
            }

            break;
        }
    }

    private addSymbolConflictDiagnostic(use: IPredicateTypeUse, establishedType: PredicateType,
        usedType: PredicateType): void {
        switch (use.kind) {
            case "variable": {
                this.addPendingDiagnostic(use.node, {
                    code: IssueCode.PredicateTypeConflict, arg: use.name, arg2: establishedType, arg3: usedType,
                });

                break;
            }

            case "functionReturn": {
                this.addPendingDiagnostic(use.node, {
                    code: IssueCode.PredicateFunctionReturnTypeConflict, arg: use.name, arg2: establishedType,
                    arg3: usedType,
                });

                break;
            }

            default: {
                const parameter = `${use.name} parameter ${(use.parameterIndex ?? 0) + 1}`;
                this.addPendingDiagnostic(use.node, {
                    code: IssueCode.PredicateFunctionParameterTypeConflict, arg: parameter,
                    arg2: establishedType, arg3: usedType,
                });

                break;
            }
        }
    }

    private collectEqualityConflictDiagnostics(node: PredicateBinaryExpression): void {
        const leftType = this.structuralOperandType(node.left);
        const rightType = this.structuralOperandType(node.right);

        if (leftType === "boolean") {
            this.addPendingDiagnostic(node.left, {
                code: IssueCode.PredicateTypeMismatch, arg: "number or text", arg2: "boolean",
            });
        }

        if (rightType === "boolean") {
            this.addPendingDiagnostic(node.right, {
                code: IssueCode.PredicateTypeMismatch, arg: "number or text", arg2: "boolean",
            });
        }

        if (leftType !== undefined && rightType !== undefined && leftType !== rightType
            && leftType !== "boolean" && rightType !== "boolean") {
            this.addPendingDiagnostic(node.right, {
                code: IssueCode.PredicateTypeMismatch, arg: leftType, arg2: rightType,
            });
        }
    }

    private structuralOperandType(node: PredicateExpressionNode): PredicateType | undefined {
        if (node instanceof PredicateNumberLiteral) {
            return "number";
        }

        if (node instanceof PredicateBooleanLiteral) {
            return "boolean";
        }

        if (node instanceof PredicateTextLiteral) {
            return "text";
        }

        if (node instanceof PredicateUnaryExpression) {
            return node.operator === "minus" ? "number" : "boolean";
        }

        if (node instanceof PredicateBinaryExpression) {
            return PredicateSemanticAnalyzer.binaryResultType(node.operator);
        }

        return undefined;
    }

    private effectiveNodeType(node: PredicateExpressionNode | undefined,
        root: ITypeClass): PredicateType | undefined {
        if (node === undefined) {
            return undefined;
        }

        if (node instanceof PredicateNumberLiteral) {
            return "number";
        }

        if (node instanceof PredicateBooleanLiteral) {
            return "boolean";
        }

        if (node instanceof PredicateTextLiteral) {
            return "text";
        }

        if (node instanceof PredicateUnaryExpression) {
            return node.operator === "minus" ? "number" : "boolean";
        }

        if (node instanceof PredicateBinaryExpression) {
            return PredicateSemanticAnalyzer.binaryResultType(node.operator);
        }

        if (node instanceof PredicateVariableRef) {
            return this.symbolTypeInClass("variable", node.name, root);
        }

        if (node instanceof PredicateFunctionCall) {
            return this.symbolTypeInClass("functionReturn", node.name, root);
        }

        return undefined;
    }

    private symbolTypeInClass(kind: "variable" | "functionReturn", name: string,
        root: ITypeClass): PredicateType | undefined {
        const types = new Set<PredicateType>();
        for (const use of this.uses) {
            if (use.kind !== kind || use.name !== name || use.allowed?.size !== 1) {
                continue;
            }

            if (this.findClass(use.typeClass) !== root) {
                continue;
            }

            types.add([...use.allowed][0]);
        }

        return types.size === 1 ? [...types][0] : undefined;
    }

    private singletonGroupType(groupUses: IPredicateTypeUse[]): PredicateType | undefined {
        const types = new Set<PredicateType>();
        for (const use of groupUses) {
            if (use.allowed?.size === 1) {
                types.add([...use.allowed][0]);
            }
        }

        return types.size === 1 ? [...types][0] : undefined;
    }

    private addPendingDiagnostic(node: PredicateExpressionNode, diagnostic: IPendingDiagnostic): void {
        let list = this.pendingDiagnostics.get(node);
        if (list === undefined) {
            list = [];
            this.pendingDiagnostics.set(node, list);
        }
        list.push(diagnostic);
    }

    private reportPendingDiagnostics(node: PredicateExpressionNode): void {
        const list = this.pendingDiagnostics.get(node);
        if (list === undefined) {
            return;
        }

        const fileName = this.nodeFileNames.get(node) ?? "";
        for (const diagnostic of list) {
            this.g.tool.errorManager.grammarError(diagnostic.code, fileName, node.position,
                diagnostic.arg, diagnostic.arg2, diagnostic.arg3);
        }
    }

    private validatePredicates(): void {
        for (const parsed of this.parsedPredicates) {
            this.validateExpression(parsed.expression, booleanPredicateTypes, "boolean", parsed.fileName);
        }
    }

    private validateExpression(node: PredicateExpressionNode, expected: ReadonlySet<PredicateType>, label: string,
        fileName: string): void {
        this.reportPendingDiagnostics(node);

        if (node instanceof PredicateNumberLiteral) {
            this.checkNodeType(node, "number", expected, label, fileName);

            return;
        }

        if (node instanceof PredicateBooleanLiteral) {
            this.checkNodeType(node, "boolean", expected, label, fileName);

            return;
        }

        if (node instanceof PredicateTextLiteral) {
            this.checkNodeType(node, "text", expected, label, fileName);

            return;
        }

        if (node instanceof PredicateVariableRef) {
            this.validateNameKind(node, "variable", fileName);
            const typeClass = this.variableClasses.get(node.name);
            if (typeClass !== undefined) {
                const resolved = this.resolvedTypeOfClass(typeClass);
                if (resolved.kind === "unresolved" && !this.reportedVariables.has(node.name)) {
                    this.reportedVariables.add(node.name);
                    this.g.tool.errorManager.grammarError(IssueCode.PredicateVariableTypeUnresolved, fileName,
                        node.position, node.name);
                }
            }

            return;
        }

        if (node instanceof PredicateFunctionCall) {
            this.validateFunctionCall(node, fileName);

            return;
        }

        if (node instanceof PredicateUnaryExpression) {
            const actual: PredicateType = node.operator === "minus" ? "number" : "boolean";
            this.checkNodeType(node, actual, expected, label, fileName);
            this.validateExpression(node.operand, PredicateSemanticAnalyzer.typeSet(actual), actual, fileName);

            return;
        }

        if (!(node instanceof PredicateBinaryExpression)) {
            throw new Error("Unexpected predicate expression node");
        }

        const actual = PredicateSemanticAnalyzer.binaryResultType(node.operator);
        this.checkNodeType(node, actual, expected, label, fileName);

        if (node.operator === "and" || node.operator === "or") {
            this.validateExpression(node.left, booleanPredicateTypes, "boolean", fileName);
            this.validateExpression(node.right, booleanPredicateTypes, "boolean", fileName);

            return;
        }

        if (node.operator === "equal" || node.operator === "notEqual") {
            const leftClass = this.nodeClasses.get(node.left);
            const resolved = leftClass === undefined ? undefined : this.resolvedTypeOfClass(leftClass);
            if (resolved?.kind === "type") {
                const operandTypes = PredicateSemanticAnalyzer.typeSet(resolved.type);
                this.validateExpression(node.left, operandTypes, resolved.type, fileName);
                this.validateExpression(node.right, operandTypes, resolved.type, fileName);
            } else {
                this.validateExpression(node.left, allPredicateTypes, "", fileName);
                this.validateExpression(node.right, allPredicateTypes, "", fileName);
            }

            return;
        }

        this.validateExpression(node.left, numberPredicateTypes, "number", fileName);
        this.validateExpression(node.right, numberPredicateTypes, "number", fileName);
    }

    private validateFunctionCall(node: PredicateFunctionCall, fileName: string): void {
        this.validateNameKind(node, "function", fileName);

        const state = this.functionStates.get(node.name);
        if (state === undefined) {
            return;
        }

        if (node.arguments.length !== state.arity) {
            this.g.tool.errorManager.grammarError(IssueCode.PredicateFunctionArityMismatch, fileName, node.position,
                node.name, node.arguments.length, state.arity);
        }

        const resolvedReturn = this.resolvedTypeOfClass(state.returnClass);
        if (resolvedReturn.kind === "unresolved" && !this.reportedFunctions.has(node.name)) {
            this.reportedFunctions.add(node.name);
            this.g.tool.errorManager.grammarError(IssueCode.PredicateFunctionReturnTypeUnresolved, fileName,
                node.position, node.name);
        }

        const arityMatches = node.arguments.length === state.arity;
        for (let i = 0; i < node.arguments.length; i++) {
            const argument = node.arguments[i];
            if (!arityMatches) {
                this.validateExpression(argument, allPredicateTypes, "", fileName);

                continue;
            }

            const parameterResolved = this.resolvedTypeOfClass(state.parameterClasses[i]);
            if (parameterResolved.kind === "type") {
                this.validateExpression(argument, PredicateSemanticAnalyzer.typeSet(parameterResolved.type),
                    parameterResolved.type, fileName);
            } else {
                this.validateExpression(argument, allPredicateTypes, "", fileName);
            }
        }
    }

    private validateNameKind(node: PredicateVariableRef | PredicateFunctionCall, kind: "variable" | "function",
        fileName: string): void {
        const existing = this.nameKinds.get(node.name);
        if (existing === undefined) {
            this.nameKinds.set(node.name, kind);

            return;
        }

        if (existing !== kind && !this.reportedNameConflicts.has(node.name)) {
            this.reportedNameConflicts.add(node.name);
            this.g.tool.errorManager.grammarError(IssueCode.PredicateNameConflict, fileName, node.position,
                node.name);
        }
    }

    private checkNodeType(node: PredicateExpressionNode, actual: PredicateType,
        expected: ReadonlySet<PredicateType>, label: string, fileName: string): void {
        if (!expected.has(actual)) {
            this.g.tool.errorManager.grammarError(IssueCode.PredicateTypeMismatch, fileName, node.position,
                label, actual);
        }
    }
}
