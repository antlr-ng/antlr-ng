/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ATNSerializer } from "antlr4ng";

import { Constants } from "../Constants.js";
import { Grammar } from "../tool/Grammar.js";
import { IssueCode } from "../tool/Issues.js";
import { OutputModelController } from "./OutputModelController.js";
import { ParserFactory } from "./ParserFactory.js";

import type { IGenerationOptions } from "../config/config.js";
import { basename, dirname } from "../support/fs-helpers.js";
import { convertArrayToString } from "../support/helpers.js";
import { DOTGenerator } from "../tool/DOTGenerator.js";
import { LexerGrammar } from "../tool/LexerGrammar.js";
import type { ITargetGenerator } from "./ITargetGenerator.js";
import type { ToolLanguage } from "./TargetLanguage.js";

export { noTargetLanguage, targetLanguages } from "./TargetLanguage.js";
export type { NoLanguage, SupportedLanguage, ToolLanguage } from "./TargetLanguage.js";

/** The parameters for creating a code generator. */
interface ICodeGeneratorParameters {
    /** The grammar to generate code for. */
    grammar: Grammar;

    /**
     * The generator for the target code. Without one, only the language independent files (interpreter data, token
     * vocabulary, ATN diagrams) can be written.
     */
    targetGenerator?: ITargetGenerator;

    /** The generation options. */
    generationOptions: IGenerationOptions;
}

/** Language identifiers are re-exported here for backwards compatibility. */
/**
 * The grammar language, which may be set to `None` for metadata-only output.
 * The `None` value is reserved for runs which only generate language-independent metadata.
 * The metadata remains target independent, even when a generator is configured for the run.
 */
/** General controller for code gen. */
export class CodeGenerator {
    public readonly language: ToolLanguage;
    public readonly generationOptions: IGenerationOptions;

    private g: Grammar;
    private readonly generator?: ITargetGenerator;

    /**
     * @param parameters The grammar, the optional target generator and the generation options.
     */
    public constructor(parameters: ICodeGeneratorParameters) {
        const { grammar, targetGenerator, generationOptions } = parameters;

        this.g = grammar;
        this.generator = targetGenerator;
        this.generationOptions = generationOptions;
        this.language = this.g.getLanguage();
    }

    /**
     * @returns The generator for the target code.
     *
     * @throws {Error} If no generator was given.
     */
    public get targetGenerator(): ITargetGenerator {
        if (!this.generator) {
            throw new Error("Target code can only be generated with a target generator.");
        }

        return this.generator;
    }

    public generateLexer(options: IGenerationOptions, declaration?: boolean): string {
        this.ensureAtnExists();
        declaration ??= false;

        const model = this.createController(options.atn).buildLexerOutputModel(declaration);

        return this.targetGenerator.renderLexerFile({ file: model, declaration, options });
    }

    public generateParser(options: IGenerationOptions, declaration?: boolean): string {
        this.ensureAtnExists();
        declaration ??= false;

        const model = this.createController(this.g.tool.toolConfiguration.forceAtn)
            .buildParserOutputModel(declaration, options);

        return this.targetGenerator.renderParserFile({ file: model, declaration, options });
    }

    public generateListener(options: IGenerationOptions, declaration?: boolean): string {
        this.ensureAtnExists();
        declaration ??= false;

        const model = this.createController().buildListenerOutputModel(declaration);

        return this.targetGenerator.renderListenerFile({ file: model, declaration, options });
    }

    public generateBaseListener(options: IGenerationOptions, declaration?: boolean): string {
        this.ensureAtnExists();
        declaration ??= false;

        const model = this.createController().buildBaseListenerOutputModel(declaration);

        return this.targetGenerator.renderBaseListenerFile({ file: model, declaration, options });
    }

    public generateVisitor(options: IGenerationOptions, declaration?: boolean): string {
        this.ensureAtnExists();
        declaration ??= false;

        const model = this.createController().buildVisitorOutputModel(declaration);

        return this.targetGenerator.renderVisitorFile({ file: model, declaration, options });
    }

    public generateBaseVisitor(options: IGenerationOptions, declaration?: boolean): string {
        this.ensureAtnExists();
        declaration ??= false;

        const model = this.createController().buildBaseVisitorOutputModel(declaration);

        return this.targetGenerator.renderBaseVisitorFile({ file: model, declaration, options });
    }

