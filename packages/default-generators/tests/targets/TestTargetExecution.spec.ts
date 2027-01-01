/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { beforeAll, describe, expect, it } from "vitest";

import { JavaTargetGenerator } from "../../src/JavaTargetGenerator.js";
import { Python3TargetGenerator } from "../../src/Python3TargetGenerator.js";
import { compileTestCases } from "./CompileTestCases.js";
import { TargetRunner, type ITargetDescriptor, type ITargetTestResult } from "./TargetRunner.js";
import { targetTestCases } from "./TargetTestCases.js";

const allTargets: ITargetDescriptor[] = [
    { name: "Java", folder: "java", generator: new JavaTargetGenerator(), driverFileName: "Test.java" },
    { name: "Python3", folder: "python3", generator: new Python3TargetGenerator(), driverFileName: "Test.py" },
];

// A comma separated list of target folders (e.g. "java,python3") restricts the run to these targets.
const selection = process.env.ANTLR_NG_TEST_TARGETS?.split(",").map((name) => {
    return name.trim();
});
const targets = allTargets.filter((target) => {
    return selection === undefined || selection.includes(target.folder);
});

const dockerAvailable = TargetRunner.isDockerAvailable();
if (!dockerAvailable && process.env.CI === "true") {
    throw new Error("The target tests need Docker, which is not available.");
}

// Each target runs its test cases in a container, so the targets are processed one after the other.
describe.skipIf(!dockerAvailable)("Target execution", { concurrent: false }, () => {
    for (const target of targets) {
        describe(target.name, () => {
            let results = new Map<string, ITargetTestResult>();
            const compileCases = compileTestCases.filter((testCase) => {
                return testCase.targets === undefined || testCase.targets.includes(target.folder);
            });

            beforeAll(() => {
                results = TargetRunner.run(target, [...targetTestCases, ...compileCases]);
            }, 900_000);

            for (const testCase of targetTestCases) {
                it(testCase.name, () => {
                    const result = results.get(testCase.name);
                    expect(result).toBeDefined();
                    expect(result!.exitCode, result!.compileOutput + result!.errors).toBe("0");
                    expect(result!.output).toBe(testCase.output);
                    expect(result!.errors).toBe(testCase.errors);
                });
            }

            for (const testCase of compileCases) {
                it(`compile ${testCase.name}`, () => {
                    const result = results.get(testCase.name);
                    expect(result).toBeDefined();
                    expect(result!.exitCode, result!.compileOutput).toBe("0");
                });
            }
        });
    }
});
