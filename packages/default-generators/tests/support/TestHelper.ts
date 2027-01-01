/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import {
    defineConfig, Grammar, LexerGrammar, MemoryFileSystem,
    type IFileSystem, type ITargetGenerator, type IToolConfiguration,
} from "@antlr-ng/antlr-ng";

export const fileSystem: IFileSystem = new MemoryFileSystem();

/**
 * Joins values to a comma separated list inside square brackets.
 *
 * @param values The values to join.
 * @param separator The separator between the values.
 *
 * @returns The formatted list.
 */
export const convertArrayToString = <T>(values: T[], separator = ", "): string => {
    return `[${values.join(separator)}]`;
};

let outputDirectoryCounter = 0;

const nextOutputDirectory = (): string => {
    const directory = `/generator-test-${outputDirectoryCounter++}`;
    fileSystem.mkdirSync(directory, { recursive: true });

    return directory;
};

const prepareConfig = (generator: ITargetGenerator, config: IToolConfiguration | undefined,
    outputDirectory: string): IToolConfiguration => {
    const base = config ?? defineConfig({ generators: [generator] });

    return {
        ...base,
        grammarFiles: [],
        generators: [generator],
        generationOptions: {
            ...base.generationOptions,
            outputDirectory,
            predicateSyntax: config?.generationOptions.predicateSyntax ?? "legacy",
        },
    };
};

const readRecognizer = (generator: ITargetGenerator, grammar: Grammar,
    outputDirectory: string): string => {
    if (grammar.tool.getNumErrors() > 0) {
        throw new Error(`Code generation for ${grammar.name} reported ${grammar.tool.getNumErrors()} errors.`);
    }

    const fileName = generator.getRecognizerFileName({
        forDeclarationFile: false,
        recognizerName: grammar.getRecognizerName(),
        isLexer: grammar.isLexer(),
    });
    try {
        return fileSystem.readFileSync(`${outputDirectory}/${fileName}`, "utf-8");
    } finally {
        fileSystem.rmSync(outputDirectory, { recursive: true, force: true });
    }
};

/**
 * Generates the parser code for a combined or parser grammar with the given generator.
 *
 * @param generator The target generator to use.
 * @param grammarText The grammar text.
 * @param config An optional configuration whose generation options are used.
 *
 * @returns The generated parser code.
 */
export const generateParserCode = (generator: ITargetGenerator, grammarText: string,
    config?: IToolConfiguration): string => {
    const outputDirectory = nextOutputDirectory();
    const runConfig = prepareConfig(generator, config, outputDirectory);
    const grammar = new Grammar(grammarText, undefined, fileSystem);
    grammar.tool.process(grammar, runConfig, true);

    return readRecognizer(generator, grammar, outputDirectory);
};

/**
 * Generates the lexer code for a lexer grammar with the given generator.
 *
 * @param generator The target generator to use.
 * @param grammarText The lexer grammar text.
 * @param config An optional configuration whose generation options are used.
 *
 * @returns The generated lexer code.
 */
export const generateLexerCode = (generator: ITargetGenerator, grammarText: string,
    config?: IToolConfiguration): string => {
    const outputDirectory = nextOutputDirectory();
    const runConfig = prepareConfig(generator, config, outputDirectory);
    const grammar = new LexerGrammar(grammarText, undefined, fileSystem);
    grammar.tool.process(grammar, runConfig, true);

    return readRecognizer(generator, grammar, outputDirectory);
};
