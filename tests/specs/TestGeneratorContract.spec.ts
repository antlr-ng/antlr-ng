/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { antlrVersion } from "../../src/version.js";
import { IssueCode } from "../../src/tool/Issues.js";
import { generate } from "../support/GenerationHelper.js";
import { TestTargetGenerator } from "../support/TestTargetGenerator.js";

class ContractTestGenerator extends TestTargetGenerator {
    public missingValueMessage(name: string): string {
        return this.predicateMissingValueMessage(name);
    }

    public divisionByZeroMessage(): string {
        return this.predicateDivisionByZeroMessage();
    }

    public typeMismatchMessage(name: string, expected: "number" | "boolean" | "text"): string {
        return this.predicateTypeMismatchMessage(name, expected);
    }
}

const grammar = "grammar Contract;\ns : ID ;\nID : [a-z]+ ;\n";

describe("Generator contract", () => {
    describe("generator version", () => {
        it("accepts generators with the required major version", () => {
            const generator = new TestTargetGenerator(false, { version: "2.7.3" });
            const result = generate(grammar, undefined, (config) => {
                config.generators = [generator];
            });

            expect(result.success).toBe(true);
            expect(result.queue.errors).toEqual([]);
            expect(result.files.get("ContractParser.txt")).toContain("rule s");
        });

        it.each(["1.9.0", "3.0.0"])("rejects generator version %s and aborts code generation", (version) => {
            const generator = new TestTargetGenerator(false, { version });
            const result = generate(grammar, undefined, (config) => {
                config.generators = [generator];
            });

            expect(result.success).toBe(false);
            expect(result.queue.errors.map((error) => { return error.code; }))
                .toEqual([IssueCode.IncompatibleGeneratorVersion]);
            expect(result.queue.errors[0].toString()).toContain("generator.test");
            expect(result.queue.errors[0].toString()).toContain(version);
            expect(result.queue.errors[0].toString()).toContain("2.x");
            expect(result.files.has("ContractParser.txt")).toBe(false);
        });
    });

    describe("file header", () => {
        it("contains the tool and generator versions", () => {
            const generator = new TestTargetGenerator(false, { version: "2.2.0" });
            const result = generate(grammar, undefined, (config) => {
                config.generators = [generator];
            });

            const parser = result.files.get("ContractParser.txt")!;
            const header = parser.split("\n")[0];
            expect(header).toMatch(/^\/\/ Generated from .*Contract\.g4 /);
            expect(header).toContain(`by antlr-ng ${antlrVersion} (generator 2.2.0). Do not edit!`);
        });
    });

    describe("predicate error messages", () => {
        it("provides default messages", () => {
            const generator = new ContractTestGenerator();

            expect(generator.missingValueMessage("serverVersion")).toBe('Predicate value "serverVersion" is not set');
            expect(generator.divisionByZeroMessage()).toBe("Division by zero in predicate");
            expect(generator.typeMismatchMessage("count", "number"))
                .toBe('Predicate value "count" must be of type number');
        });
    });
});
