/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import ts from "typescript";
import { describe, expect, it } from "vitest";

import type { ITargetGenerator } from "@antlr-ng/antlr-ng";
import { CharStream, CommonTokenStream, type Lexer, type Parser } from "antlr4ng";

import { CppTargetGenerator } from "../../src/CppTargetGenerator.js";
import { CSharpTargetGenerator } from "../../src/CSharpTargetGenerator.js";
import { DartTargetGenerator } from "../../src/DartTargetGenerator.js";
import { GoTargetGenerator } from "../../src/GoTargetGenerator.js";
import { JavaTargetGenerator } from "../../src/JavaTargetGenerator.js";
import { PHPTargetGenerator } from "../../src/PHPTargetGenerator.js";
import { Python3TargetGenerator } from "../../src/Python3TargetGenerator.js";
import { SwiftTargetGenerator } from "../../src/SwiftTargetGenerator.js";
import { TypeScriptTargetGenerator } from "../../src/TypeScriptTargetGenerator.js";
import { generate } from "../support/CodeGenerationHelper.js";

interface ITargetExpectation {
    name: string;
    generator: ITargetGenerator;
    parser: string[];
    lexer: string[];
    helpers: string[];
    validationStatements: string[];
    expressionStatement: string;
    divisionExpressionStatement: string;
    keywordFields: [string, string];
    keywordStatements: [string, string];
    operatorExpressionStatement: string;
}