    public generateInterpreterData(g: Grammar): void {
        let content = "";

        content += "token literal names:\n";
        let names = g.getTokenLiteralNames();
        content += names.reduce((previousValue, currentValue) => {
            return previousValue + (currentValue ?? "null") + "\n";
        }, "") + "\n";

        content += "token symbolic names:\n";
        names = g.getTokenSymbolicNames();
        content += names.reduce((previousValue, currentValue) => {
            return previousValue + (currentValue ?? "null") + "\n";
        }, "") + "\n";

        content += "rule names:\n";
        names = g.getRuleNames();
        content += names.reduce((previousValue, currentValue) => {
            return previousValue + (currentValue ?? "null") + "\n";
        }, "") + "\n";

        if (g.isLexer()) {
            content += "channel names:\n";
            content += "DEFAULT_TOKEN_CHANNEL\n";
            content += "HIDDEN\n";

            // Custom channels start at value 2, so the list has empty slots for the two predefined channels. Write
            // them as "null", like ANTLR4 does, because an empty line ends the section. As in ANTLR4, the section is
            // not indexed by channel value: the predefined names come first, so the first custom channel is at index 4.
            const channelNames: Array<string | undefined> = g.channelValueToNameList;
            for (const name of channelNames) {
                content += (name ?? "null") + "\n";
            }
            content += "\n";

            content += "mode names:\n";

            if (this.g instanceof LexerGrammar) {
                content += [...this.g.modes.keys()].join("\n") + "\n";
            }
        }
        content += "\n";

        const serializedATN = ATNSerializer.getSerialized(g.atn!);
        content += "atn:\n";
        content += convertArrayToString(serializedATN);

        let fileName = "";
        try {
            fileName = this.getOutputFile(g, g.name + ".interp");
            this.g.tool.fileSystem.writeFileSync(fileName, content);
        } catch (cause) {
            if (cause instanceof Error) {
                this.g.tool.errorManager.toolError(IssueCode.CannotWriteFile, cause, fileName, cause.message);
            } else {
                throw cause;
            }
        }
    }

    /**
     * Generates .dot files for all rules in the grammar and its imports.
     *
     * @param g The grammar to generate the .dot files for.
     */
    public generateATNDotFiles(g: Grammar): void {
        const dotGenerator = new DOTGenerator(g);
        const grammars = new Array<Grammar>();
        grammars.push(g);
        const imported = g.getAllImportedGrammars();
        grammars.push(...imported);

        for (const ig of grammars) {
            for (const r of ig.rules.values()) {
                let fileName = "";
                try {
                    const dot = dotGenerator.getDOTFromState({
                        startState: g.atn!.ruleToStartState[r.index]!, isLexer: g.isLexer(),
                    });
                    const name = r.g.name + "." + r.name;
                    fileName = this.getOutputFile(g, name + ".dot");
                    this.g.tool.fileSystem.writeFileSync(fileName, dot);
                } catch (cause) {
                    if (cause instanceof Error) {
                        this.g.tool.errorManager.toolError(IssueCode.CannotWriteFile, cause, fileName, cause.message);
                    }

                    throw cause;
                }
            }
        }
    }

    public writeRecognizer(generatedText: string, header: boolean): void {
        this.writeFile(generatedText, this.getRecognizerFileName(header));
    }

    public writeListener(generatedText: string, header: boolean): void {
        this.writeFile(generatedText, this.getListenerFileName(header));
    }

    public writeBaseListener(generatedText: string, header: boolean): void {
        this.writeFile(generatedText, this.getBaseListenerFileName(header));
    }

    public writeVisitor(generatedText: string, header: boolean): void {
        this.writeFile(generatedText, this.getVisitorFileName(header));
    }

    public writeBaseVisitor(generatedText: string, header: boolean): void {
        this.writeFile(generatedText, this.getBaseVisitorFileName(header));
    }

    /**
     * Writes out the vocab interchange file, used by antlr-ng.
     * Does not change per target.
     */
    public writeVocabFile(): void {
        const fileName = this.getVocabFileName();
        if (fileName) {
            const tokenVocabSerialization = this.g.getTokenVocabOutput();
            this.writeFile(tokenVocabSerialization, fileName);
        }
    }

