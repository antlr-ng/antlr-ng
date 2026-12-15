/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { afterAll, describe, expect, it, vi } from "vitest";

import { createLegacyConfiguration } from "../../cli/legacy-configuration.js";
import { parseToolParameters } from "../../cli/legacy-parameters.js";
import { generate } from "../support/GenerationHelper.js";

const warn = vi.spyOn(console, "warn").mockImplementation(() => { /**/ });
afterAll(() => {
    warn.mockRestore();
});

/**
 * Parses the legacy command line arguments (without the deprecation warning) and converts them to a configuration.
 *
 * @param args The command line arguments.
 *
 * @returns The tool configuration.
 */
const configure = async (...args: string[]): Promise<Awaited<ReturnType<typeof createLegacyConfiguration>>> => {
    return await createLegacyConfiguration(parseToolParameters(args));
};

describe("Legacy command line configuration", () => {
    it("uses the TypeScript generator without a language", async () => {
        const config = await configure("-o", "out", "T.g4");
        expect(config.generators.map((generator) => { return generator.language; })).toEqual(["TypeScript"]);
        expect(config.grammarFiles).toEqual(["T.g4"]);
        expect(config.generationOptions.outputDirectory).toBe("out");
        expect(config.generationOptions.generateDeclarationFile).toBe(false);
    });

    it("uses the defaults of the legacy command line", async () => {
        expect((await configure("T.g4")).generationOptions).toMatchObject({
            generateListener: true,
            generateVisitor: false,
            generateBaseListener: true,
            generateBaseVisitor: true,
            generateInterpreterData: true,
        });
        expect((await configure("-l", "false", "-v", "true", "T.g4")).generationOptions).toMatchObject({
            generateListener: false,
            generateVisitor: true,
        });
    });

    it("generates the base visitor which a parser with visitor uses", async () => {
        // The Swift parser refers to the base visitor, so both must be generated.
        const config = await configure("-Dlanguage=Swift", "-v", "true", "-o", "out", "T.g4");
        const result = generate("grammar T;\ns : ID ;\nID : [a-z]+ ;\n", config.generationOptions, (c) => {
            c.generators = config.generators;
        });
        expect(result.files.get("TParser.swift")).toContain("TBaseVisitor");
        expect(result.files.has("TBaseVisitor.swift")).toBe(true);
    });

    it("selects the generator with -Dlanguage", async () => {
        // Names and specifiers are matched without case.
        for (const [language, expected] of [["Cpp", "Cpp"], ["c++", "Cpp"], ["CSharp", "CSharp"], ["ts", "TypeScript"],
            ["python3", "Python3"], ["GO", "Go"]]) {
            const config = await configure("-D", `language=${language}`, "T.g4");
            expect(config.generators.map((generator) => { return generator.language; })).toEqual([expected]);
        }

        // Header files were always generated for C++.
        expect((await configure("-Dlanguage=Cpp", "T.g4")).generationOptions.generateDeclarationFile).toBe(true);
    });

    it("configures no generator for language None", async () => {
        const config = await configure("-Dlanguage=None", "T.g4");
        expect(config.generators).toEqual([]);
        expect(config.grammarOptions).toEqual({ language: "None" });
    });

    it("passes all -D values on as grammar options", async () => {
        const config = await configure("-D", "superClass=MyBase", "-D", "language=Java", "T.g4");
        expect(config.grammarOptions).toEqual({ superClass: "MyBase", language: "Java" });
    });

    it("rejects unknown languages", async () => {
        await expect(configure("-Dlanguage=Foo", "T.g4")).rejects.toThrow(
            'Unknown target language "Foo". Available languages: Cpp, CSharp, Dart, Go, Java, PHP, Python3, ' +
            "Swift, TypeScript, None. Use a config file for other generators.");
    });

    it("rejects encodings other than UTF-8 and warns about --exact-output-dir", async () => {
        await expect(configure("-e", "latin1", "T.g4")).rejects.toThrow(
            'Grammar files are always read as UTF-8. The encoding "latin1" is not supported.');
        expect((await configure("-e", "UTF-8", "T.g4")).grammarFiles).toEqual(["T.g4"]);

        warn.mockClear();
        await createLegacyConfiguration(parseToolParameters(["--exact-output-dir", "true", "T.g4"]));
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
        expect(result.files.get("OptParser.ts")).toContain("export class OptParser extends MyBase {");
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