const targets: ITargetExpectation[] = [
    {
        name: "TypeScript",
        generator: new TypeScriptTargetGenerator(false),
        parser: [
            "export class TParserPredicateContext {",
            "public flag?: boolean;",
            "public count?: number;",
            "public predicateContext = new TParserPredicateContext();",
        ],
        lexer: [
            "export class LPredicateContext {",
            "public count?: number;",
            "public predicateContext = new LPredicateContext();",
        ],
        helpers: ["private predicateValue<T>(value: T | undefined, name: string): T", "private predicateDivide"],
        validationStatements: [
            `const predicate_flag = this.predicateValue(this.predicateContext.flag, "flag");`,
            `const predicate_count = this.predicateValue(this.predicateContext.count, "count");`,
        ],
        expressionStatement: `return ((!predicate_flag) || (predicate_count > 1));`,
        divisionExpressionStatement: `return ((this.predicateDivide(10, 2) === 5) && (!false));`,
        keywordFields: ["return_", "if_"],
        keywordStatements: [
            `const predicate_return = this.predicateValue(this.predicateContext.return_, "return");`,
            `const predicate_if = this.predicateValue(this.predicateContext.if_, "if");`,
        ],
        operatorExpressionStatement: `return ((((((!(((predicate_a + (predicate_b * 2)) - 3) >= 0)) || ` +
            `((this.predicateDivide(predicate_a, 2) < 1) && (predicate_a === predicate_b))) || ` +
            `(predicate_a !== predicate_b)) || (predicate_a <= predicate_b)) || (predicate_a > predicate_b)) || ` +
            `((-predicate_a) === 1));`,
    },
    {
        name: "Cpp",
        generator: new CppTargetGenerator(false),
        parser: [
            "struct TParserPredicateContext {",
            "std::optional<bool> flag;",
            "std::optional<int64_t> count;",
            "TParserPredicateContext predicateContext;",
        ],
        lexer: [
            "struct LPredicateContext {",
            "std::optional<int64_t> count;",
            "LPredicateContext predicateContext;",
        ],
        helpers: [
            "#include <optional>",
            "predicateValue(const std::optional<T>",
            "predicateDivide(int64_t left, int64_t right)",
            "throw std::runtime_error(",
        ],
        validationStatements: [
            `auto predicate_flag = predicateValue(this->predicateContext.flag, "flag");`,
            `auto predicate_count = predicateValue(this->predicateContext.count, "count");`,
        ],
        expressionStatement: `return ((!predicate_flag) || (predicate_count > 1));`,
        divisionExpressionStatement: `case 0: return ((predicateDivide(10, 2) == 5) && (!false));`,
        keywordFields: ["return_", "if_"],
        keywordStatements: [
            `auto predicate_return = predicateValue(this->predicateContext.return_, "return");`,
            `auto predicate_if = predicateValue(this->predicateContext.if_, "if");`,
        ],
        operatorExpressionStatement: `return ((((((!(((predicate_a + (predicate_b * 2)) - 3) >= 0)) || ` +
            `((predicateDivide(predicate_a, 2) < 1) && (predicate_a == predicate_b))) || ` +
            `(predicate_a != predicate_b)) || (predicate_a <= predicate_b)) || (predicate_a > predicate_b)) || ` +
            `((-predicate_a) == 1));`,
    },
    {
        name: "CSharp",
        generator: new CSharpTargetGenerator(false),
        parser: [
            "public class TParserPredicateContext",
            "public bool? flag;",
            "public long? count;",
            "public TParserPredicateContext PredicateContext = new TParserPredicateContext();",
        ],
        lexer: [
            "public class LPredicateContext",
            "public long? count;",
            "public LPredicateContext PredicateContext = new LPredicateContext();",
        ],
        helpers: [
            "private static long PredicateValue(long? value",
            "private static bool PredicateValue(bool? value",
            "private static long PredicateDivide(",
        ],
        validationStatements: [
            `var predicate_flag = PredicateValue(this.PredicateContext.flag, "flag");`,
            `var predicate_count = PredicateValue(this.PredicateContext.count, "count");`,
        ],
        expressionStatement: `return ((!predicate_flag) || (predicate_count > 1));`,
        divisionExpressionStatement: `case 0: return ((PredicateDivide(10, 2) == 5) && (!false));`,
        keywordFields: ["@return", "@if"],
        keywordStatements: [
            `var predicate_return = PredicateValue(this.PredicateContext.@return, "return");`,
            `var predicate_if = PredicateValue(this.PredicateContext.@if, "if");`,
        ],
        operatorExpressionStatement: `return ((((((!(((predicate_a + (predicate_b * 2)) - 3) >= 0)) || ` +
            `((PredicateDivide(predicate_a, 2) < 1) && (predicate_a == predicate_b))) || ` +
            `(predicate_a != predicate_b)) || (predicate_a <= predicate_b)) || (predicate_a > predicate_b)) || ` +
            `((-predicate_a) == 1));`,
    },
    {
        name: "Dart",
        generator: new DartTargetGenerator(false),
        parser: [
            "class TParserPredicateContext {",
            "bool? flag;",
            "num? count;",
            "TParserPredicateContext predicateContext = TParserPredicateContext();",
        ],
        lexer: [
            "class LPredicateContext {",
            "num? count;",
            "LPredicateContext predicateContext = LPredicateContext();",
        ],
        helpers: ["_predicateValue<T>(T? value", "_predicateDivide(num left", "throw StateError("],
        validationStatements: [
            `var predicate_flag = _predicateValue(this.predicateContext.flag, "flag");`,
            `var predicate_count = _predicateValue(this.predicateContext.count, "count");`,
        ],
        expressionStatement: `return ((!predicate_flag) || (predicate_count > 1));`,
        divisionExpressionStatement: `case 0: return ((_predicateDivide(10, 2) == 5) && (!false));`,
        keywordFields: ["return_", "if_"],
        keywordStatements: [
            `var predicate_return = _predicateValue(this.predicateContext.return_, "return");`,
            `var predicate_if = _predicateValue(this.predicateContext.if_, "if");`,
        ],
        operatorExpressionStatement: `return ((((((!(((predicate_a + (predicate_b * 2)) - 3) >= 0)) || ` +
            `((_predicateDivide(predicate_a, 2) < 1) && (predicate_a == predicate_b))) || ` +
            `(predicate_a != predicate_b)) || (predicate_a <= predicate_b)) || (predicate_a > predicate_b)) || ` +
            `((-predicate_a) == 1));`,
    },
    {
        name: "Go",
        generator: new GoTargetGenerator(false),
        parser: [
            "type TParserPredicateContext struct {",
            "Flag *bool",
            "Count *int64",
            "PredicateContext TParserPredicateContext",
        ],
        lexer: [
            "type LPredicateContext struct {",
            "Count *int64",
            "PredicateContext LPredicateContext",
        ],
        helpers: [
            "predicateNumberValue(value *int64",
            "predicateBooleanValue(value *bool",
            "predicateDivide(left, right int64",
            "panic(",
        ],
        validationStatements: [
            `predicate_flag := p.predicateBooleanValue(p.PredicateContext.Flag, "flag")`,
            `predicate_count := p.predicateNumberValue(p.PredicateContext.Count, "count")`,
        ],
        expressionStatement: `return ((!predicate_flag) || (predicate_count > 1))`,
        divisionExpressionStatement: `return ((p.predicateDivide(10, 2) == 5) && (!false))`,
        keywordFields: ["Return_", "If_"],
        keywordStatements: [
            `predicate_return := p.predicateBooleanValue(p.PredicateContext.Return_, "return")`,
            `predicate_if := p.predicateNumberValue(p.PredicateContext.If_, "if")`,
        ],
        operatorExpressionStatement: `return ((((((!(((predicate_a + (predicate_b * 2)) - 3) >= 0)) || ` +
            `((p.predicateDivide(predicate_a, 2) < 1) && (predicate_a == predicate_b))) || ` +
            `(predicate_a != predicate_b)) || (predicate_a <= predicate_b)) || (predicate_a > predicate_b)) || ` +
            `((-predicate_a) == 1))`,
    },
    {
        name: "Java",
        generator: new JavaTargetGenerator(false),
        parser: [
            "public static class TParserPredicateContext {",
            "public Boolean flag;",
            "public Long count;",
            "public TParserPredicateContext predicateContext = new TParserPredicateContext();",
        ],
        lexer: [
            "public static class LPredicateContext {",
            "public Long count;",
            "public LPredicateContext predicateContext = new LPredicateContext();",
        ],
        helpers: [
            "private static <T> T predicateValue",
            "private static long predicateDivide",
            "new IllegalStateException(",
            "new ArithmeticException(",
        ],
        validationStatements: [
            `boolean predicate_flag = predicateValue(this.predicateContext.flag, "flag");`,
            `long predicate_count = predicateValue(this.predicateContext.count, "count");`,
        ],
        expressionStatement: `return ((!predicate_flag) || (predicate_count > 1));`,
        divisionExpressionStatement: `return ((predicateDivide(10, 2) == 5) && (!false));`,
        keywordFields: ["return_", "if_"],
        keywordStatements: [
            `boolean predicate_return = predicateValue(this.predicateContext.return_, "return");`,
            `long predicate_if = predicateValue(this.predicateContext.if_, "if");`,
        ],
        operatorExpressionStatement: `return ((((((!(((predicate_a + (predicate_b * 2)) - 3) >= 0)) || ` +
            `((predicateDivide(predicate_a, 2) < 1) && (predicate_a == predicate_b))) || ` +
            `(predicate_a != predicate_b)) || (predicate_a <= predicate_b)) || (predicate_a > predicate_b)) || ` +
            `((-predicate_a) == 1));`,
    },
    {
        name: "PHP",
        generator: new PHPTargetGenerator(false),
        parser: [
            "final class TParserPredicateContext",
            "public ?bool $flag = null;",
            "public ?int $count = null;",
            "public TParserPredicateContext $predicateContext;",
        ],
        lexer: [
            "final class LPredicateContext",
            "public ?int $count = null;",
            "public LPredicateContext $predicateContext;",
        ],
        helpers: [
            "private function predicateValue(mixed $value",
            "private function predicateDivide(int|float $left",
            "\\RuntimeException(",
            "\\DivisionByZeroError(",
        ],
        validationStatements: [
            `$predicate_flag = $this->predicateValue($this->predicateContext->flag, "boolean", "flag");`,
            `$predicate_count = $this->predicateValue($this->predicateContext->count, "number", "count");`,
        ],
        expressionStatement: `return ((!$predicate_flag) || ($predicate_count > 1));`,
        divisionExpressionStatement: `return (($this->predicateDivide(10, 2) == 5) && (!false));`,
        keywordFields: ["$return_", "$if_"],
        keywordStatements: [
            `$predicate_return = $this->predicateValue($this->predicateContext->return_, "boolean", "return");`,
            `$predicate_if = $this->predicateValue($this->predicateContext->if_, "number", "if");`,
        ],
        operatorExpressionStatement: `return ((((((!((($predicate_a + ($predicate_b * 2)) - 3) >= 0)) || ` +
            `(($this->predicateDivide($predicate_a, 2) < 1) && ($predicate_a == $predicate_b))) || ` +
            `($predicate_a != $predicate_b)) || ($predicate_a <= $predicate_b)) || ($predicate_a > $predicate_b)) || ` +
            `((-$predicate_a) == 1));`,
    },
    {
        name: "Python3",
        generator: new Python3TargetGenerator(false),
        parser: [
            "class TParserPredicateContext:",
            "self.flag = None",
            "self.count = None",
            "self.predicateContext = TParserPredicateContext()",
        ],
        lexer: [
            "class LPredicateContext:",
            "self.count = None",
            "self.predicateContext = LPredicateContext()",
        ],
        helpers: [
            "def _predicate_value(self, value, expected, name):",
            "def _predicate_divide(self, left, right):",
            "isinstance(value, bool)",
            "raise ZeroDivisionError(",
        ],
        validationStatements: [
            `predicate_flag = self._predicate_value(self.predicateContext.flag, "boolean", "flag")`,
            `predicate_count = self._predicate_value(self.predicateContext.count, "number", "count")`,
        ],
        expressionStatement: `return ((not predicate_flag) or (predicate_count > 1))`,
        divisionExpressionStatement: `return ((self._predicate_divide(10, 2) == 5) and (not False))`,
        keywordFields: ["return_", "if_"],
        keywordStatements: [
            `predicate_return = self._predicate_value(self.predicateContext.return_, "boolean", "return")`,
            `predicate_if = self._predicate_value(self.predicateContext.if_, "number", "if")`,
        ],
        operatorExpressionStatement: `return ((((((not (((predicate_a + (predicate_b * 2)) - 3) >= 0)) or ` +
            `((self._predicate_divide(predicate_a, 2) < 1) and (predicate_a == predicate_b))) or ` +
            `(predicate_a != predicate_b)) or (predicate_a <= predicate_b)) or (predicate_a > predicate_b)) or ` +
            `((-predicate_a) == 1))`,
    },
    {
        name: "Swift",
        generator: new SwiftTargetGenerator(false),
        parser: [
            "public class TParserPredicateContext {",
            "public var flag: Bool?",
            "public var count: Int?",
            "public var predicateContext = TParserPredicateContext()",
        ],
        lexer: [
            "public class LPredicateContext {",
            "public var count: Int?",
            "public var predicateContext = LPredicateContext()",
        ],
        helpers: [
            "private func predicateValue<T>(_ value: T?, _ name: String) throws -> T",
            "private func predicateDivide(_ left: Int, _ right: Int) throws -> Int",
            "throw PredicateError(message: ",
        ],
        validationStatements: [
            `let predicate_flag = try self.predicateValue(self.predicateContext.flag, "flag")`,
            `let predicate_count = try self.predicateValue(self.predicateContext.count, "count")`,
        ],
        expressionStatement: `return ((!predicate_flag) || (predicate_count > 1))`,
        divisionExpressionStatement: `case 0: return (((try self.predicateDivide(10, 2)) == 5) && (!false))`,
        keywordFields: ["`return`", "`if`"],
        keywordStatements: [
            `let predicate_return = try self.predicateValue(self.predicateContext.\`return\`, "return")`,
            `let predicate_if = try self.predicateValue(self.predicateContext.\`if\`, "if")`,
        ],
        operatorExpressionStatement: `return ((((((!(((predicate_a + (predicate_b * 2)) - 3) >= 0)) || ` +
            `(((try self.predicateDivide(predicate_a, 2)) < 1) && (predicate_a == predicate_b))) || ` +
            `(predicate_a != predicate_b)) || (predicate_a <= predicate_b)) || (predicate_a > predicate_b)) || ` +
            `((-predicate_a) == 1))`,
    },
];

