/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { join } from "node:path";

import { defineConfig, type IGenerationOptions, type IToolConfiguration, Tool } from "@antlr-ng/antlr-ng";
import { TypeScriptTargetGenerator } from "../../src/TypeScriptTargetGenerator.js";
import { fileSystem } from "./TestHelper.js";
import { ErrorQueue } from "./ErrorQueue.js";

/** The outcome of a full tool run on one or more grammars. */
export interface IGenerationResult {
    /** All issues reported during the run. */
    queue: ErrorQueue;

    /** All generated files, keyed by their base name. */
    files: Map<string, string>;

    /** The number of errors. */
    errorCount: number;

    /** The return value of `Tool.generate`. */
    success: boolean;
}

/** A single grammar to process, given as file name and content. */
export interface IGrammarSource {
    name: string;
    content: string;

    /** An imported grammar, which is only made available to the tool, but not processed itself. */
    library?: boolean;
}

export const tsGenerator = new TypeScriptTargetGenerator(false);
tsGenerator.setUp();

/**
 * Determines the file name for a grammar from its header line.
 *
 * @param grammar The grammar text.
 *
 * @returns The file name (grammar name + .g4).
 */
export const nameFromGrammar = (grammar: string): string => {
    const match = /^\s*(?:lexer\s+|parser\s+)?grammar\s+(\w+)\s*;/m.exec(grammar);

    return (match?.[1] ?? "A") + ".g4";
};

let workDirectoryCounter = 0;

/**
 * Runs the complete tool pipeline on the given grammars using the TypeScript target.
 *
 * @param grammars The grammars to process.
 * @param options Optional generation options.
 * @param configure Optional callback to tweak the configuration.
 *
 * @returns The collected issues and all generated files.
 */
export const generate = (grammars: IGrammarSource[] | string, options?: Partial<IGenerationOptions>,
    configure?: (config: IToolConfiguration) => void): IGenerationResult => {
    const sources = typeof grammars === "string" ? [{ name: nameFromGrammar(grammars), content: grammars }] : grammars;
    const workDir = `/coverage-${workDirectoryCounter++}`;
    fileSystem.mkdirSync(workDir, { recursive: true });

    try {
        const grammarFiles: string[] = [];
        for (const source of sources) {
            const path = join(workDir, source.name);
            fileSystem.writeFileSync(path, source.content);
            if (!source.library) {
                grammarFiles.push(path);
            }
        }

        const config = defineConfig({
            grammarFiles,
            lib: workDir,
            generationOptions: {
                ...options,
                outputDirectory: workDir,
                predicateSyntax: options?.predicateSyntax ?? "legacy",
            },
            generators: [tsGenerator],
        });
        configure?.(config);

        const tool = new Tool(fileSystem);
        const queue = new ErrorQueue(tool.errorManager);
        tool.errorManager.addListener(queue);
        const success = tool.generate(config);

        const files = new Map<string, string>();
        const entries = fileSystem.readdirSync(workDir, "utf-8");
        for (const entry of entries) {
            const fullPath = join(workDir, entry);
            if (fileSystem.statSync(fullPath).isFile()) {
                files.set(entry, fileSystem.readFileSync(fullPath, "utf8"));
            }
        }

        return { queue, files, errorCount: tool.errorManager.errors, success };
    } finally {
        fileSystem.rmSync(workDir, { recursive: true, force: true });
    }
};

/**
 * Returns the generated parser file content for a combined/parser grammar.
 *
 * @param result The generation result.
 * @param grammarName The name of the grammar.
 *
 * @returns The content of the parser file.
 */
export const parserOf = (result: IGenerationResult, grammarName: string): string => {
    const content = result.files.get(`${grammarName}Parser.ts`) ?? result.files.get(`${grammarName}.ts`);
    if (content === undefined) {
        throw new Error(`No parser generated for ${grammarName}. Files: ${[...result.files.keys()].join(", ")}; ` +
            `issues: ${result.queue.toString(true)}`);
    }

    return content;
};

/**
 * Returns the generated lexer file content for a combined/lexer grammar.
 *
 * @param result The generation result.
 * @param grammarName The name of the grammar.
 *
 * @returns The content of the lexer file.
 */
export const lexerOf = (result: IGenerationResult, grammarName: string): string => {
    const content = result.files.get(`${grammarName}Lexer.ts`) ?? result.files.get(`${grammarName}.ts`);
    if (content === undefined) {
        throw new Error(`No lexer generated for ${grammarName}. Files: ${[...result.files.keys()].join(", ")}; ` +
            `issues: ${result.queue.toString(true)}`);
    }

    return content;
};
