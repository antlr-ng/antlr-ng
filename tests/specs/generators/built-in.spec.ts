/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, it } from "vitest";

import { defineConfig, Grammar, LexerGrammar, type ITargetGenerator } from "@antlr-ng/antlr-ng";

import { CppTargetGenerator } from "../../../src/CppTargetGenerator.js";
import { CSharpTargetGenerator } from "../../../src/CSharpTargetGenerator.js";
import { DartTargetGenerator } from "../../../src/DartTargetGenerator.js";
import { GoTargetGenerator } from "../../../src/GoTargetGenerator.js";
import { JavaTargetGenerator } from "../../../src/JavaTargetGenerator.js";
import { PHPTargetGenerator } from "../../../src/PHPTargetGenerator.js";
import { Python3TargetGenerator } from "../../../src/Python3TargetGenerator.js";
import { SwiftTargetGenerator } from "../../../src/SwiftTargetGenerator.js";
import { TypeScriptTargetGenerator } from "../../../src/TypeScriptTargetGenerator.js";
import { fileSystem } from "../../support/TestHelper.js";

const generatedRoot = fileURLToPath(new URL("../../generated/mysql", import.meta.url));

describe("Test built-in generators", () => {
    const copyFile = async (name: string, targetDir: string): Promise<void> => {
        const generated = fileSystem.readFileSync(`/out/${name}`, "utf-8");
        await writeFile(resolve(targetDir, name), generated);
    };

    const copyCodeFile = async (name: string, generator: ITargetGenerator, targetDir: string) => {
        await copyFile(`${name}${generator.codeFileExtension}`, targetDir);
        if (generator.needsDeclarationFile) {
            const headerExt = generator.declarationFileExtension;
            await copyFile(`${name}${headerExt}`, targetDir);
        }
    };

    it("test TypeScript generator", async () => {
        const tsGenerator = new TypeScriptTargetGenerator(false);
        tsGenerator.setUp();

        const targetDir = resolve(generatedRoot, tsGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: false,
                generateBaseListener: false,
                generateBaseVisitor: false,
                package: "antlr4",
                predicateSyntax: "legacy",
            },
            generators: [tsGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        await copyCodeFile("MySQLLexer", tsGenerator, targetDir);
        await copyCodeFile("MySQLParser", tsGenerator, targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyCodeFile("MySQLParserListener", tsGenerator, targetDir);
            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseListener", tsGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyCodeFile("MySQLParserVisitor", tsGenerator, targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseVisitor", tsGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.

    it("test C++ generator", async () => {
        const cppGenerator: ITargetGenerator = new CppTargetGenerator(false, { exportMacro: "ANTLR4CPP_PUBLIC", });
        cppGenerator.setUp();

        const targetDir = resolve(generatedRoot, cppGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: true,
                generateBaseListener: true,
                generateBaseVisitor: true,
                package: "antlr4",
                predicateSyntax: "legacy",
            },
            generators: [cppGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        await copyCodeFile("MySQLLexer", cppGenerator, targetDir);
        await copyCodeFile("MySQLParser", cppGenerator, targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyCodeFile("MySQLParserListener", cppGenerator, targetDir);
            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseListener", cppGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyCodeFile("MySQLParserVisitor", cppGenerator, targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseVisitor", cppGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.

    it("test C# generator", async () => {
        const csharpGenerator: ITargetGenerator = new CSharpTargetGenerator(false);
        csharpGenerator.setUp();

        const targetDir = resolve(generatedRoot, csharpGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: true,
                generateBaseListener: true,
                generateBaseVisitor: true,
                package: "antlr4",
                predicateSyntax: "legacy",
            },
            generators: [csharpGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        await copyCodeFile("MySQLLexer", csharpGenerator, targetDir);
        await copyCodeFile("MySQLParser", csharpGenerator, targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyCodeFile("MySQLParserListener", csharpGenerator, targetDir);
            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseListener", csharpGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyCodeFile("MySQLParserVisitor", csharpGenerator, targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseVisitor", csharpGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.

    it("test Go generator", async () => {
        const goGenerator: ITargetGenerator = new GoTargetGenerator(false);
        goGenerator.setUp();

        const targetDir = resolve(generatedRoot, goGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: false,
                generateBaseListener: true,
                generateBaseVisitor: true,
                package: "parser",
                predicateSyntax: "legacy",
            },
            generators: [goGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        // Go uses its own file naming scheme (e.g. mysql_lexer.go), so we ask the generator for the names.
        await copyFile(goGenerator.getRecognizerFileName({
            forDeclarationFile: false, recognizerName: "MySQLLexer",
        }), targetDir);
        await copyFile(goGenerator.getRecognizerFileName({
            forDeclarationFile: false, recognizerName: "MySQLParser",
        }), targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyFile(goGenerator.getListenerFileName(false, "MySQLParser"), targetDir);
            if (configuration.generationOptions.generateBaseListener) {
                await copyFile(goGenerator.getBaseListenerFileName(false, "MySQLParser"), targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyFile(goGenerator.getVisitorFileName(false, "MySQLParser"), targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyFile(goGenerator.getBaseVisitorFileName(false, "MySQLParser"), targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.

    it("test PHP generator", async () => {
        const phpGenerator: ITargetGenerator = new PHPTargetGenerator(false);
        phpGenerator.setUp();

        const targetDir = resolve(generatedRoot, phpGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: false,
                generateBaseListener: true,
                generateBaseVisitor: true,
                package: "MySQL",
                predicateSyntax: "legacy",
            },
            generators: [phpGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        await copyCodeFile("MySQLLexer", phpGenerator, targetDir);
        await copyCodeFile("MySQLParser", phpGenerator, targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyCodeFile("MySQLParserListener", phpGenerator, targetDir);
            if (configuration.generationOptions.generateBaseListener) {
                await copyCodeFile("MySQLParserBaseListener", phpGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyCodeFile("MySQLParserVisitor", phpGenerator, targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseVisitor", phpGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.

    it("test Swift generator", async () => {
        const swiftGenerator: ITargetGenerator = new SwiftTargetGenerator(false);
        swiftGenerator.setUp();

        const targetDir = resolve(generatedRoot, swiftGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: false,
                generateBaseListener: true,
                generateBaseVisitor: true,
                package: "antlr4",
                predicateSyntax: "legacy",
            },
            generators: [swiftGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        await copyCodeFile("MySQLLexer", swiftGenerator, targetDir);
        await copyCodeFile("MySQLParser", swiftGenerator, targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyCodeFile("MySQLParserListener", swiftGenerator, targetDir);
            if (configuration.generationOptions.generateBaseListener) {
                await copyCodeFile("MySQLParserBaseListener", swiftGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyCodeFile("MySQLParserVisitor", swiftGenerator, targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseVisitor", swiftGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.

    it("test Python3 generator", async () => {
        const pythonGenerator: ITargetGenerator = new Python3TargetGenerator(false);
        pythonGenerator.setUp();

        const targetDir = resolve(generatedRoot, pythonGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: false,
                generateBaseListener: false,
                generateBaseVisitor: false,
                package: "antlr4",
                predicateSyntax: "legacy",
            },
            generators: [pythonGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        await copyCodeFile("MySQLLexer", pythonGenerator, targetDir);
        await copyCodeFile("MySQLParser", pythonGenerator, targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyCodeFile("MySQLParserListener", pythonGenerator, targetDir);
            if (configuration.generationOptions.generateBaseListener) {
                await copyCodeFile("MySQLParserBaseListener", pythonGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyCodeFile("MySQLParserVisitor", pythonGenerator, targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseVisitor", pythonGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.

    it("test Java generator", async () => {
        const javaGenerator: ITargetGenerator = new JavaTargetGenerator(false);
        javaGenerator.setUp();

        const targetDir = resolve(generatedRoot, javaGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: false,
                generateBaseListener: true,
                generateBaseVisitor: true,
                package: "MySQL",
                predicateSyntax: "legacy",
            },
            generators: [javaGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        await copyCodeFile("MySQLLexer", javaGenerator, targetDir);
        await copyCodeFile("MySQLParser", javaGenerator, targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyCodeFile("MySQLParserListener", javaGenerator, targetDir);
            if (configuration.generationOptions.generateBaseListener) {
                await copyCodeFile("MySQLParserBaseListener", javaGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyCodeFile("MySQLParserVisitor", javaGenerator, targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseVisitor", javaGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.

    it("test Dart generator", async () => {
        const dartGenerator: ITargetGenerator = new DartTargetGenerator(false);
        dartGenerator.setUp();

        const targetDir = resolve(generatedRoot, dartGenerator.language);

        await mkdir(targetDir, { recursive: true });

        const configuration = defineConfig({
            grammarFiles: ["MySQLLexer.g4", "MySQLParser.g4"],
            generationOptions: {
                outputDirectory: "/out",
                generateListener: true,
                generateVisitor: true,
                generateInterpreterData: true,
                generateDeclarationFile: false,
                generateBaseListener: true,
                generateBaseVisitor: true,
                package: "mysql",
                predicateSyntax: "legacy",
            },
            generators: [dartGenerator],
        });

        let grammarPath = fileURLToPath(new URL("../../grammars/MySQLLexer.g4", import.meta.url));
        let grammarText = await readFile(grammarPath, "utf8");
        const lg = new LexerGrammar(grammarText, undefined, fileSystem);
        lg.fileName = "MySQLLexer.g4";
        lg.tool.process(lg, configuration, true);

        grammarPath = fileURLToPath(new URL("../../grammars/MySQLParser.g4", import.meta.url));
        grammarText = await readFile(grammarPath, "utf8");
        const g = new Grammar(grammarText, undefined, fileSystem);
        g.fileName = "MySQLParser.g4";
        g.tool.process(g, configuration, true);

        await copyCodeFile("MySQLLexer", dartGenerator, targetDir);
        await copyCodeFile("MySQLParser", dartGenerator, targetDir);

        if (configuration.generationOptions.generateListener) {
            await copyCodeFile("MySQLParserListener", dartGenerator, targetDir);
            if (configuration.generationOptions.generateBaseListener) {
                await copyCodeFile("MySQLParserBaseListener", dartGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateVisitor) {
            await copyCodeFile("MySQLParserVisitor", dartGenerator, targetDir);

            if (configuration.generationOptions.generateBaseVisitor) {
                await copyCodeFile("MySQLParserBaseVisitor", dartGenerator, targetDir);
            }
        }

        if (configuration.generationOptions.generateInterpreterData) {
            await copyFile("MySQLLexer.interp", targetDir);
            await copyFile("MySQLParser.interp", targetDir);
        }

        // Tokens files.
        await copyFile("MySQLLexer.tokens", targetDir);
        await copyFile("MySQLParser.tokens", targetDir);
    }, 120000); // The MySQL parser is large, which can exceed the default timeout when tests run concurrently.
});
