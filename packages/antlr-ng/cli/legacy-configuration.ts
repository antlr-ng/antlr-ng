/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { ITargetGenerator } from "../src/codegen/ITargetGenerator.js";
import { noTargetLanguage, supportsLanguage } from "../src/codegen/TargetLanguage.js";
import { defineConfig, type IToolConfiguration } from "../src/config/config.js";
import type { IToolParameters } from "../src/tool-parameters.js";

const defaultGeneratorsPackage = "@antlr-ng/antlr-ng-default-generators";

/** The language metadata of a generator class or instance. */
interface ITargetGeneratorMetadata {
    readonly language: string;
    readonly languageSpecifiers: readonly string[];
}

/** A generator class as exported by the default generators package. */
interface ITargetGeneratorConstructor extends ITargetGeneratorMetadata {
    new (): ITargetGenerator;
}

const isTargetGeneratorConstructor = (value: unknown): value is ITargetGeneratorConstructor => {
    if (typeof value !== "function") {
        return false;
    }

    const candidate = value as { language?: unknown; languageSpecifiers?: unknown; };

    return typeof candidate.language === "string" && Array.isArray(candidate.languageSpecifiers);
};

/**
 * Finds the generator for a language in a list of generators or generator constructors.
 *
 * @param generators The generators or generator constructors to search.
 * @param language The language name, or undefined for the TypeScript default.
 *
 * @returns The matching generator, or undefined if none matches.
 */
const findGenerator = <T extends ITargetGeneratorMetadata>(generators: readonly T[],
    language: string | undefined): T | undefined => {
    if (language === undefined) {
        return generators.find((candidate) => {
            return candidate.language.toLowerCase() === "typescript";
        });
    }

    return generators.find((candidate) => {
        return supportsLanguage(candidate, language);
    });
};

/**
 * Creates the error for a language which no generator supports.
 *
 * @param language The unknown language name.
 * @param generators The generators which were searched.
 *
 * @returns The error to throw.
 */
const unknownLanguageError = (language: string, generators: ITargetGeneratorMetadata[]): Error => {
    const available = generators.map((generator) => { return generator.language; }).join(", ");

    return new Error(`Unknown target language "${language}". Available languages: ${available}, ` +
        `${noTargetLanguage}. Use a config file for other generators.`);
};

/**
 * Loads the generator classes exported by the default generators package. It is optional and only needed for the
 * legacy command line, which selects a generator with `-Dlanguage`. Loading the package creates no generator.
 *
 * @returns The generator classes exported by the package.
 *
 * @throws {Error} If the package is not installed.
 */
const loadDefaultGenerators = async (): Promise<ITargetGeneratorConstructor[]> => {
    try {
        const module = await import(defaultGeneratorsPackage) as Record<string, unknown>;
        const constructors = Object.values(module).filter(isTargetGeneratorConstructor);
        if (constructors.length === 0) {
            throw new Error(
                `The package "${defaultGeneratorsPackage}" does not export any target generators.`);
        }

        constructors.sort((a, b) => { return a.language.toLowerCase().localeCompare(b.language.toLowerCase()); });

        return constructors;
    } catch (cause) {
        if (cause instanceof Error && "code" in cause
            && (cause as NodeJS.ErrnoException).code === "ERR_MODULE_NOT_FOUND") {
            throw new Error(
                `The target generator package "${defaultGeneratorsPackage}" is not installed. For a global ` +
                `installation run "npm install -g @antlr-ng/antlr-ng ${defaultGeneratorsPackage}", or add both ` +
                "packages to your project. Both packages must use the same scope. You can also pass a config file " +
                "with other target generators.",
                { cause },
            );
        }

        throw cause;
    }
};

/**
 * Selects and creates the default generator for a language given with `-Dlanguage`.
 *
 * @param language The language name, or undefined if not given.
 * @param generators Optional generator instances to select from instead of loading the default generators package.
 *
 * @returns The generator for the language, or undefined for `None`, which needs no generator.
 *
 * @throws {Error} If the default generators package is missing or the language is not supported.
 */
const selectGenerator = async (language: string | undefined,
    generators?: ITargetGenerator[]): Promise<ITargetGenerator | undefined> => {
    if (language === noTargetLanguage) {
        return undefined;
    }

    if (generators) {
        const generator = findGenerator(generators, language);
        if (!generator) {
            if (language === undefined) {
                throw new Error("No TypeScript generator is configured.");
            }

            throw unknownLanguageError(language, generators);
        }

        return generator;
    }

    const constructors = await loadDefaultGenerators();
    const constructor = findGenerator(constructors, language);
    if (!constructor) {
        // Without a language the TypeScript generator is used, as for grammars without a language option.
        if (language === undefined) {
            throw new Error(`The package "${defaultGeneratorsPackage}" has no TypeScript generator.`);
        }

        throw unknownLanguageError(language, constructors);
    }

    return new constructor();
};

/**
 * @deprecated Use config files instead.
 *
 * Converts the legacy command line parameters to a tool configuration. The target generator is selected with
 * `-Dlanguage` (default: TypeScript) and all `-D` values override the grammar options.
 *
 * @param parameters The parsed command line parameters.
 * @param generators Optional generator instances to select from instead of loading the default generators package.
 *
 * @returns The tool configuration.
 *
 * @throws {Error} If a parameter is not supported.
 */
export const createLegacyConfiguration = async (parameters: IToolParameters,
    generators?: ITargetGenerator[]): Promise<IToolConfiguration> => {
    // Grammar files are always read as UTF-8.
    const encoding = parameters.encoding?.toLowerCase();
    if (encoding !== undefined && encoding !== "utf-8" && encoding !== "utf8") {
        throw new Error(`Grammar files are always read as UTF-8. The encoding "${parameters.encoding}" is not ` +
            "supported.");
    }

    if (parameters.exactOutputDir !== undefined) {
        console.warn("--exact-output-dir is ignored. All generated files are written to the output directory.");
    }

    const generator = await selectGenerator(parameters.define?.language, generators);

    return defineConfig({
        grammarFiles: parameters.grammarFiles,
        lib: parameters.lib,
        generationOptions: {
            atn: parameters.atn,
            outputDirectory: parameters.outputDirectory,
            package: parameters.package,
            generateDependencies: parameters.generateDependencies,

            // The defaults of the legacy command line: a listener but no visitor, the base classes for targets which
            // have them, and the interpreter data.
            generateListener: parameters.generateListener ?? true,
            generateVisitor: parameters.generateVisitor ?? false,
            generateBaseListener: true,
            generateBaseVisitor: true,
            generateInterpreterData: true,

            // Declaration files (e.g. C++ headers) were always generated for targets which use them.
            generateDeclarationFile: generator?.needsDeclarationFile === true,
        },
        messageFormatOptions: {
            longMessages: parameters.longMessages,
            warningsAreErrors: parameters.warningsAreErrors,
        },

        forceAtn: parameters.forceAtn,
        log: parameters.log,
        generators: generator ? [generator] : [],
        grammarOptions: parameters.define,
    });
};