    /**
     * Copies the token vocabulary file that the grammar loaded from its folder to the output directory, unless there
     * is one already. From then on the tool and build tools use that copy (see `BuildDependencyGenerator`).
     */
    public copySourceVocabFile(): void {
        const source = this.g.sourceVocabFile;
        const vocabName = this.g.getOptionString("tokenVocab");
        if (source === undefined || vocabName === undefined || !this.generationOptions.outputDirectory) {
            return;
        }

        // Like generated vocabularies, the copy is written to the output directory itself, without the folder of a
        // path-qualified vocabulary (e.g. `tokenVocab = 'sub/V'` is copied to `out/V.tokens`).
        const outputDirectory = this.generationOptions.outputDirectory;
        const target = outputDirectory + "/" + basename(vocabName) + Constants.VocabFileExtension;
        try {
            const fs = this.g.tool.fileSystem;
            if (!fs.existsSync(target)) {
                fs.mkdirSync(outputDirectory, { recursive: true });
                fs.writeFileSync(target, fs.readFileSync(source, "utf8"), { encoding: "utf8" });
                this.g.tool.copiedVocabFiles.set(this.g.tool.getCanonicalPath(target), source);
            }
        } catch (cause) {
            if (cause instanceof Error) {
                this.g.tool.errorManager.toolError(IssueCode.CannotWriteFile, cause, target, cause.message);
            } else {
                throw cause;
            }
        }
    }

    public writeFile(code: string, fileName: string): void {
        try {
            fileName = this.getOutputFile(this.g, fileName);
            this.g.tool.fileSystem.writeFileSync(fileName, code, { encoding: "utf8" });
        } catch (cause) {
            if (cause instanceof Error) {
                this.g.tool.errorManager.toolError(IssueCode.CannotWriteFile, cause, fileName, cause.message);
            } else {
                throw cause;
            }
        }
    }

    public getRecognizerFileName(declarationFile?: boolean): string {
        return this.targetGenerator.getRecognizerFileName({
            forDeclarationFile: declarationFile ?? false,
            recognizerName: this.g.getRecognizerName(),
            isLexer: this.g.isLexer(),
        });
    }

    public getListenerFileName(declarationFile?: boolean): string {
        return this.targetGenerator.getListenerFileName(declarationFile ?? false, this.g.name);
    }

    public getVisitorFileName(declarationFile?: boolean): string {
        return this.targetGenerator.getVisitorFileName(declarationFile ?? false, this.g.name);
    }

    public getBaseListenerFileName(declarationFile?: boolean): string {
        return this.targetGenerator.getBaseListenerFileName(declarationFile ?? false, this.g.name);
    }

    public getBaseVisitorFileName(declarationFile?: boolean): string {
        return this.targetGenerator.getBaseVisitorFileName(declarationFile ?? false, this.g.name);
    }

    /**
     * What is the name of the vocab file generated for this grammar?
     *
     * @returns undefined if no ".tokens" file should be generated.
     */
    public getVocabFileName(): string | undefined {
        return this.g.name + Constants.VocabFileExtension;
    }

    /**
     * @returns the location where antlr-ng will generate output files for a given grammar.
     * This is either the output directory specified in the configuration or the directory of the input file.
     *
     * @param fileNameWithPath path to input source.
     */
    public getOutputDirectory(fileNameWithPath: string): string {
        if (this.generationOptions.outputDirectory) {
            return this.generationOptions.outputDirectory;
        }

        return dirname(fileNameWithPath);
    }

    /**
     * This method is used by all code generators that create output files. If the specified outputDir is not present
     * it will be created (recursively).
     *
     * If the output path is relative, it will be resolved relative to the current working directory.
     *
     * If no output dir is specified, then just write to the directory where the grammar file was found.
     *
     * @param g The grammar for which we are generating a file.
     * @param fileName The name of the file to generate.
     *
     * @returns The full path to the output file.
     */
    private getOutputFile(g: Grammar, fileName: string): string {
        const outputDir = this.getOutputDirectory(g.fileName);
        const outputFile = outputDir + "/" + fileName;

        const fs = this.g.tool.fileSystem;
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        return outputFile;
    }

    private createController(forceAtn?: boolean): OutputModelController {
        const factory = new ParserFactory({ gen: this, grammar: this.g, forceAtn });
        const controller = new OutputModelController({
            factory, errorManager: this.g.tool.errorManager, grammar: this.g,
        });
        factory.controller = controller;

        return controller;
    }

    private ensureAtnExists(): void {
        if (this.g.atn === undefined) {
            throw new Error("ATN is undefined.");
        }
    }

}
