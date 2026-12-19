/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IGenerationOptions } from "../config/config.js";
import { Grammar } from "../tool/Grammar.js";
import { CodeGenerator } from "./CodeGenerator.js";

/** The parameters for creating a code generation pipeline. */
interface ICodeGenPipelineParameters {
    /** The grammar to generate code for. */
    grammar: Grammar;

    /** The code generator for the grammar. */
    gen: CodeGenerator;

    /** The generation options. */
    options: IGenerationOptions;
}

/** The parameters for writing a generated recognizer. */
interface IWriteRecognizerParameters {
    /** The generated code. */
    generatedText: string;

    /** The code generator which writes the file. */
    gen: CodeGenerator;

    /** Whether the code is for a declaration (header) file. */
    header: boolean;
}

export class CodeGenPipeline {
    private readonly g: Grammar;
    private readonly codeGenerator: CodeGenerator;
    private options: IGenerationOptions;

    public constructor({ grammar, gen, options }: ICodeGenPipelineParameters) {
        this.g = grammar;
        this.codeGenerator = gen;
        this.options = options;
    }

    public process(): void {
        const errorsBeforeCopy = this.g.tool.errorManager.errors;
        this.codeGenerator.copySourceVocabFile();
        if (this.g.tool.errorManager.errors > errorsBeforeCopy) {
            return;
        }

        // When target code generation is disabled, only language-agnostic artifacts are written.
        if (this.g.isCodeGenerationDisabled()) {
            this.codeGenerator.writeVocabFile();

            return;
        }

        // All templates are generated in memory to report the most complete error information possible, but actually
        // writing output files stops after the first error is reported.
        const errorCount = this.g.tool.errorManager.errors;

        // Base listeners and visitors are only generated for targets which have them. In languages like TypeScript
        // the listener and visitor classes already have empty default implementations.
        const targetGenerator = this.codeGenerator.targetGenerator;
        const generateBaseListener = this.options.generateBaseListener && targetGenerator.wantsBaseListener;
        const generateBaseVisitor = this.options.generateBaseVisitor && targetGenerator.wantsBaseVisitor;

        if (this.g.isLexer()) {
            if (this.options.generateDeclarationFile) {
                const lexer = this.codeGenerator.generateLexer(this.options, true); // Header file if needed.
                if (this.g.tool.errorManager.errors === errorCount) {
                    this.writeRecognizer({ generatedText: lexer, gen: this.codeGenerator, header: true });
                }
            }

            const lexer = this.codeGenerator.generateLexer(this.options, false);
            if (this.g.tool.errorManager.errors === errorCount) {
                this.writeRecognizer({ generatedText: lexer, gen: this.codeGenerator, header: false });
            }
        } else {
            if (this.options.generateDeclarationFile) {
                const parser = this.codeGenerator.generateParser(this.options, true);
                if (this.g.tool.errorManager.errors === errorCount) {
                    this.writeRecognizer({ generatedText: parser, gen: this.codeGenerator, header: true });
                }
            }

            const parser = this.codeGenerator.generateParser(this.options, false);
            if (this.g.tool.errorManager.errors === errorCount) {
                this.writeRecognizer({ generatedText: parser, gen: this.codeGenerator, header: false });
            }

            if (this.options.generateListener) {
                if (this.options.generateDeclarationFile) {
                    const listener = this.codeGenerator.generateListener(this.options, true);
                    if (this.g.tool.errorManager.errors === errorCount) {
                        this.codeGenerator.writeListener(listener, true);
                    }
                }

                const listener = this.codeGenerator.generateListener(this.options, false);
                if (this.g.tool.errorManager.errors === errorCount) {
                    this.codeGenerator.writeListener(listener, false);
                }

                if (generateBaseListener) {
                    if (this.options.generateDeclarationFile) {
                        const baseListener = this.codeGenerator.generateBaseListener(this.options, true);
                        if (this.g.tool.errorManager.errors === errorCount) {
                            this.codeGenerator.writeBaseListener(baseListener, true);
                        }
                    }

                    const baseListener = this.codeGenerator.generateBaseListener(this.options, false);
                    if (this.g.tool.errorManager.errors === errorCount) {
                        this.codeGenerator.writeBaseListener(baseListener, false);
                    }
                }
            }

            if (this.options.generateVisitor) {
                if (this.options.generateDeclarationFile) {
                    const visitor = this.codeGenerator.generateVisitor(this.options, true);
                    if (this.g.tool.errorManager.errors === errorCount) {
                        this.codeGenerator.writeVisitor(visitor, true);
                    }
                }

                const visitor = this.codeGenerator.generateVisitor(this.options, false);
                if (this.g.tool.errorManager.errors === errorCount) {
                    this.codeGenerator.writeVisitor(visitor, false);
                }

                if (generateBaseVisitor) {
                    if (this.options.generateDeclarationFile) {
                        const baseVisitor = this.codeGenerator.generateBaseVisitor(this.options, true);
                        if (this.g.tool.errorManager.errors === errorCount) {
                            this.codeGenerator.writeBaseVisitor(baseVisitor, true);
                        }
                    }

                    const baseVisitor = this.codeGenerator.generateBaseVisitor(this.options, false);
                    if (this.g.tool.errorManager.errors === errorCount) {
                        this.codeGenerator.writeBaseVisitor(baseVisitor, false);
                    }
                }
            }
        }

        this.codeGenerator.writeVocabFile();
    }

    protected writeRecognizer({ generatedText, gen, header }: IWriteRecognizerParameters): void {
        gen.writeRecognizer(generatedText, header);
    }
}
