/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import type { ITargetGenerator } from "@antlr-ng/antlr-ng";

import * as generators from "../../src/index.js";

interface IGeneratorClass {
    readonly language: string;
    readonly languageSpecifiers: readonly string[];

    new (): ITargetGenerator;
}

describe("Default target generator exports", () => {
    it("exports every generator class with its language metadata", () => {
        const exported = generators as Record<string, unknown>;
        expect(Object.keys(exported)).toEqual([
            "CSharpTargetGenerator",
            "CppTargetGenerator",
            "DartTargetGenerator",
            "GoTargetGenerator",
            "JavaTargetGenerator",
            "PHPTargetGenerator",
            "Python3TargetGenerator",
            "SwiftTargetGenerator",
            "TypeScriptTargetGenerator",
        ]);

        for (const value of Object.values(exported)) {
            expect(typeof value).toBe("function");
            const generatorClass = value as IGeneratorClass;
            const generator = new generatorClass();

            expect(generator.language).toBe(generatorClass.language);
            expect(generator.languageSpecifiers).toEqual(generatorClass.languageSpecifiers);
        }
    });
});