interface ITextFunctionExpectation {
    context: string[];
    helpers: string[];
    validationStatements: string[];
    expression: string;
    escapedTextLiteral: string;
}

const textFunctionExpectations = new Map<string, ITextFunctionExpectation>([
    ["TypeScript", {
        context: [
            "public mode?: string;",
            "public isReady?: (arg0: string, arg1: number) => boolean;",
            "public title?: () => string;",
        ],
        helpers: ["private predicateFunction<T>(value: T | undefined, name: string): T"],
        validationStatements: [
            `const predicate_isReady = this.predicateFunction(this.predicateContext.isReady, "isReady");`,
            `const predicate_title = this.predicateFunction(this.predicateContext.title, "title");`,
            `const predicate_mode = this.predicateValue(this.predicateContext.mode, "mode");`,
        ],
        expression: `((predicate_isReady("x", 2) && (predicate_title() === "fast")) && ` +
            `(predicate_mode !== "slow"))`,
        escapedTextLiteral: String.raw`"a\"b\\c$d"`,
    }],
    ["Cpp", {
        context: [
            "std::optional<std::string> mode;",
            "std::optional<std::function<bool(std::string, int64_t)>> isReady;",
            "std::optional<std::function<std::string()>> title;",
        ],
        helpers: ["#include <functional>", "template <typename T>"],
        validationStatements: [
            `auto predicate_isReady = predicateFunction(this->predicateContext.isReady, "isReady");`,
            `auto predicate_title = predicateFunction(this->predicateContext.title, "title");`,
            `auto predicate_mode = predicateValue(this->predicateContext.mode, "mode");`,
        ],
        expression: `((predicate_isReady(std::string("x"), 2) && (predicate_title() == std::string("fast"))) && ` +
            `(predicate_mode != std::string("slow")))`,
        escapedTextLiteral: String.raw`"a\"b\\c$d"`,
    }],
    ["CSharp", {
        context: [
            "public string? mode;",
            "public Func<string, long, bool>? isReady;",
            "public Func<string>? title;",
        ],
        helpers: [
            "private static T PredicateFunction<T>(T? value, string name) where T : class",
            "private static string PredicateValue(string? value, string name)",
        ],
        validationStatements: [
            `var predicate_isReady = PredicateFunction(this.PredicateContext.isReady, "isReady");`,
            `var predicate_title = PredicateFunction(this.PredicateContext.title, "title");`,
            `var predicate_mode = PredicateValue(this.PredicateContext.mode, "mode");`,
        ],
        expression: `((predicate_isReady("x", 2) && (predicate_title() == "fast")) && ` +
            `(predicate_mode != "slow"))`,
        escapedTextLiteral: String.raw`"a\"b\\c$d"`,
    }],
    ["Dart", {
        context: [
            "String? mode;",
            "bool Function(String, num)? isReady;",
            "String Function()? title;",
        ],
        helpers: ["T _predicateFunction<T>(T? value, String name)"],
        validationStatements: [
            `var predicate_isReady = _predicateFunction(this.predicateContext.isReady, "isReady");`,
            `var predicate_title = _predicateFunction(this.predicateContext.title, "title");`,
            `var predicate_mode = _predicateValue(this.predicateContext.mode, "mode");`,
        ],
        expression: `((predicate_isReady("x", 2) && (predicate_title() == "fast")) && ` +
            `(predicate_mode != "slow"))`,
        escapedTextLiteral: String.raw`"a\"b\\c\$d"`,
    }],
    ["Go", {
        context: [
            "Mode *string",
            "IsReady func(string, int64) bool",
            "Title func() string",
        ],
        helpers: [
            "predicateTextValue(value *string, name string) string",
            "TParserPredicateFunction2[A1 any, A2 any, R any]",
            "TParserPredicateFunction0[R any]",
        ],
        validationStatements: [
            `predicate_isReady := TParserPredicateFunction2(p.PredicateContext.IsReady, "isReady")`,
            `predicate_title := TParserPredicateFunction0(p.PredicateContext.Title, "title")`,
            `predicate_mode := p.predicateTextValue(p.PredicateContext.Mode, "mode")`,
        ],
        expression: `((predicate_isReady("x", 2) && (predicate_title() == "fast")) && ` +
            `(predicate_mode != "slow"))`,
        escapedTextLiteral: String.raw`"a\"b\\c$d"`,
    }],
    ["Java", {
        context: [
            "public String mode;",
            "public PredicateFunction2<String, Long, Boolean> isReady;",
            "public PredicateFunction0<String> title;",
        ],
        helpers: [
            "@FunctionalInterface",
            "public interface PredicateFunction2<A1, A2, R> {",
            "public interface PredicateFunction0<R> {",
            "private static <T> T predicateFunction(T value, String name) {",
        ],
        validationStatements: [
            `PredicateFunction2<String, Long, Boolean> predicate_isReady = ` +
                `predicateFunction(this.predicateContext.isReady, "isReady");`,
            `PredicateFunction0<String> predicate_title = predicateFunction(this.predicateContext.title, "title");`,
            `String predicate_mode = predicateValue(this.predicateContext.mode, "mode");`,
        ],
        expression: `((predicate_isReady.apply("x", Long.valueOf(2)).booleanValue() && ` +
            `(predicate_title.apply().equals("fast"))) && (!predicate_mode.equals("slow")))`,
        escapedTextLiteral: String.raw`"a\"b\\c$d"`,
    }],
    ["PHP", {
        context: [
            "public ?string $mode = null;",
            String.raw`public ?\Closure $isReady = null;`,
            String.raw`public ?\Closure $title = null;`,
        ],
        helpers: [
            String.raw`private function predicateFunction(?\Closure $value, string $name): \Closure`,
            "private function predicateResult(mixed $value, string $expectedType, string $name): mixed",
        ],
        validationStatements: [
            `$predicate_isReady = $this->predicateFunction($this->predicateContext->isReady, "isReady");`,
            `$predicate_title = $this->predicateFunction($this->predicateContext->title, "title");`,
            `$predicate_mode = $this->predicateValue($this->predicateContext->mode, "text", "mode");`,
        ],
        expression: `(($this->predicateResult(($predicate_isReady)("x", 2), "boolean", "isReady") && ` +
            `($this->predicateResult(($predicate_title)(), "text", "title") === "fast")) && ` +
            `($predicate_mode !== "slow"))`,
        escapedTextLiteral: String.raw`"a\"b\\c\$d"`,
    }],
    ["Python3", {
        context: [
            "self.mode = None",
            "self.isReady = None",
            "self.title = None",
        ],
        helpers: [
            "def _predicate_function(self, value, name):",
            "def _predicate_result(self, value, expected, name):",
        ],
        validationStatements: [
            `predicate_isReady = self._predicate_function(self.predicateContext.isReady, "isReady")`,
            `predicate_title = self._predicate_function(self.predicateContext.title, "title")`,
            `predicate_mode = self._predicate_value(self.predicateContext.mode, "text", "mode")`,
        ],
        expression: `((self._predicate_result(predicate_isReady("x", 2), "boolean", "isReady") and ` +
            `(self._predicate_result(predicate_title(), "text", "title") == "fast")) and ` +
            `(predicate_mode != "slow"))`,
        escapedTextLiteral: String.raw`"a\"b\\c$d"`,
    }],
    ["Swift", {
        context: [
            "public var mode: String?",
            "public var isReady: ((String, Int) -> Bool)?",
            "public var title: (() -> String)?",
        ],
        helpers: ["private func predicateFunction<T>(_ value: T?, _ name: String) throws -> T"],
        validationStatements: [
            `let predicate_isReady = try self.predicateFunction(self.predicateContext.isReady, "isReady")`,
            `let predicate_title = try self.predicateFunction(self.predicateContext.title, "title")`,
            `let predicate_mode = try self.predicateValue(self.predicateContext.mode, "mode")`,
        ],
        expression: `((predicate_isReady("x", 2) && (predicate_title() == "fast")) && ` +
            `(predicate_mode != "slow"))`,
        escapedTextLiteral: String.raw`"a\"b\\c$d"`,
    }],
]);

