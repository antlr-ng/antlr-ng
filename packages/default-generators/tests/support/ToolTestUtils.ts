/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { expect } from "vitest";

import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { existsSync, symlinkSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";

import {
    CharStream, CommonTokenStream, Lexer, PredictionMode, type Parser
} from "antlr4ng";

import { defineConfig, Tool } from "@antlr-ng/antlr-ng";
import type { IToolConfiguration } from "@antlr-ng/antlr-ng";
import { TypeScriptTargetGenerator } from "../../src/TypeScriptTargetGenerator.js";
import { renderTestDriver, type ITargetTestCase } from "../targets/TargetTestCases.js";
import { generate } from "./CodeGenerationHelper.js";
import { fileSystem } from "./TestHelper.js";
import { ErrorQueue } from "./ErrorQueue.js";

export type MethodKeys<T extends Parser> = {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
    [K in keyof T]: T[K] extends Function ? K : never
}[keyof T];

export interface IRunOptions {
    grammarFileName: string;
    grammarStr: string;
    parserName?: string;
    lexerName: string;
    grammarName: string;
    useListener: boolean;
    useVisitor: boolean;
    startRuleName?: string;
    input: string;
    profile: boolean;
    showDiagnosticErrors: boolean;
    traceATN: boolean;
    showDFA: boolean;
    superClass?: string;
    predictionMode: PredictionMode;
    buildParseTree: boolean;
    forceAtn: boolean;
    predicateSyntax?: "legacy" | "expression";
}

export interface ICapturedOutput {
    output: string;
    error: string;
}

export const xpathTestGrammar =
    "grammar Expr;\n" +
    "prog:   func+ ;\n" +
    "func:  'def' ID '(' arg (',' arg)* ')' body ;\n" +
    "body:  '{' stat+ '}' ;\n" +
    "arg :  ID ;\n" +
    "stat:   expr ';'                 # printExpr\n" +
    "    |   ID '=' expr ';'          # assign\n" +
    "    |   'return' expr ';'        # ret\n" +
    "    |   ';'                      # blank\n" +
    "    ;\n" +
    "expr:   expr ('*'|'/') expr      # MulDiv\n" +
    "    |   expr ('+'|'-') expr      # AddSub\n" +
    "    |   primary                  # prim\n" +
    "    ;\n" +
    "primary" +
    "    :   INT                      # int\n" +
    "    |   ID                       # id\n" +
    "    |   '(' expr ')'             # parens\n" +
    "	 ;" +
    "\n" +
    "MUL :   '*' ; // assigns token name to '*' used above in grammar\n" +
    "DIV :   '/' ;\n" +
    "ADD :   '+' ;\n" +
    "SUB :   '-' ;\n" +
    "RETURN : 'return' ;\n" +
    "ID  :   [a-zA-Z]+ ;      // match identifiers\n" +
    "INT :   [0-9]+ ;         // match integers\n" +
    "NEWLINE:'\\r'? '\\n' -> skip;     // return newlines to parser (is end-statement signal)\n" +
    "WS  :   [ \\t]+ -> skip ; // toss out whitespace\n"
    ;

const tsGenerator = new TypeScriptTargetGenerator(false);
tsGenerator.setUp();

/**
 * This class generates test parsers/lexers in the virtual filesystem, but executes them on the physical file system,
 * as we need to let tsx compile sources. The class takes care to keep physical and virtual file systems in sync.
 */
export class ToolTestUtils {
    public static async execLexer(grammarFileName: string, grammarStr: string, lexerName: string, input: string,
        workingDir: string): Promise<ErrorQueue> {
        const runOptions = this.createOptionsForToolTests(grammarFileName, grammarStr, undefined, lexerName, false,
            false, undefined, input, false, false);

        return await ToolTestUtils.execRecognizer(runOptions, workingDir);
    }

    public static async execParser(grammarFileName: string, grammarStr: string, parserName: string, lexerName: string,
        startRuleName: string, input: string, profile: boolean, showDiagnosticErrors: boolean,
        workingDir: string): Promise<ErrorQueue> {
        const runOptions = this.createOptionsForToolTests(grammarFileName, grammarStr, parserName, lexerName,
            false, false, startRuleName, input, profile, showDiagnosticErrors);

        return await ToolTestUtils.execRecognizer(runOptions, workingDir);
    }

    public static createOptionsForToolTests(grammarFileName: string, grammarStr: string, parserName: string | undefined,
        lexerName: string, useListener: boolean, useVisitor: boolean, startRuleName: string | undefined,
        input: string, profile: boolean, showDiagnosticErrors: boolean): IRunOptions {
        const isCombinedGrammar = parserName != null;
        let grammarName;
        if (isCombinedGrammar) {
            grammarName = lexerName.endsWith("Lexer")
                ? lexerName.substring(0, lexerName.length - "Lexer".length)
                : lexerName;
        } else {
            grammarName = lexerName!;
        }

        return {
            grammarFileName,
            grammarStr,
            parserName,
            lexerName,
            grammarName,
            useListener,
            useVisitor,
            startRuleName,
            input,
            profile,
            showDiagnosticErrors,
            traceATN: false,
            showDFA: false,
            predictionMode: PredictionMode.LL,
            buildParseTree: true,
            forceAtn: false,
        };
    }

    public static async setupRecognizers(runOptions: IRunOptions, workDir: string): Promise<[Lexer, Parser]> {
        await this.setupRuntime(workDir);

        // Assuming a combined grammar here. Write the grammar file and run the code generation.
        // Prepare the virtual filesystem to do the generation.
        fileSystem.mkdirSync(workDir, { recursive: true });
        fileSystem.writeFileSync(join(workDir, runOptions.grammarFileName), runOptions.grammarStr);

        try {
            const parameters = defineConfig({
                forceAtn: runOptions.forceAtn,
                grammarFiles: [workDir + "/" + runOptions.grammarFileName],
                generationOptions: {
                    outputDirectory: workDir,
                    generateListener: runOptions.useListener,
                    generateVisitor: runOptions.useVisitor,
                    predicateSyntax: runOptions.predicateSyntax ?? "legacy",
                },
                generators: [tsGenerator],
            });
            const queue = this.antlrOnString(parameters, runOptions.grammarStr);
            expect(queue.errors.length).toBe(0);

            // Copy generated files from the virtual filesystem to the physical filesystem.
            this.copyGeneratedFiles(workDir);

            const lexerConstructor = await this.importClass<Lexer>(join(workDir, runOptions.lexerName + ".js"),
                runOptions.lexerName);
            const parserConstructor = await this.importClass<Parser>(join(workDir, runOptions.parserName + ".js"),
                runOptions.parserName!);

            const lexer = new lexerConstructor(CharStream.fromString(runOptions.input));
            const tokens = new CommonTokenStream(lexer);
            const parser = new parserConstructor(tokens);
            parser.removeErrorListeners();

            return [lexer, parser];
        } finally {
            fileSystem.rmSync(workDir, { recursive: true });
        }
    }

    /**
     * Runs a target test case with the TypeScript target in this process.
     *
     * @param testCase The test case to run.
     * @param workDir The directory for the generated files.
     *
     * @returns The output of the test driver.
     */
    public static async execTestCase(testCase: ITargetTestCase, workDir: string): Promise<ICapturedOutput> {
        await this.setupRuntime(workDir);

        const result = generate(testCase.grammars, { predicateSyntax: testCase.predicateSyntax });
        expect(result.errorCount, result.queue.toString(true)).toBe(0);

        for (const [name, content] of result.files) {
            if (name.endsWith(".ts")) {
                writeFileSync(join(workDir, name), content);
            }
        }
        writeFileSync(join(workDir, "Test.ts"), renderTestDriver(tsGenerator, testCase));

        return this.captureTerminalOutput(async () => {
            const { main } = await import(join(workDir, "Test.js")) as { main: (input: string) => void; };
            main(testCase.input);
        });
    }

    public static getFilenameFromFirstLineOfGrammar(line: string): string {
        let fileName = "A.g4";
        const grIndex = line.lastIndexOf("grammar");
        const semi = line.lastIndexOf(";");
        if (grIndex >= 0 && semi >= 0) {
            const space = line.indexOf(" ", grIndex);
            fileName = line.substring(space + 1, semi) + ".g4";
        }

        return fileName;
    }

    public static antlrOnString(parameters: IToolConfiguration, grammarStr: string): ErrorQueue {
        fileSystem.writeFileSync(parameters.grammarFiles[0], grammarStr);

        return this.antlrOnFile(parameters);
    }

    public static antlrOnFile(parameters: IToolConfiguration): ErrorQueue {
        const tool = new Tool(fileSystem);

        const queue = new ErrorQueue(tool.errorManager);
        tool.errorManager.addListener(queue);
        tool.generate(parameters);

        return queue;
    }

    /**
     * Runs the given callback in a context where console.log and process.stdout.write is captured
     * and returns the output.
     *
     * @param func The callback to execute.
     *
     * @returns The output of console.log, while running the callback.
     */
    public static async captureTerminalOutput(func: () => Promise<void>): Promise<ICapturedOutput> {
        const log = console.log;
        const error = console.error;
        const write = process.stdout.write; // eslint-disable-line @typescript-eslint/unbound-method

        const result: ICapturedOutput = {
            output: "",
            error: ""
        };

        console.log = (message: string): void => {
            result.output += message + "\n";
        };

        console.error = (message: string): void => {
            result.error += message + "\n";
        };

        process.stdout.write = (chunk): boolean => {
            result.output += chunk.toString();

            return true;
        };

        try {
            await func();
        } finally {
            console.log = log;
            console.error = error;

            process.stdout.write = write;
        }

        return result;
    }

    public static callParserMethod<T extends Parser, K extends MethodKeys<T>>(obj: T, methodName: string): unknown {
        const method = obj[methodName as K];
        if (typeof method === "function") {
            return method.call(obj);
        } else {
            throw new Error(`Method ${methodName} is not a function`);
        }
    };

    private static copyGeneratedFiles(workDir: string): void {
        const entries = fileSystem.readdirSync(workDir, "utf-8");
        for (const file of entries) {
            if (file.endsWith(".ts")) {
                writeFileSync(join(workDir, file), fileSystem.readFileSync(join(workDir, file), "utf8"));
            }
        }
    }

    private static async execRecognizer(runOptions: IRunOptions, workDir: string): Promise<ErrorQueue> {
        await this.setupRuntime(workDir);

        // Prepare the virtual filesystem to do the generation.
        fileSystem.mkdirSync(workDir, { recursive: true });
        fileSystem.writeFileSync(join(workDir, runOptions.grammarFileName), runOptions.grammarStr);

        const parameters = defineConfig({
            grammarFiles: [join(workDir, runOptions.grammarFileName)],
            generationOptions: {
                outputDirectory: workDir,
                generateListener: runOptions.useListener,
                generateVisitor: runOptions.useVisitor,
                predicateSyntax: runOptions.predicateSyntax ?? "legacy",
            },
            generators: [tsGenerator],
        });
        const queue = this.antlrOnFile(parameters);
        this.writeTestFile(workDir, runOptions);
        writeFileSync(join(workDir, "input"), runOptions.input);

        // Copy generated files from the virtual filesystem to the physical filesystem.
        this.copyGeneratedFiles(workDir);

        const testName = join(workDir, "Test.js");

        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        const { main } = await import(testName);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        main(runOptions.input);

        return queue;
    }

    /**
     * Generates the TypeScript test file to run the generated parser + lexer files.
     *
     * @param workDir The directory in which the test file is written.
     * @param runOptions The options for the test run.
     */
    private static writeTestFile(workDir: string, runOptions: IRunOptions): void {
        const mode = runOptions.predictionMode === PredictionMode.LL ? "LL" :
            runOptions.predictionMode === PredictionMode.SLL ? "SLL" : "LL_EXACT_AMBIG_DETECTION";

        const testContent = tsGenerator.renderTestFile({
            grammarName: runOptions.grammarName,
            lexerName: runOptions.lexerName,
            parserName: runOptions.parserName ?? undefined,
            parserStartRuleName: runOptions.startRuleName,
            showDiagnosticErrors: runOptions.showDiagnosticErrors,
            traceATN: runOptions.traceATN,
            profile: runOptions.profile,
            showDFA: runOptions.showDFA,
            useListener: runOptions.useListener,
            useVisitor: runOptions.useVisitor,
            predictionMode: mode,
            buildParseTree: runOptions.buildParseTree,
        });

        writeFileSync(join(workDir, "Test.ts"), testContent);
    }

    private static async importClass<T>(fileName: string, className: string): Promise<new (...args: never[]) => T> {
        const module = await import(fileName) as Record<string, new (...args: never[]) => T>;

        return module[className];
    }

    private static async setupRuntime(workDir: string): Promise<void> {
        // Symbolic link to antlr4ng in the node_modules directory.
        const antlr4ngTarget = join(workDir, "node_modules/antlr4ng");

        if (!existsSync(antlr4ngTarget)) {
            // Resolve the package instead of using a fixed path, because npm workspaces install it in the
            // repository root. The entry point is in the dist folder of the package.
            const antlr4ngSource = dirname(dirname(createRequire(import.meta.url).resolve("antlr4ng")));
            await mkdir(join(workDir, "node_modules"), { recursive: true });
            symlinkSync(antlr4ngSource, antlr4ngTarget, "dir");
        }
    }
}
