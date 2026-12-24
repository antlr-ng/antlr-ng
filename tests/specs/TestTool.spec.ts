/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { basename } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { CharStream, CommonTokenStream, LexerInterpreter, SemanticContext } from "antlr4ng";

import type { ITargetGenerator } from "../../src/codegen/ITargetGenerator.js";
import { defineConfig, type IGenerationOptions, type IToolConfiguration } from "../../src/config/config.js";
import { TokenVocabParser } from "../../src/parse/TokenVocabParser.js";
import { BuildDependencyGenerator } from "../../src/tool/BuildDependencyGenerator.js";
import { ErrorManager } from "../../src/tool/ErrorManager.js";
import { Issue } from "../../src/tool/Issue.js";
import { IssueCode } from "../../src/tool/Issues.js";
import { ToolListener } from "../../src/tool/ToolListener.js";
import { generateRandomFilename } from "../../src/support/fs-helpers.js";
import { fileSystem } from "../support/TestFileSystem.js";
import { Grammar, LexerGrammar, Tool } from "../../src/tool/index.js";
import { ErrorQueue } from "../support/ErrorQueue.js";
import { dummyConfiguration, generate, testGenerator } from "../support/GenerationHelper.js";
import { TestTargetGenerator } from "../support/TestTargetGenerator.js";