class CustomMessageGenerator extends TypeScriptTargetGenerator {
    protected override predicateMissingValueMessage(name: string): string {
        return `Custom predicate value ${name} is not set`;
    }

    protected override predicateMissingFunctionMessage(name: string): string {
        return `Custom predicate function ${name} is not set`;
    }

    protected override predicateFunctionReturnTypeMessage(name: string, expected: "number" | "boolean" | "text"):
    string {
        return `Custom predicate function ${name} must return ${expected}`;
    }
}

const parserGrammar = "grammar T;\n" +
    "start : {10 / count > 1 and flag}? ID ;\n" +
    "ID : [a-z]+ ;\n";
const lexerGrammar = "lexer grammar L;\n" +
    "ID : [a-z]+ {count / 2 > 1}? ;\n";
const expressionGrammar = "grammar T;\n" +
    "start : {not flag or count > 1}? ID ;\n" +
    "ID : [a-z]+ ;\n";
const divisionExpressionGrammar = "grammar T;\n" +
    "start : {10 / 2 = 5 and not false}? ID ;\n" +
    "ID : [a-z]+ ;\n";
const keywordGrammar = "grammar T;\n" +
    "start : {not return or if > 1}? ID ;\n" +
    "ID : [a-z]+ ;\n";
const operatorGrammar = "grammar T;\n" +
    "start : {not (a + b * 2 - 3 >= 0) or a / 2 < 1 and a = b or a <> b or a <= b or a > b or -a = 1}? ID ;\n" +
    "ID : [a-z]+ ;\n";
