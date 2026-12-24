/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { afterAll, describe, expect, it, vi } from "vitest";

import { createLegacyConfiguration } from "../../cli/legacy-configuration.js";
import { parseToolParameters } from "../../cli/legacy-parameters.js";
import { generate } from "../support/GenerationHelper.js";
import { TestTargetGenerator, type ITestTargetGeneratorOptions } from "../support/TestTargetGenerator.js";

const warn = vi.spyOn(console, "warn").mockImplementation(() => { /**/ });
afterAll(() => {
    warn.mockRestore();
});

const makeGenerator = (language: string, languageSpecifiers: string[], codeFileExtension: string,
    options: Partial<ITestTargetGeneratorOptions> = {}): TestTargetGenerator => {
    return new TestTargetGenerator(false, { language, languageSpecifiers, codeFileExtension, ...options });
};

const tsGenerator = makeGenerator("TypeScript", ["typescript", "ts"], ".ts");

/**
 * Parses the legacy command line arguments (without the deprecation warning) and converts them to a configuration.
 *
 * @param generators The generators available for selection.
 * @param args The command line arguments.
 *
 * @returns The tool configuration.
 */
const configure = async (generators: TestTargetGenerator[], ...args: string[]):
    Promise<Awaited<ReturnType<typeof createLegacyConfiguration>>> => {
    return await createLegacyConfiguration(parseToolParameters(args), generators);
};

describe("Legacy command line configuration", () => {
    it("uses the TypeScript generator without a language", async () => {
        const config = await configure([tsGenerator], "-o", "out", "T.g4");
        expect(config.generators.map((generator) => { return generator.language; })).toEqual(["TypeScript"]);
        expect(config.grammarFiles).toEqual(["T.g4"]);
        expect(config.generationOptions.outputDirectory).toBe("out");
        expect(config.generationOptions.generateDeclarationFile).toBe(false);
    });

    it("uses the defaults of the legacy command line", async () => {
        expect((await configure([tsGenerator], "T.g4")).generationOptions).toMatchObject({
            generateListener: true,
            generateVisitor: false,
            generateBaseListener: true,
            generateBaseVisitor: true,
            generateInterpreterData: true,
        });
        expect((await configure([tsGenerator], "-l", "false", "-v", "true", "T.g4")).generationOptions).toMatchObject({
            generateListener: false,
            generateVisitor: true,
        });
    });

    it("generates the base visitor which a parser with visitor uses", async () => {
        const swift = makeGenerator("Swift", ["swift"], ".swift", { wantsBaseVisitor: true });
        const config = await configure([swift], "-Dlanguage=Swift", "-v", "true", "-o", "out", "T.g4");
        const result = generate("grammar T;\ns : ID ;\nID : [a-z]+ ;\n", config.generationOptions, (c) => {
            c.generators = config.generators;
        });
        expect(result.files.has("TParser.swift")).toBe(true);
        expect(result.files.has("TBaseVisitor.swift")).toBe(true);
    });

    it("selects the generator with -Dlanguage", async () => {
        const generators = [
            makeGenerator("TypeScript", ["typescript", "ts"], ".ts"),
            makeGenerator("Cpp", ["cpp", "c++"], ".cpp", { needsDeclarationFile: true }),
            makeGenerator("CSharp", ["csharp", "c#"], ".cs"),
            makeGenerator("Python3", ["python3"], ".py"),
            makeGenerator("Go", ["go"], ".go"),
            makeGenerator("Kotlin", ["kotlin", "kt"], ".kt"),
        ];

        // Names and specifiers are matched without case.
        for (const [language, expected] of [["Cpp", "Cpp"], ["c++", "Cpp"], ["CSharp", "CSharp"], ["ts", "TypeScript"],
            ["python3", "Python3"], ["GO", "Go"], ["kt", "Kotlin"]]) {
            const config = await configure(generators, "-D", `language=${language}`, "T.g4");
            expect(config.generators.map((generator) => { return generator.language; })).toEqual([expected]);
        }

        // Header files were always generated for C++.
        expect((await configure(generators, "-Dlanguage=Cpp", "T.g4"))
            .generationOptions.generateDeclarationFile).toBe(true);
    });

    it("configures no generator for language None", async () => {
        const config = await configure([], "-Dlanguage=None", "T.g4");
        expect(config.generators).toEqual([]);
        expect(config.grammarOptions).toEqual({ language: "None" });
    });

    it("passes all -D values on as grammar options", async () => {
        const java = makeGenerator("Java", ["java"], ".java");
        const config = await configure([java], "-D", "superClass=MyBase", "-D", "language=Java", "T.g4");
        expect(config.grammarOptions).toEqual({ superClass: "MyBase", language: "Java" });
    });

    it("rejects unknown languages", async () => {
        const kotlin = makeGenerator("Kotlin", ["kotlin", "kt"], ".kt");
        await expect(configure([kotlin], "-Dlanguage=Foo", "T.g4")).rejects.toThrow(
            'Unknown target language "Foo". Available languages: Kotlin, None. ' +
            "Use a config file for other generators.");
    });

    it("rejects encodings other than UTF-8 and warns about --exact-output-dir", async () => {
        await expect(configure([tsGenerator], "-e", "latin1", "T.g4")).rejects.toThrow(
            'Grammar files are always read as UTF-8. The encoding "latin1" is not supported.');
        expect((await configure([tsGenerator], "-e", "UTF-8", "T.g4")).grammarFiles).toEqual(["T.g4"]);

        warn.mockClear();
        await createLegacyConfiguration(parseToolParameters(["--exact-output-dir", "true", "T.g4"]), [tsGenerator]);
        expect(warn).toHaveBeenCalledWith(
            "--exact-output-dir is ignored. All generated files are written to the output directory.");
    });
});

describe("Grammar options in the configuration", () => {
    const grammar = "grammar Opt;\ns : ID ;\nID : [a-z]+ ;\n";

    it("override the options of the grammar", () => {
        const result = generate(grammar.replace("grammar Opt;", "grammar Opt;\noptions { superClass = Base; }"), {},
            (config) => {
                config.grammarOptions = { superClass: "MyBase" };
            });
        expect(result.queue.errors).toHaveLength(0);
        expect(result.files.get("OptParser.txt")).toContain("super MyBase");
    });

    it("can disable code generation with language None", () => {
        const result = generate(grammar, {}, (config) => {
            config.grammarOptions = { language: "None" };
        });
        expect(result.queue.errors).toHaveLength(0);
        expect([...result.files.keys()].sort()).toEqual([
            "Opt.g4", "Opt.interp", "Opt.tokens", "OptLexer.interp", "OptLexer.tokens",
        ]);
    });
});