describe("Tool coverage", () => {
    describe("BuildDependencyGenerator", () => {
        it("lists generated files and dependencies of a combined grammar", () => {
            const tool = new Tool(fileSystem);
            const g = new Grammar("grammar Dep;\noptions { tokenVocab = Other; }\na : A ;\nA : 'a' ;");
            g.fileName = "Dep.g4";

            const options = defineConfig({
                generationOptions: {
                    outputDirectory: "/tmp/out/",
                    generateListener: true,
                    generateVisitor: true,
                    generateBaseVisitor: true,
                },
            }).generationOptions;

            const generator = new BuildDependencyGenerator({
                tool, g, options, targetGenerator: testGenerator, libDir: "my lib",
            });
            expect(generator.getGenerator().targetGenerator).toBe(testGenerator);

            // The trailing slash of the output directory is not repeated. TypeScript has no base visitor, so
            // generateBaseVisitor adds nothing.
            expect(generator.getGeneratedFileList()).toEqual([
                "/tmp/out/DepParser.txt",
                "/tmp/out/Dep.tokens",
                "/tmp/out/DepLexer.txt",
                "/tmp/out/DepLexer.tokens",
                "/tmp/out/DepListener.txt",
                "/tmp/out/DepVisitor.txt",
            ]);

            const dependencies = generator.getDependencies().split("\n");
            expect(dependencies[1]).toBe("/tmp/out/DepParser.txt : Dep.g4");
            expect(dependencies).toHaveLength(7);
        });

        it("finds the token vocabulary where the tool reads it", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            const lib = `${dir}/my lib`;
            const out = `${dir}/out`;
            const source = `${dir}/my src`;
            for (const folder of [lib, out, source]) {
                fileSystem.mkdirSync(folder, { recursive: true });
            }

            try {
                const tool = new Tool(fileSystem);
                const g = new Grammar("parser grammar Dep;\noptions { tokenVocab = Other; }\na : A ;");
                g.fileName = `${source}/Dep.g4`;

                const options = defineConfig({ generationOptions: { outputDirectory: out } }).generationOptions;
                const generator = new BuildDependencyGenerator({
                    tool, g, options, targetGenerator: testGenerator, libDir: lib,
                });
                const escaped = (path: string): string => { return path.replaceAll(" ", "\\ "); };

                // Not generated yet (e.g. by the lexer of a lexer/parser pair in the same build): the vocabulary
                // will be in the output directory.
                expect(generator.getNonImportDependenciesFileList()).toEqual([`${out}/Other.tokens`]);
                expect(generator.getDependencies().split("\n")[0]).toBe(
                    `${escaped(source)}/Dep.g4: ${out}/Other.tokens`);

                // A vocabulary in the grammar's folder is copied to the output directory, where the tool reads it.
                // An existing copy (or a generated vocabulary) in the output directory takes precedence.
                fileSystem.writeFileSync(`${source}/Other.tokens`, "A=1\n");
                expect(generator.getNonImportDependenciesFileList()).toEqual([`${out}/Other.tokens`]);
                expect(generator.getDependencies().split("\n").slice(0, 2)).toEqual([
                    `${escaped(source)}/Dep.g4: ${out}/Other.tokens`,
                    `${out}/Other.tokens : ${escaped(source)}/Other.tokens`,
                ]);

                fileSystem.rmSync(`${source}/Other.tokens`);
                fileSystem.writeFileSync(`${out}/Other.tokens`, "A=1\n");
                expect(generator.getNonImportDependenciesFileList()).toEqual([`${out}/Other.tokens`]);

                // The lib directory comes first.
                fileSystem.writeFileSync(`${lib}/Other.tokens`, "A=1\n");
                expect(generator.getNonImportDependenciesFileList()).toEqual([`${escaped(lib)}/Other.tokens`]);

                // Make separates targets and prerequisites with spaces, so the spaces in the grammar's path and in
                // the lib directory are escaped.
                const dependencies = generator.getDependencies().split("\n");
                expect(dependencies).toEqual([
                    `${escaped(source)}/Dep.g4: ${escaped(lib)}/Other.tokens`,
                    `${out}/Dep.txt : ${escaped(source)}/Dep.g4`,
                    `${out}/Dep.tokens : ${escaped(source)}/Dep.g4`,
                ]);
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("copies a vocabulary from the grammar's folder to the output directory when generating code", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/src", { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/src/V.tokens", "ID=1\n");
                const grammar = "parser grammar P;\noptions { tokenVocab = V; }\na : ID ;\n";
                fileSystem.writeFileSync(dir + "/src/P.g4", grammar);
                const config = defineConfig({
                    grammarFiles: [dir + "/src/P.g4"],
                    lib: dir + "/lib",
                    generationOptions: { outputDirectory: dir + "/out" },
                    generators: [testGenerator],
                });

                // Processing without code generation (e.g. for an interpreter) writes nothing.
                const g = new Grammar(grammar, undefined, fileSystem);
                g.fileName = dir + "/src/P.g4";
                g.tool.process({ g, configuration: config, genCode: false });
                expect(g.tool.getNumErrors()).toBe(0);
                expect(fileSystem.existsSync(dir + "/out/V.tokens")).toBe(false);

                const tool = new Tool(fileSystem);
                expect(tool.generate(config)).toBe(true);
                expect(fileSystem.readFileSync(dir + "/out/V.tokens", "utf8")).toBe("ID=1\n");
                expect(fileSystem.existsSync(dir + "/out/P.txt")).toBe(true);

                // An existing vocabulary in the output directory is kept.
                fileSystem.writeFileSync(dir + "/out/V.tokens", "ID=1\nOTHER=2\n");
                expect(new Tool(fileSystem).generate(config)).toBe(true);
                expect(fileSystem.readFileSync(dir + "/out/V.tokens", "utf8")).toBe("ID=1\nOTHER=2\n");
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("copies a path-qualified vocabulary to the output directory itself", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/src/sub", { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/src/sub/V.tokens", "ID=1\n");
                fileSystem.writeFileSync(dir + "/src/P.g4",
                    "parser grammar P;\noptions { tokenVocab = 'sub/V'; }\na : ID ;\n");
                const config = defineConfig({
                    grammarFiles: [dir + "/src/P.g4"],
                    lib: dir + "/lib",
                    generationOptions: { outputDirectory: dir + "/out" },
                    generators: [testGenerator],
                });

                // Like generated vocabularies, the copy has no sub folder.
                expect(new Tool(fileSystem).generate(config)).toBe(true);
                expect(fileSystem.readFileSync(dir + "/out/V.tokens", "utf8")).toBe("ID=1\n");
                expect(fileSystem.existsSync(dir + "/out/sub")).toBe(false);

                // The tool uses the copy from now on, and the dependency list names it.
                const tool = new Tool(fileSystem);
                const g = tool.loadGrammar(dir + "/src/P.g4");
                const parser = new TokenVocabParser({ g, outputDirectory: dir + "/out", libDirectory: config.lib });
                expect(parser.load().get("ID")).toBe(1);
                expect(parser.sourceVocabFile).toBeUndefined();

                const generator = new BuildDependencyGenerator({
                    tool, g, options: config.generationOptions, targetGenerator: testGenerator, libDir: config.lib,
                });
                expect(generator.getDependencies().split("\n").slice(0, 2)).toEqual([
                    `${dir}/src/P.g4: ${dir}/out/V.tokens`,
                    `${dir}/out/V.tokens : ${dir}/src/sub/V.tokens`,
                ]);
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("reports a vocabulary which cannot be copied", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/src", { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/src/V.tokens", "ID=1\n");
                fileSystem.writeFileSync(dir + "/src/P.g4",
                    "parser grammar P;\noptions { tokenVocab = V; }\na : ID ;\n");

                // The parent of the output directory is a file, so the directory cannot be created.
                fileSystem.writeFileSync(dir + "/file", "");
                const config = defineConfig({
                    grammarFiles: [dir + "/src/P.g4"],
                    lib: dir + "/lib",
                    generationOptions: { outputDirectory: dir + "/file/out" },
                    generators: [testGenerator],
                });

                const tool = new Tool(fileSystem);
                const queue = new ErrorQueue(tool.errorManager);
                tool.errorManager.addListener(queue);
                expect(tool.generate(config)).toBe(false);
                expect(queue.errors.map((e) => { return e.code; })).toContain(IssueCode.CannotWriteFile);
                expect(queue.errors.map((e) => { return e.code; })).not.toContain(IssueCode.InternalError);
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("generates no files if the vocabulary cannot be copied", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/src", { recursive: true });
            const writeFileSync = fileSystem.writeFileSync.bind(fileSystem);
            const write = vi.spyOn(fileSystem, "writeFileSync").mockImplementation(
                (...args: Parameters<typeof writeFileSync>) => {
                    if (args[0] === dir + "/out/V.tokens") {
                        throw new Error("disk full");
                    }

                    writeFileSync(...args);
                });

            try {
                fileSystem.writeFileSync(dir + "/src/V.tokens", "ID=1\n");
                fileSystem.writeFileSync(dir + "/src/P.g4",
                    "parser grammar P;\noptions { tokenVocab = V; }\na : ID ;\n");
                const tool = new Tool(fileSystem);
                const queue = new ErrorQueue(tool.errorManager);
                tool.errorManager.addListener(queue);
                expect(tool.generate(defineConfig({
                    grammarFiles: [dir + "/src/P.g4"],
                    lib: dir + "/lib",
                    generationOptions: { outputDirectory: dir + "/out" },
                    generators: [testGenerator],
                }))).toBe(false);
                expect(queue.errors.map((e) => { return e.toString(); })).toEqual([
                    `error(${IssueCode.CannotWriteFile}): <unknown>::: cannot write file ${dir}/out/V.tokens: ` +
                    "disk full",
                ]);
                expect(fileSystem.readdirSync(dir + "/out")).toEqual([]);
            } finally {
                write.mockRestore();
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("reports grammars with the same name", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/a", { recursive: true });
            fileSystem.mkdirSync(dir + "/b", { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/a/T.g4", "grammar T;\na : 'a' ;\n");
                fileSystem.writeFileSync(dir + "/b/T.g4", "grammar T;\nb : 'b' ;\n");
                const config = defineConfig({
                    grammarFiles: [dir + "/a/T.g4", dir + "/b/T.g4", dir + "/a/T.g4", dir + "/b/../a/./T.g4"],
                    generationOptions: { outputDirectory: dir + "/out" },
                    generators: [testGenerator],
                });

                // The file listed twice (also with another spelling) is no duplicate, the grammar in another folder is.
                const tool = new Tool(fileSystem);
                const queue = new ErrorQueue(tool.errorManager);
                tool.errorManager.addListener(queue);
                expect(tool.generate(config)).toBe(false);
                expect(queue.errors.map((e) => { return e.toString(); })).toEqual([
                    `error(${IssueCode.DuplicateGrammarName}): ${dir}/b/T.g4:1:8: grammar T is already defined in ` +
                    `${dir}/a/T.g4; grammar names must be unique in a build`,
                ]);
                expect(fileSystem.existsSync(dir + "/out")).toBe(false);
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("reports a copied vocabulary which hides another one with the same name", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/a", { recursive: true });
            fileSystem.mkdirSync(dir + "/b", { recursive: true });
            fileSystem.mkdirSync(dir + "/c", { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/a/V.tokens", "ID=1\n");
                fileSystem.writeFileSync(dir + "/a/P.g4", "parser grammar P;\noptions { tokenVocab = V; }\na : ID ;\n");
                fileSystem.writeFileSync(dir + "/b/V.tokens", "NUM=1\n");
                fileSystem.writeFileSync(dir + "/b/Q.g4",
                    "parser grammar Q;\noptions { tokenVocab = V; }\nb : NUM ;\n");

                // R has no vocabulary in its folder, so it uses the copy.
                fileSystem.writeFileSync(dir + "/c/R.g4", "parser grammar R;\noptions { tokenVocab = V; }\nc : ID ;\n");

                const run = (...files: string[]): string[] => {
                    fileSystem.rmSync(dir + "/out", { recursive: true, force: true });
                    const tool = new Tool(fileSystem);
                    const queue = new ErrorQueue(tool.errorManager);
                    tool.errorManager.addListener(queue);
                    tool.generate(defineConfig({
                        grammarFiles: files.map((file) => { return dir + "/" + file; }),
                        generationOptions: { outputDirectory: dir + "/out" },
                        generators: [testGenerator],
                    }));

                    return queue.errors.map((e) => { return e.toString(); });
                };

                expect(run("a/P.g4", "c/R.g4")).toEqual([]);
                expect(fileSystem.readFileSync(dir + "/out/V.tokens", "utf8")).toBe("ID=1\n");

                expect(run("a/P.g4", "b/Q.g4")).toEqual([
                    `error(${IssueCode.ConflictingVocabFiles}): ${dir}/b/Q.g4:2:23: tokens file ` +
                    `${dir}/out/V.tokens was copied from ${dir}/a/V.tokens in this build, but the grammar's ` +
                    `folder contains ${dir}/b/V.tokens; ` +
                    "vocabularies copied to one output directory must have different names",
                ]);
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("reports a copied vocabulary which is found in the lib directory", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/a", { recursive: true });
            fileSystem.mkdirSync(dir + "/b", { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/a/V.tokens", "ID=1\n");
                fileSystem.writeFileSync(dir + "/a/P.g4", "parser grammar P;\noptions { tokenVocab = V; }\na : ID ;\n");
                fileSystem.writeFileSync(dir + "/b/V.tokens", "NUM=1\n");
                fileSystem.writeFileSync(dir + "/b/Q.g4",
                    "parser grammar Q;\noptions { tokenVocab = V; }\nb : NUM ;\n");

                // The lib and the output directory are the same folder (both are "." by default), so the copy of
                // a/V.tokens is found in the lib directory.
                const tool = new Tool(fileSystem);
                const queue = new ErrorQueue(tool.errorManager);
                tool.errorManager.addListener(queue);
                expect(tool.generate(defineConfig({
                    grammarFiles: [dir + "/a/P.g4", dir + "/b/Q.g4"],
                    lib: dir + "/out",
                    generationOptions: { outputDirectory: dir + "/out" },
                    generators: [testGenerator],
                }))).toBe(false);
                expect(queue.errors.map((e) => { return e.toString(); })).toEqual([
                    `error(${IssueCode.ConflictingVocabFiles}): ${dir}/b/Q.g4:2:23: tokens file ` +
                    `${dir}/out/V.tokens was copied from ${dir}/a/V.tokens in this build, but the grammar's ` +
                    `folder contains ${dir}/b/V.tokens; ` +
                    "vocabularies copied to one output directory must have different names",
                ]);
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("accepts vocabulary paths which name the same file", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/src", { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/src/V.tokens", "ID=1\n");
                fileSystem.writeFileSync(dir + "/src/P.g4",
                    "parser grammar P;\noptions { tokenVocab = V; }\na : ID ;\n");
                fileSystem.writeFileSync(dir + "/src/Q.g4",
                    "parser grammar Q;\noptions { tokenVocab = './V'; }\nb : ID ;\n");

                const tool = new Tool(fileSystem);
                const queue = new ErrorQueue(tool.errorManager);
                tool.errorManager.addListener(queue);
                expect(tool.generate(defineConfig({
                    grammarFiles: [dir + "/src/P.g4", dir + "/src/Q.g4"],
                    generationOptions: { outputDirectory: dir + "/out" },
                    generators: [testGenerator],
                }))).toBe(true);
                expect(queue.errors).toEqual([]);
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("reports path-qualified vocabularies which are copied to the same file", () => {
            const dir = generateRandomFilename("/tmp/deps-");
            fileSystem.mkdirSync(dir + "/src/a", { recursive: true });
            fileSystem.mkdirSync(dir + "/src/b", { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/src/a/V.tokens", "ID=1\n");
                fileSystem.writeFileSync(dir + "/src/b/V.tokens", "NUM=1\n");
                fileSystem.writeFileSync(dir + "/src/P.g4",
                    "parser grammar P;\noptions { tokenVocab = 'a/V'; }\na : ID ;\n");
                fileSystem.writeFileSync(dir + "/src/Q.g4",
                    "parser grammar Q;\noptions { tokenVocab = 'b/V'; }\nb : NUM ;\n");

                // Both vocabularies are copied without their folder, so they would share out/V.tokens.
                const tool = new Tool(fileSystem);
                const queue = new ErrorQueue(tool.errorManager);
                tool.errorManager.addListener(queue);
                expect(tool.generate(defineConfig({
                    grammarFiles: [dir + "/src/P.g4", dir + "/src/Q.g4"],
                    generationOptions: { outputDirectory: dir + "/out" },
                    generators: [testGenerator],
                }))).toBe(false);
                expect(queue.errors.map((e) => { return e.toString(); })).toEqual([
                    `error(${IssueCode.ConflictingVocabFiles}): ${dir}/src/Q.g4:2:23: tokens file ` +
                    `${dir}/out/V.tokens was copied from ${dir}/src/a/V.tokens in this build, but the grammar's ` +
                    `folder contains ${dir}/src/b/V.tokens; ` +
                    "vocabularies copied to one output directory must have different names",
                ]);
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("uses the current directory for token vocabularies without lib directory", () => {
            const tool = new Tool(fileSystem);
            const g = new LexerGrammar("lexer grammar DepL;\noptions { tokenVocab = Other; }\nA : 'a' ;");
            g.fileName = "DepL.g4";

            const options = defineConfig({ generationOptions: { generateListener: true } }).generationOptions;

            // Lexers have no listener, and without an output directory the files go to the current directory.
            const generator = new BuildDependencyGenerator({ tool, g, options, targetGenerator: testGenerator });
            expect(generator.getNonImportDependenciesFileList()).toEqual(["Other.tokens"]);
            expect(generator.getGeneratedFileList()).toEqual(["DepL.txt", "DepL.tokens"]);
            expect(generator.getDependencies()).toBe(
                "DepL.g4: Other.tokens\nDepL.txt : DepL.g4\nDepL.tokens : DepL.g4");
        });

        it("escapes spaces in the output directory", () => {
            const tool = new Tool(fileSystem);
            const g = new LexerGrammar("lexer grammar DepS;\nA : 'a' ;");
            g.fileName = "DepS.g4";

            const options = defineConfig({ generationOptions: { outputDirectory: "my out" } }).generationOptions;
            const generator = new BuildDependencyGenerator({ tool, g, options, targetGenerator: testGenerator });
            expect(generator.getGeneratedFileList()).toEqual(["my\\ out/DepS.txt", "my\\ out/DepS.tokens"]);
        });

        it("includes imported grammars", () => {
            const tool = new Tool(fileSystem);
            const root = new Grammar("grammar Root;\nimport Imported;\na : b ;");
            root.fileName = "Root.g4";
            const imported = new Grammar("parser grammar Imported;\nb : B ;");
            imported.fileName = "/lib/Imported.g4"; // The path the import was loaded from.
            root.importedGrammars.push(imported);

            const options = defineConfig({ generationOptions: { outputDirectory: "/tmp/out" } }).generationOptions;
            const generator = new BuildDependencyGenerator({
                tool, g: root, options, targetGenerator: testGenerator, libDir: "/lib",
            });

            // An imported grammar is read, but no file is generated for it.
            expect(generator.getDependenciesFileList()).toEqual(["/lib/Imported.g4"]);
            expect(generator.getGeneratedFileList()).not.toContain("/tmp/out/Imported.g4");

            imported.fileName = "/my lib/Imported.g4";
            expect(generator.getDependenciesFileList()).toEqual(["/my\\ lib/Imported.g4"]);
        });

        /**
         * Generates code for the grammars and lists their dependencies with the same options.
         *
         * @param grammars The grammars to process.
         * @param options The generation options.
         * @param targetGenerator The target generator to use.
         *
         * @returns The names of the generated files and of the files listed as generated, sorted.
         */
        const generateAndList = (grammars: Array<{ name: string, content: string; }>,
            options: Partial<IGenerationOptions>,
            targetGenerator: ITargetGenerator): { generated: string[], listed: string[]; } => {
            const configure = (config: IToolConfiguration) => {
                config.generators = [targetGenerator];
            };

            const generated = [...generate(grammars, options, configure).files.keys()]
                .filter((name) => { return !name.endsWith(".g4"); })
                .sort();

            const log = vi.spyOn(console, "log").mockImplementation(() => { /**/ });
            try {
                const result = generate(grammars, { ...options, generateDependencies: true }, configure);
                expect(result.queue.errors).toHaveLength(0);

                // Nothing is generated in this mode.
                expect([...result.files.keys()].filter((name) => { return !name.endsWith(".g4"); })).toEqual([]);

                const listed = log.mock.calls
                    .flatMap((call) => { return (call[0] as string).split("\n"); })
                    .filter((line) => { return line.includes(" : "); })
                    .map((line) => { return basename(line.substring(0, line.indexOf(" : "))); })
                    .sort();

                return { generated, listed };
            } finally {
                log.mockRestore();
            }
        };

        it("lists the files the generation writes", () => {
            const combined = [{ name: "DepT.g4", content: "grammar DepT;\na : A ;\nA : 'a' ;" }];
            const split = [
                { name: "DepTL.g4", content: "lexer grammar DepTL;\nA : 'a' ;" },
                { name: "DepTP.g4", content: "parser grammar DepTP;\noptions { tokenVocab = DepTL; }\na : A ;" },
            ];
            const noCode = [
                { name: "DepN.g4", content: "grammar DepN;\noptions { language = None; }\na : A ;\nA : 'a' ;" },
            ];

            // A combined grammar without lexer rules and literals has no implicit lexer. With literals, or with
            // lexer rules from an imported grammar, it has one.
            const noLexer = [
                { name: "DepVL.g4", content: "lexer grammar DepVL;\nID : [a-z]+ ;" },
                { name: "DepV.g4", content: "grammar DepV;\noptions { tokenVocab = DepVL; }\na : ID ;" },
            ];
            const literalsOnly = [{ name: "DepLit.g4", content: "grammar DepLit;\na : 'x' 'y' ;" }];
            const importedLexerRules = [
                { name: "DepImpRules.g4", content: "lexer grammar DepImpRules;\nID : [a-z]+ ;" },
                { name: "DepImp.g4", content: "grammar DepImp;\nimport DepImpRules;\na : ID ;" },
            ];

            // The root grammar overrides the only rule of the imported grammar, so its literal is not used.
            const overriddenLiteral = [
                { name: "DepOvL.g4", content: "lexer grammar DepOvL;\nID : [a-z]+ ;" },
                { name: "DepOvS.g4", content: "grammar DepOvS;\na : 'x' ;" },
                {
                    name: "DepOv.g4",
                    content: "grammar DepOv;\noptions { tokenVocab = DepOvL; }\nimport DepOvS;\ns : a ;\na : ID ;",
                },
            ];

            const cpp = new TestTargetGenerator(false, {
                language: "Cpp",
                languageSpecifiers: ["c++"],
                codeFileExtension: ".cpp",
                needsDeclarationFile: true,
                declarationFileExtension: ".h",
            });
            cpp.setUp();

            const go = new TestTargetGenerator(false, {
                language: "Go",
                languageSpecifiers: ["go"],
                codeFileExtension: ".go",
            });
            go.setUp();

            const cases: Array<[typeof combined, Partial<IGenerationOptions>, ITargetGenerator]> = [
                [combined, {}, testGenerator],
                [combined, { generateListener: true, generateVisitor: true }, testGenerator],
                [split, { generateListener: true, generateVisitor: true, generateInterpreterData: true },
                    testGenerator],
                [noCode, { generateListener: true }, testGenerator],
                [noLexer, {}, testGenerator],
                [literalsOnly, {}, testGenerator],
                [importedLexerRules, {}, testGenerator],
                [overriddenLiteral, {}, testGenerator],
                [combined, { generateDeclarationFile: true, generateListener: true, generateBaseListener: true }, cpp],
                [split, { generateVisitor: true, generateBaseVisitor: true }, cpp],
                [split, { generateListener: true }, go],
                [combined, {}, go],
            ];

            for (const [grammars, options, targetGenerator] of cases) {
                const { generated, listed } = generateAndList(grammars, options, targetGenerator);
                expect(generated.length).toBeGreaterThan(0);
                expect(listed).toEqual(generated);
            }
        });
    });

    describe("ErrorManager and ToolListener", () => {
        it("emits one-off issues only once", () => {
            const manager = new ErrorManager();
            manager.configure(defineConfig({}).messageFormatOptions);
            const queue = new ErrorQueue(manager);
            manager.addListener(queue);

            manager.toolError(IssueCode.WarningTreatedAsErrors);
            manager.toolError(IssueCode.WarningTreatedAsErrors);
            manager.toolError(IssueCode.CannotWriteFile, new Error("disk full"), "out.ts", "disk full");

            expect(queue.errors).toHaveLength(2);
            expect(manager.errors).toBe(2);
            expect(queue.errors[0].toString()).toBe("error(" + IssueCode.WarningTreatedAsErrors +
                "): <unknown>::: warning treated as error");
            expect(queue.errors[1].toString()).toContain("cannot write file out.ts: disk full");
            expect(queue.errors[1].paramsAsString).toBe("out.ts, disk full");
            expect(manager.errorTypes.has(IssueCode.CannotWriteFile)).toBe(true);
        });

        it("reports warnings as an error when warningsAreErrors is set", () => {
            const manager = new ErrorManager();
            manager.configure(defineConfig({
                messageFormatOptions: { warningsAreErrors: true },
            }).messageFormatOptions);
            const queue = new ErrorQueue(manager);
            manager.addListener(queue);

            manager.grammarError(IssueCode.ImplicitTokenDefinition, "T.g4", { line: 2, column: 4 }, "A");
            manager.grammarError(IssueCode.ImplicitTokenDefinition, "T.g4", { line: 3, column: 4 }, "B");

            expect(queue.warnings).toHaveLength(2);
            expect(queue.errors).toHaveLength(1);
            expect(queue.errors[0].code).toBe(IssueCode.WarningTreatedAsErrors);
            expect(queue.errors[0].fileName).toBe("T.g4");
            expect(queue.errors[0].line).toBe(2);
            expect(queue.errors[0].column).toBe(4);
            expect(manager.warnings).toBe(2);
            expect(manager.errors).toBe(1);
        });

        it("forwards info messages, removes listeners and reports format settings", () => {
            const manager = new ErrorManager();
            manager.configure(defineConfig({ messageFormatOptions: { singleLine: false } }).messageFormatOptions);
            expect(manager.formatWantsSingleLineMessage()).toBe(false);

            const queue = new ErrorQueue(manager);
            manager.addListener(queue);
            manager.info("hello");
            expect(queue.infos).toEqual(["hello"]);

            manager.removeListener(queue);
            manager.removeListener(queue); // Not registered anymore, no effect.

            // Without listeners the default listener (console) is used.
            const log = vi.spyOn(console, "log").mockImplementation(() => { /**/ });
            const error = vi.spyOn(console, "error").mockImplementation(() => { /**/ });
            const warn = vi.spyOn(console, "warn").mockImplementation(() => { /**/ });
            try {
                manager.info("multi\nline");
                manager.syntaxError(IssueCode.SyntaxError, "T.g4", 3, 4, undefined, "boom");
                manager.grammarError(IssueCode.ImplicitTokenDefinition, "T.g4", null, "A");

                expect(log).toHaveBeenCalledWith("multi\nline");
                expect(error).toHaveBeenCalledWith("error(" + IssueCode.SyntaxError +
                    "): T.g4:3:4: syntax error: boom");
                expect(warn).toHaveBeenCalledWith("warning(" + IssueCode.ImplicitTokenDefinition +
                    "): T.g4::: implicit definition of token A in parser");
            } finally {
                log.mockRestore();
                error.mockRestore();
                warn.mockRestore();
            }

            expect(queue.infos).toEqual(["hello"]);
        });

        it("single line mode replaces line breaks in listener output", () => {
            const manager = new ErrorManager();
            manager.configure(defineConfig({}).messageFormatOptions);
            const listener = new ToolListener(manager);

            const log = vi.spyOn(console, "log").mockImplementation(() => { /**/ });
            const error = vi.spyOn(console, "error").mockImplementation(() => { /**/ });
            try {
                listener.info("a\nb");
                expect(log).toHaveBeenCalledWith("a b");

                const issue = new Issue({
                    code: IssueCode.CannotWriteFile,
                    formatOptions: defineConfig({}).messageFormatOptions,
                    params: { line: -1, column: -1, arg: "x\ny", arg2: "z" },
                });
                listener.error(issue);
                expect(error).toHaveBeenCalledWith("error(" + IssueCode.CannotWriteFile + "): <unknown>::: cannot " +
                    "write file x y: z");
            } finally {
                log.mockRestore();
                error.mockRestore();
            }
        });

        it("renders verbose messages with exception details", () => {
            const options = defineConfig({}).messageFormatOptions;
            const cause = new Error("the cause");
            const issue = new Issue({
                code: IssueCode.InternalError,
                formatOptions: options,
                params: { line: -1, column: -1, arg: "oops", error: cause },
                verbose: true,
            });

            const text = issue.toString();
            expect(text).toContain("the cause");
            expect(text).toContain("oops");
            expect(issue.severity).toBe(2);
        });

        it("reports internal errors on the console", () => {
            const error = vi.spyOn(console, "error").mockImplementation(() => { /**/ });
            try {
                ErrorManager.internalError("plain");
                expect(error).toHaveBeenCalledTimes(1);
                expect(error.mock.calls[0][0]).toMatch(/^internal error: .*plain$/);

                ErrorManager.internalError("with cause", new Error("cause"));
                expect(error).toHaveBeenCalledTimes(2);
                expect(error.mock.calls[1][0]).toContain("Exception Error: cause@");

                expect(() => {
                    ErrorManager.fatalInternalError("fatal", new Error("cause"));
                }).toThrow("fatal");
                expect(error).toHaveBeenCalledTimes(3);
            } finally {
                error.mockRestore();
            }
        });
    });

    describe("Grammar", () => {
        it("maps predicate indexes to predicate ASTs", () => {
            const g = new Grammar(
                "grammar Pred;\n" +
                "a : {first()}? A | {second()}? B ;\n" +
                "b : {third()}? A ;\n");
            g.tool.process({ g, configuration: dummyConfiguration(), genCode: false });

            const map = g.getIndexToPredicateMap();
            expect([...map.keys()]).toEqual([0, 1, 2]);
            expect(map.get(1)!.getText()).toBe("{second()}?");
            expect(g.getPredicateDisplayString(new SemanticContext.Predicate(0, 1, false))).toBe("{second()}?");
            expect(g.getPredicateDisplayString(new SemanticContext.Predicate(1, 2, false))).toBe("{third()}?");
        });

        it("reports token and char types", () => {
            const parser = new Grammar("grammar Types;\na : A B ;\nA : 'a' ;\nB : 'b' ;");
            parser.tool.process({ g: parser, configuration: dummyConfiguration(), genCode: false });
            expect(parser.getMaxCharValue()).toBe(0x1FFFF);
            expect(parser.getTokenTypes().toString()).toBe("{1..2}");

            const lexer = new LexerGrammar("lexer grammar TypesL;\nA : 'a' ;");
            lexer.tool.process({ g: lexer, configuration: dummyConfiguration(), genCode: false });
            expect(lexer.getTokenTypes().toString()).toBe("{0..131071}");
            expect(lexer.getAllCharValues().toString()).toBe("{0..131071}");
        });

        it("rule helpers: equality, hashes, string rendering and label resolution", () => {
            const g = new Grammar(
                "grammar RuleHelpers;\n" +
                "a[int x] returns [int y] : b=c xs+=A ;\n" +
                "c : A ;\n" +
                "A : 'a' ;\n");
            g.tool.process({ g, configuration: dummyConfiguration(), genCode: false });

            const a = g.getRule("a")!;
            const c = g.getRule("c")!;
            expect(a.equals(a)).toBe(true);
            expect(a.equals(c)).toBe(false);
            expect(a.equals("a")).toBe(false);
            expect(a.hashCode()).not.toBe(c.hashCode());
            expect(c.toString()).toBe("Rule{name=c}");

            expect(a.resolveToRule("a")).toBe(a);
            expect(a.resolveToRule("b")).toBe(c);
            expect(a.resolveToRule("c")).toBe(c);
            expect(a.resolveToRule("xs")).toBeNull();

            const alt = a.alt[1];
            expect(alt.resolveToRule("c")).toBe(c);
            expect(alt.resolveToRule("b")).toBe(c);
            expect(alt.resolveToRule("xs")).toBeNull();

            const pair = alt.labelDefs.get("b")![0];
            expect(pair.toString()).toBe("b RULE_LABEL c");
            expect(a.args!.toString()).toContain(":");
        });
    });

    describe("Semantic checks", () => {
        const errorCodes = (text: string | Array<{ name: string, content: string; }>): IssueCode[] => {
            return generate(text).queue.errors.map((e) => { return e.code; });
        };

        it("channel names must not conflict with tokens, modes or common constants", () => {
            const grammar =
                "lexer grammar Chan;\n" +
                "channels { ID, HIDDEN, M }\n" +
                "ID : 'a' ;\n" +
                "mode M;\n" +
                "X : 'x' ;\n";

            const codes = errorCodes(grammar);
            expect(codes).toContain(IssueCode.ChannelConflictsWithToken);
            expect(codes).toContain(IssueCode.ChannelConflictsWithCommonConstants);
            expect(codes).toContain(IssueCode.ChannelConflictsWithMode);
        });

        it("grammar name must match the file name", () => {
            const codes = errorCodes([{ name: "Other.g4", content: "grammar Mismatch;\na : A ;\nA : 'a' ;\n" }]);
            expect(codes).toEqual([IssueCode.FileAndGrammarNameDiffer]);
        });

        it("alternative labels must not conflict with rules or other labels", () => {
            const grammar =
                "grammar AltLabels;\n" +
                "a : A # b | B # x ;\n" +
                "b : A ;\n" +
                "c : B # x | A # y ;\n" +
                "A : 'a' ;\n" +
                "B : 'b' ;\n";

            const codes = errorCodes(grammar);
            expect(codes).toContain(IssueCode.AltLabelConflictsWithRule);
            expect(codes).toContain(IssueCode.AltLabelRedef);
        });

        it("lexer modes need non-fragment rules", () => {
            const grammar =
                "lexer grammar Modes;\n" +
                "A : 'a' ;\n" +
                "mode M;\n" +
                "fragment F : 'f' ;\n";

            expect(errorCodes(grammar)).toContain(IssueCode.ModeWithoutRules);
        });

        it("rule kinds must match the grammar type", () => {
            expect(errorCodes("lexer grammar LK;\na : 'a' ;\n")).toContain(IssueCode.ParserRuleNotAllowed);
            expect(errorCodes("parser grammar PK;\nA : B ;\n")).toContain(IssueCode.LexerRulesNotAllowed);
        });

        it("unknown options on predicates and rule references are reported", () => {
            const grammar =
                "grammar Opt;\n" +
                "a : {p()}?<foo=bar> b<baz=1> ;\n" +
                "b : A ;\n" +
                "A : 'a' ;\n";

            const result = generate(grammar);
            expect(result.queue.errors).toHaveLength(0);
            const warnings = result.queue.warnings.filter((w) => { return w.code === IssueCode.IllegalOption; });
            expect(warnings).toHaveLength(2);
        });
    });

    describe("Imports", () => {
        it("import aliases, scoped actions and options in delegates", () => {
            const root =
                "grammar Root4;\n" +
                "import Alias=Imp4;\n" +
                "a : b ;\n" +
                "A : 'a' ;\n";
            const imported =
                "parser grammar Imp4;\n" +
                "options { superClass = Base; }\n" +
                "@parser::members { const importedMember = 1; }\n" +
                "b : A ;\n";

            const result = generate([{ name: "Root4.g4", content: root }, { name: "Imp4.g4", content: imported }]);
            expect(result.queue.errors).toHaveLength(0);
            expect(result.queue.warnings.map((w) => { return w.code; })).toContain(IssueCode.OptionsInDelegate);

            const parser = result.files.get("Root4Parser.txt")!;
            expect(parser).toContain("rule b");
            expect(parser).toContain("const importedMember = 1;");
        });

        it("invalid import types and import name clashes are reported", () => {
            const lexer = "lexer grammar Imp5;\nA : 'a' ;\n";
            const parser = "parser grammar Root5;\nimport Imp5;\na : A ;\n";
            expect(generate([{ name: "Root5.g4", content: parser }, { name: "Imp5.g4", content: lexer }])
                .queue.errors.map((e) => { return e.code; })).toContain(IssueCode.InvalidImport);

            const clashingLexer = "lexer grammar Root6Lexer;\nA : 'a' ;\n";
            const combined = "grammar Root6;\nimport Root6Lexer;\na : A ;\n";
            const clash = generate([
                { name: "Root6.g4", content: combined }, { name: "Root6Lexer.g4", content: clashingLexer },
            ]);
            expect(clash.queue.errors.map((e) => { return e.code; })).toContain(IssueCode.ImportNameClash);
        });

        it("grammar hierarchy helpers", () => {
            const dir = generateRandomFilename("/tmp/imports-");
            fileSystem.mkdirSync(dir, { recursive: true });
            try {
                fileSystem.writeFileSync(dir + "/Inner.g4", "parser grammar Inner;\nc : A ;\n");
                fileSystem.writeFileSync(dir + "/Middle.g4", "parser grammar Middle;\nimport Inner;\nb : c ;\n");

                const root = new Grammar("grammar Outer;\nimport Middle;\na : b ;\nA : 'a' ;\n",
                    undefined, fileSystem);
                root.fileName = dir + "/Outer.g4";
                root.tool.toolConfiguration = defineConfig({ lib: dir });
                root.loadImportedGrammars(new Set());

                const middle = root.getImportedGrammars()[0];
                expect(middle.name).toBe("Middle");
                const inner = middle.getImportedGrammars()[0];
                expect(inner.name).toBe("Inner");

                expect(root.getAllImportedGrammars().map((g) => { return g.name; })).toEqual(["Middle", "Inner"]);
                expect(root.getOutermostGrammar()).toBe(root);
                expect(inner.getOutermostGrammar()).toBe(root);
                expect(root.getGrammarAncestors()).toBeNull();
                expect(inner.getGrammarAncestors()!.map((g) => { return g.name; })).toEqual(["Outer", "Middle"]);
                expect(inner.getRecognizerName()).toBe("Inner");
                expect(root.getRecognizerName()).toBe("OuterParser");
                expect(root.getImportedGrammar("Middle")).toBe(middle);
                expect(middle.getImportedGrammar("Inner")).toBe(inner);
                expect(root.getImportedGrammar("Inner")).toBeNull();

                expect(root.getRule("Middle", "b")).toBe(middle.getRule("b"));
                expect(root.getRule("Nope", "b")).toBeNull();
                expect(root.getRule("", "a")).toBe(root.getRule("a"));
            } finally {
                fileSystem.rmSync(dir, { recursive: true, force: true });
            }
        });

        it("missing imports are reported while loading", () => {
            const root = new Grammar("grammar Lonely;\nimport Missing;\na : A ;\nA : 'a' ;\n");
            root.fileName = "/nonexistent/Lonely.g4";
            root.tool.toolConfiguration = defineConfig({ lib: "/nonexistent" });
            const queue = new ErrorQueue(root.tool.errorManager);
            root.tool.errorManager.addListener(queue);
            root.tool.errorManager.configure(root.tool.toolConfiguration.messageFormatOptions);

            root.loadImportedGrammars(new Set());
            expect(root.getImportedGrammars()).toHaveLength(0);
            expect(queue.errors.map((e) => { return e.code; })).toEqual([IssueCode.CannotFindImportedGrammar]);
        });
    });

    describe("Interpreters", () => {
        it("require a processed grammar of the right kind", () => {
            const unprocessed = new Grammar("grammar Unprocessed;\na : A ;\nA : 'a' ;\n");
            expect(() => { return unprocessed.createLexerInterpreter(CharStream.fromString("a")); })
                .toThrow("The ATN must be created");

            const lexer = new LexerGrammar("lexer grammar OnlyLexer;\nA : 'a' ;\n");
            lexer.tool.process({ g: lexer, configuration: dummyConfiguration(), genCode: false });
            const tokens = new CommonTokenStream(lexer.createLexerInterpreter(CharStream.fromString("a")));
            expect(() => { return lexer.createParserInterpreter(tokens); })
                .toThrow("A parser interpreter can only be created for a parser or combined grammar.");
            expect(() => { return lexer.createGrammarParserInterpreter(tokens); })
                .toThrow("A parser interpreter can only be created for a parser or combined grammar.");
            expect(() => { return unprocessed.createParserInterpreter(tokens); }).toThrow("The ATN must be created");
            expect(() => { return unprocessed.createGrammarParserInterpreter(tokens); })
                .toThrow("The ATN must be created");

            const parser = new Grammar("parser grammar OnlyParser;\na : A ;\n");
            parser.tool.process({ g: parser, configuration: dummyConfiguration(), genCode: false });
            expect(() => { return parser.createLexerInterpreter(CharStream.fromString("a")); })
                .toThrow("A lexer interpreter can only be created for a lexer or combined grammar.");

            const combined = new Grammar("grammar Both;\na : A ;\nA : 'a' ;\n");
            combined.tool.process({ g: combined, configuration: dummyConfiguration(), genCode: false });
            const lexerInterpreter = combined.createLexerInterpreter(CharStream.fromString("a"));
            expect(lexerInterpreter).toBeInstanceOf(LexerInterpreter);
            expect(lexerInterpreter.nextToken().type).toBe(combined.getTokenType("A"));
            expect(() => { return combined.createGrammarParserInterpreter(new CommonTokenStream(lexerInterpreter)); })
                .not.toThrow();
        });
    });

    describe("Imports", () => {
        it("merges channels, tokens, actions and modes from imported lexer grammars", () => {
            const root =
                "lexer grammar Root;\n" +
                "import Imp;\n" +
                "channels { C1 }\n" +
                "tokens { T1 }\n" +
                "@members { const rootMember = 1; }\n" +
                "A : 'a' ;\n" +
                "mode M1;\n" +
                "M1A : 'x' ;\n";
            const imported =
                "lexer grammar Imp;\n" +
                "channels { C1, C2 }\n" +
                "tokens { T2 }\n" +
                "@members { const importedMember = 2; }\n" +
                "@header { const importedHeader = 3; }\n" +
                "A : 'z' ;\n" +
                "B : 'b' -> channel(C2) ;\n" +
                "mode M1;\n" +
                "M1B : 'q' ;\n" +
                "mode M2;\n" +
                "M2A : 'w' ;\n";

            const result = generate([{ name: "Root.g4", content: root }, { name: "Imp.g4", content: imported }]);
            expect(result.queue.errors).toHaveLength(0);

            const lexer = result.files.get("Root.txt")!;
            expect(lexer).toContain("channels C1,C2");
            expect(lexer).toContain("token T1=1");
            expect(lexer).toContain("token T2=2");
            expect(lexer).toContain("const rootMember = 1;");
            expect(lexer).toContain("const importedMember = 2;");
            expect(lexer).toContain("const importedHeader = 3;");
            expect(lexer).toContain("modes DEFAULT_MODE,M1,M2");
            for (const rule of ["A", "B", "M1A", "M1B", "M2A"]) {
                expect(lexer).toContain(`rule ${rule}`);
            }
        });

        it("reports redefined actions in the same grammar and missing imports", () => {
            const root =
                "grammar Root2;\n" +
                "import Missing;\n" +
                "@members { const a = 1; }\n" +
                "@members { const b = 2; }\n" +
                "a : A ;\n" +
                "A : 'a' ;\n";

            const result = generate(root);
            const codes = result.queue.errors.map((e) => { return e.code; });
            expect(codes).toContain(IssueCode.CannotFindImportedGrammar);
        });

        it("imported parser rules and tokens are merged into a combined grammar", () => {
            const root =
                "grammar Root3;\n" +
                "import Imp3;\n" +
                "tokens { T1 }\n" +
                "a : b T1 ;\n" +
                "A : 'a' ;\n";
            const imported =
                "parser grammar Imp3;\n" +
                "tokens { T2 }\n" +
                "b : A T2 ;\n" +
                "a : A ;\n";

            const result = generate([{ name: "Root3.g4", content: root }, { name: "Imp3.g4", content: imported }]);
            expect(result.queue.errors).toHaveLength(0);

            const parser = result.files.get("Root3Parser.txt")!;
            expect(parser).toMatch(/token T1=\d+/);
            expect(parser).toMatch(/token T2=\d+/);
            expect(parser).toContain("rule b");
            expect(parser.split("\n").filter((line) => { return line === "rule a"; })).toHaveLength(1);
        });
    });

    describe("Tool.generate", () => {
        const grammar = "grammar Gen;\na : A ;\nA : 'a' ;";

        it("reports missing grammar files", () => {
            const result = generate(grammar, undefined, (config) => {
                config.grammarFiles = [];
            });
            expect(result.success).toBe(false);
            expect(result.queue.errors.map((e) => { return e.code; })).toEqual([IssueCode.NoGrammarsFound]);
        });

        it("reports a configuration without target generators", () => {
            const result = generate(grammar, undefined, (config) => {
                config.generators = [];
            });
            expect(result.success).toBe(false);
            expect(result.queue.errors.map((e) => { return e.code; })).toEqual([IssueCode.NoTargetGenerators]);
            expect(result.queue.errors[0].toString()).toContain("no target generators configured");
        });

        it("sets up the target generators", () => {
            // A config file creates the generator, but doesn't call its setUp method.
            const generator = new TestTargetGenerator(false);
            const setUp = vi.spyOn(generator, "setUp");

            for (let i = 0; i < 2; ++i) {
                const result = generate(grammar, undefined, (config) => {
                    config.generators = [generator];
                });
                expect(result.queue.all).toEqual([]);
                expect(result.files.get("GenParser.txt")).toContain("rule a");
            }

            // Only once, even when the generator is used for several runs.
            expect(setUp).toHaveBeenCalledOnce();
        });

        it("reports exceptions thrown during generation", () => {
            const generator = new TestTargetGenerator(false);
            generator.setUp();
            generator.renderParserFile = () => {
                throw new Error("generator failure");
            };

            const result = generate(grammar, undefined, (config) => {
                config.generators = [generator];
            });
            expect(result.success).toBe(false);
            expect(result.queue.errors.map((e) => { return e.code; })).toEqual([IssueCode.InternalError]);
            expect(result.queue.errors[0].toString()).toContain("internal error: generator failure");
        });

        it("reports a grammar file which cannot be opened only once", () => {
            const result = generate(grammar, undefined, (config) => {
                config.grammarFiles = ["/does/not/exist/Missing.g4"];
            });
            expect(result.success).toBe(false);
            expect(result.queue.errors.map((e) => { return e.code; })).toEqual([IssueCode.CannotOpenFile]);
        });

        it("fails when the grammar has errors", () => {
            const result = generate("grammar GenErr;\na : A ;;\nA : 'a' ;");
            expect(result.success).toBe(false);
            expect(result.queue.errors.map((e) => { return e.code; })).toEqual([IssueCode.SyntaxError]);
        });
    });

    describe("deprecated positional overloads", () => {
        it("calls overrides of the positional form with positional arguments", () => {
            const received: unknown[] = [];

            class PositionalTool extends Tool {
                public override processNonCombinedGrammar(g: Grammar, genCode: boolean,
                    targetGenerator?: ITargetGenerator): void {
                    received.push(g);
                    super.processNonCombinedGrammar(g, genCode, targetGenerator);
                }
            }

            const tool = new PositionalTool();
            const g = new Grammar("grammar Positional;\na : A ;\nA : 'a' ;\n");
            g.tool = tool;
            tool.process({ g, configuration: dummyConfiguration(), genCode: false });

            // The implicit lexer and the parser.
            expect(received).toHaveLength(2);
            expect(received.every((r) => { return r instanceof Grammar; })).toBe(true);
            expect(tool.getNumErrors()).toBe(0);
        });
    });
});