const unicodeOperatorGrammar = "grammar T;\n" +
    "start : {¬ (a + b * 2 - 3 ≥ 0) ∨ a / 2 < 1 ∧ a = b ∨ a ≠ b ∨ a ≤ b ∨ a > b ∨ -a = 1}? ID ;\n" +
    "ID : [a-z]+ ;\n";
const textFunctionGrammar = "grammar T;\n" +
    "start : {isReady(\"x\", 2) and title() = \"fast\" and mode <> \"slow\"}? ID ;\n" +
    "ID : [a-z]+ ;\n";
const escapedTextGrammar = String.raw`grammar T;
start : {mode = "a\"b\\c$d"}? ID ;
ID : [a-z]+ ;
`;

const renderedFiles = (generator: ITargetGenerator, grammar: string): Map<string, string> => {
    const result = generate(grammar, { predicateSyntax: "expression", generateDeclarationFile: true }, (config) => {
        config.generators = [generator];
    });
    expect(result.queue.errors, generator.language).toHaveLength(0);

    return result.files;
};

const recognizerSource = (generator: ITargetGenerator, files: Map<string, string>,
    recognizerName: string, isLexer: boolean): string => {
    const names = [generator.getRecognizerFileName({ forDeclarationFile: false, recognizerName, isLexer })];
    if (generator.needsDeclarationFile) {
        names.push(generator.getRecognizerFileName({ forDeclarationFile: true, recognizerName, isLexer }));
    }

    const parts = names.map((name) => {
        const content = files.get(name);
        expect(content, `${generator.language}: ${name}`).toBeDefined();

        return content!;
    });

    return parts.join("\n");
};

const antlr4ngUrl = import.meta.resolve("antlr4ng");

const importTranspiled = async <T>(source: string): Promise<T> => {
    const output = ts.transpileModule(source, {
        compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
        },
    }).outputText;
    const code = output.replace(/from\s+["']antlr4ng["']/g, `from "${antlr4ngUrl}"`);
    const url = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;

    return await import(url) as T;
};

describe("Predicate expressions in the default generators", () => {
    for (const target of targets) {
        it(`renders context, expressions and runtime helpers for ${target.name}`, () => {
            target.generator.setUp();

            const parserFiles = renderedFiles(target.generator, parserGrammar);
            const parserSource = recognizerSource(target.generator, parserFiles, "TParser", false);
            for (const expected of [...target.parser, ...target.helpers]) {
                expect(parserSource, target.name).toContain(expected);
            }
            expect(parserSource, target.name).toContain("generator 3.0.0");
            expect(parserSource, target.name).toContain("Predicate value");
            expect(parserSource, target.name).toContain("is not set");
            expect(parserSource, target.name).toContain("Division by zero in predicate");

            const lexerFiles = renderedFiles(target.generator, lexerGrammar);
            const lexerSource = recognizerSource(target.generator, lexerFiles, "L", true);
            for (const expected of target.lexer) {
                expect(lexerSource, target.name).toContain(expected);
            }
            expect(lexerSource, target.name).toContain("predicate_count");
            expect(lexerSource, target.name).toContain("Division by zero in predicate");
        });

        it(`renders the exact expression for ${target.name}`, () => {
            target.generator.setUp();

            const files = renderedFiles(target.generator, expressionGrammar);
            const source = recognizerSource(target.generator, files, "TParser", false);
            const statements = source.split("\n").map((line) => {
                return line.trim();
            });

            for (const expected of target.validationStatements) {
                expect(statements, target.name).toContain(expected);
            }

            expect(statements, target.name).toContain(target.expressionStatement);

            const divisionFiles = renderedFiles(target.generator, divisionExpressionGrammar);
            const divisionSource = recognizerSource(target.generator, divisionFiles, "TParser", false);
            const divisionStatements = divisionSource.split("\n").map((line) => {
                return line.trim();
            });

            expect(divisionStatements, target.name).toContain(target.divisionExpressionStatement);
        });

        it(`renders escaped context names for ${target.name}`, () => {
            target.generator.setUp();

            const files = renderedFiles(target.generator, keywordGrammar);
            const source = recognizerSource(target.generator, files, "TParser", false);
            const statements = source.split("\n").map((line) => {
                return line.trim();
            });

            for (const field of target.keywordFields) {
                expect(source, target.name).toContain(field);
            }
            for (const expected of target.keywordStatements) {
                expect(statements, target.name).toContain(expected);
            }
        });

        it(`renders all operators for ${target.name}`, () => {
            target.generator.setUp();

            const asciiFiles = renderedFiles(target.generator, operatorGrammar);
            const asciiSource = recognizerSource(target.generator, asciiFiles, "TParser", false);
            const asciiStatements = asciiSource.split("\n").map((line) => {
                return line.trim();
            });
            expect(asciiStatements, target.name).toContain(target.operatorExpressionStatement);

            const unicodeFiles = renderedFiles(target.generator, unicodeOperatorGrammar);
            const unicodeSource = recognizerSource(target.generator, unicodeFiles, "TParser", false);
            const unicodeStatements = unicodeSource.split("\n").map((line) => {
                return line.trim();
            });
            expect(unicodeStatements, target.name).toContain(target.operatorExpressionStatement);
            expect(unicodeSource, target.name).not.toMatch(/[¬∧∨≠≤≥]/);
        });

        it(`renders text values and function calls for ${target.name}`, () => {
            target.generator.setUp();

            const expectation = textFunctionExpectations.get(target.name);
            expect(expectation, target.name).toBeDefined();

            const files = renderedFiles(target.generator, textFunctionGrammar);
            const source = recognizerSource(target.generator, files, "TParser", false);
            for (const expected of [...expectation!.context, ...expectation!.helpers]) {
                expect(source, target.name).toContain(expected);
            }

            const statements = source.split("\n").map((line) => {
                return line.trim();
            });
            for (const expected of expectation!.validationStatements) {
                expect(statements, target.name).toContain(expected);
            }
            expect(source, target.name).toContain(expectation!.expression);
            expect(source, target.name).toContain("Predicate function");
            expect(source, target.name).toContain("is not set");
        });

        it(`renders escaped text literals for ${target.name}`, () => {
            target.generator.setUp();

            const expectation = textFunctionExpectations.get(target.name)!;
            const files = renderedFiles(target.generator, escapedTextGrammar);
            const source = recognizerSource(target.generator, files, "TParser", false);

            expect(source, target.name).toContain(expectation.escapedTextLiteral);
        });
    }

    it("generates runtime return type checks for dynamic targets", () => {
        for (const name of ["PHP", "Python3"]) {
            const target = targets.find((candidate) => {
                return candidate.name === name;
            })!;
            target.generator.setUp();

            const files = renderedFiles(target.generator, textFunctionGrammar);
            const source = recognizerSource(target.generator, files, "TParser", false);
            expect(source, name).toContain("Predicate function");
            expect(source, name).toContain("must return number");
            expect(source, name).toContain("must return boolean");
            expect(source, name).toContain("must return text");
        }
    });

    it("omits the predicate context for a grammar without predicate expressions", () => {
        const generator = new TypeScriptTargetGenerator(false);
        generator.setUp();
        const files = renderedFiles(generator, "grammar Plain;\nstart : ID ;\nID : [a-z]+ ;\n");
        const parserSource = recognizerSource(generator, files, "PlainParser", false);

        expect(parserSource).not.toContain("PredicateContext");
    });

    it("uses overridden predicate error messages", () => {
        const generator = new CustomMessageGenerator(false);
        generator.setUp();
        const files = renderedFiles(generator, parserGrammar);
        const parserSource = recognizerSource(generator, files, "TParser", false);

        expect(parserSource).toContain('"Custom predicate value "');

        const functionFiles = renderedFiles(generator, textFunctionGrammar);
        const functionSource = recognizerSource(generator, functionFiles, "TParser", false);
        expect(functionSource).toContain('"Custom predicate function "');
    });

    it("evaluates expression predicates at runtime", async () => {
        const generator = new TypeScriptTargetGenerator(false);
        generator.setUp();
        const grammar = "grammar Pred;\n" +
            "ok : {10 / count > 1 and flag}? ID ;\n" +
            "missing : {flag}? ID ;\n" +
            "divide : {10 / count > 1}? ID ;\n" +
            "short : {flag or count > 0}? ID ;\n" +
            "ID : [a-z]+ ;\n";
        const files = renderedFiles(generator, grammar);
        const lexerFile = generator.getRecognizerFileName({
            forDeclarationFile: false, recognizerName: "PredLexer", isLexer: true,
        });
        const parserFile = generator.getRecognizerFileName({
            forDeclarationFile: false, recognizerName: "PredParser", isLexer: false,
        });
        const lexerSource = files.get(lexerFile);
        const parserSource = files.get(parserFile);
        expect(lexerSource, lexerFile).toBeDefined();
        expect(parserSource, parserFile).toBeDefined();

        const lexerModule = await importTranspiled<{
            PredLexer: new (input: CharStream) => Lexer;
        }>(lexerSource!);
        const parserModule = await importTranspiled<{
            PredParser: new (tokens: CommonTokenStream) => Parser;
        }>(parserSource!);

        const lexer = new lexerModule.PredLexer(CharStream.fromString("abc"));
        const parser = new parserModule.PredParser(new CommonTokenStream(lexer));
        parser.removeErrorListeners();
        const predicateParser = parser as Parser & {
            predicateContext: { flag?: boolean; count?: number; };
            ok(): unknown;
            missing(): unknown;
            divide(): unknown;
            short(): unknown;
        };
        const context = predicateParser.predicateContext;

        context.flag = true;
        context.count = 5;
        predicateParser.reset(true);
        expect(() => { predicateParser.ok(); }).not.toThrow();

        context.flag = undefined;
        predicateParser.reset(true);
        expect(() => { predicateParser.missing(); })
            .toThrow('Predicate value "flag" is not set');

        context.flag = true;
        context.count = 0;
        predicateParser.reset(true);
        expect(() => { predicateParser.divide(); }).toThrow("Division by zero in predicate");

        context.flag = true;
        context.count = undefined;
        predicateParser.reset(true);
        expect(() => { predicateParser.short(); }).toThrow('Predicate value "count" is not set');

        context.count = 1;
        predicateParser.reset(true);
        expect(() => { predicateParser.short(); }).not.toThrow();
    });

    it("evaluates text and function predicates at runtime", async () => {
        const generator = new TypeScriptTargetGenerator(false);
        generator.setUp();
        const grammar = "grammar PredFns;\n" +
            "ok : {mode = \"fast\" and isReady(\"x\", 2)}? ID ;\n" +
            "text : {title() = \"fast\"}? ID ;\n" +
            "wrong : {mode = \"slow\"}? ID ;\n" +
            "missing : {isReady(\"x\", 2)}? ID ;\n" +
            "missingTitle : {title() = \"fast\"}? ID ;\n" +
            "failure : {isReady(\"x\", 2)}? ID ;\n" +
            "ID : [a-z]+ ;\n";
        const files = renderedFiles(generator, grammar);
        const lexerFile = generator.getRecognizerFileName({
            forDeclarationFile: false, recognizerName: "PredFnsLexer", isLexer: true,
        });
        const parserFile = generator.getRecognizerFileName({
            forDeclarationFile: false, recognizerName: "PredFnsParser", isLexer: false,
        });
        const lexerSource = files.get(lexerFile);
        const parserSource = files.get(parserFile);
        expect(lexerSource, lexerFile).toBeDefined();
        expect(parserSource, parserFile).toBeDefined();

        const lexerModule = await importTranspiled<{
            PredFnsLexer: new (input: CharStream) => Lexer;
        }>(lexerSource!);
        const parserModule = await importTranspiled<{
            PredFnsParser: new (tokens: CommonTokenStream) => Parser;
        }>(parserSource!);
        const lexer = new lexerModule.PredFnsLexer(CharStream.fromString("abc"));
        const parser = new parserModule.PredFnsParser(new CommonTokenStream(lexer));
        const syntaxErrors = new Array<string>();
        parser.removeErrorListeners();
        parser.addErrorListener({
            syntaxError: (_recognizer, _offendingSymbol, _line, _column, message) => {
                syntaxErrors.push(message);
            },
        });
        const predicateParser = parser as Parser & {
            predicateContext: {
                mode?: string;
                isReady?: (arg0: string, arg1: number) => boolean;
                title?: () => string;
            };
            ok(): unknown;
            text(): unknown;
            wrong(): unknown;
            missing(): unknown;
            missingTitle(): unknown;
            failure(): unknown;
        };
        const context = predicateParser.predicateContext;

        context.mode = "fast";
        context.isReady = (text, count) => {
            return text === "x" && count === 2;
        };
        let titleCalls = 0;
        context.title = () => {
            titleCalls++;

            return "fast";
        };
        predicateParser.reset(true);
        expect(() => { predicateParser.ok(); }).not.toThrow();

        predicateParser.reset(true);
        expect(() => { predicateParser.text(); }).not.toThrow();
        expect(titleCalls).toBeGreaterThan(0);

        syntaxErrors.length = 0;
        predicateParser.reset(true);
        predicateParser.wrong();
        expect(syntaxErrors.length).toBeGreaterThan(0);

        context.isReady = undefined;
        predicateParser.reset(true);
        expect(() => { predicateParser.missing(); }).toThrow('Predicate function "isReady" is not set');

        context.title = undefined;
        predicateParser.reset(true);
        expect(() => { predicateParser.missingTitle(); }).toThrow('Predicate function "title" is not set');

        context.isReady = () => {
            throw new Error("host failure");
        };
        predicateParser.reset(true);
        expect(() => { predicateParser.failure(); }).toThrow("host failure");
    });

    it("evaluates lexer predicate expressions at runtime", async () => {
        const generator = new TypeScriptTargetGenerator(false);
        generator.setUp();
        const grammar = "lexer grammar L;\nID : [a-z]+ {count > 0}? ;\n";
        const files = renderedFiles(generator, grammar);
        const lexerFile = generator.getRecognizerFileName({
            forDeclarationFile: false, recognizerName: "L", isLexer: true,
        });
        const lexerSource = files.get(lexerFile);
        expect(lexerSource, lexerFile).toBeDefined();

        const lexerModule = await importTranspiled<{
            L: new (input: CharStream) => Lexer;
        }>(lexerSource!);

        const missing = new lexerModule.L(CharStream.fromString("abc"));
        const missingContext = (missing as Lexer & {
            predicateContext: { count?: number; };
        }).predicateContext;
        missingContext.count = undefined;
        expect(() => { missing.nextToken(); }).toThrow('Predicate value "count" is not set');

        const lexer = new lexerModule.L(CharStream.fromString("abc"));
        const context = (lexer as Lexer & {
            predicateContext: { count?: number; };
        }).predicateContext;
        context.count = 1;
        expect(lexer.nextToken().text).toBe("abc");
    });
});
