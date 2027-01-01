/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/* eslint-disable jsdoc/require-returns, jsdoc/require-param */

import { expect } from "vitest";

import {
    ATN, ATNDeserializer, ATNSerializer, CharStream, escapeWhitespace, Lexer, LexerATNSimulator, ParseTree, Token,
    type Parser,
} from "antlr4ng";

import { Constants } from "../src/Constants.js";
import { LexerATNFactory } from "../src/automata/LexerATNFactory.js";
import { ParserATNFactory } from "../src/automata/ParserATNFactory.js";
import { defineConfig, type IGenerationOptions, type IToolConfiguration } from "../src/config/config.js";
import { SemanticPipeline } from "../src/semantics/SemanticPipeline.js";
import { generateRandomFilename } from "../src/support/fs-helpers.js";
import { fileSystem } from "./support/TestFileSystem.js";
import { TestTargetGenerator } from "./support/TestTargetGenerator.js";
import { ToolListener } from "../src/tool/ToolListener.js";
import { Tool, type Grammar, type LexerGrammar } from "../src/tool/index.js";
import { ErrorQueue } from "./support/ErrorQueue.js";
import type { InterpreterTreeTextProvider } from "./support/InterpreterTreeTextProvider.js";

export type MethodKeys<T extends Parser> = {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
    [K in keyof T]: T[K] extends Function ? K : never
}[keyof T];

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

const testGenerator = new TestTargetGenerator(false);
testGenerator.setUp();

/** Helper methods for running the tool and inspecting grammars in tests. */
export class ToolTestUtils {
    public static testErrors(pairs: string[], ignoreWarnings = false): void {
        for (let i = 0; i < pairs.length; i += 2) {
            const grammarStr = pairs[i];
            const expected = pairs[i + 1];

            const lines = grammarStr.split("\n");
            const fileName = ToolTestUtils.getFilenameFromFirstLineOfGrammar(lines[0]);

            const tempTestDir = generateRandomFilename("/tmp/AntlrTestErrors-");
            fileSystem.mkdirSync(tempTestDir, { recursive: true });
            try {
                const parameters = defineConfig({
                    grammarFiles: [tempTestDir + "/" + fileName],
                    generationOptions: {
                        outputDirectory: tempTestDir,
                    },
                    generators: [testGenerator],
                });

                const queue = this.antlrOnString(parameters, grammarStr, false);

                let actual = "";
                if (ignoreWarnings) {
                    const errors = [];
                    for (const error of queue.errors) {
                        errors.push(error.toString());
                    }

                    if (errors.length > 0) {
                        actual = errors.join("\n") + "\n";
                    }
                } else {
                    actual = queue.toString(true);
                }

                actual = actual.replaceAll(tempTestDir + "/", "");

                expect(actual).toBe(expected);
            } finally {
                fileSystem.rmSync(tempTestDir, { recursive: true });
            }
        }
    }

    public static getFilenameFromFirstLineOfGrammar(line: string): string {
        let fileName = "A" + Constants.GrammarExtension;
        const grIndex = line.lastIndexOf("grammar");
        const semi = line.lastIndexOf(";");
        if (grIndex >= 0 && semi >= 0) {
            const space = line.indexOf(" ", grIndex);
            fileName = line.substring(space + 1, semi) + Constants.GrammarExtension;
        }

        if (fileName.length === Constants.GrammarExtension.length) {
            fileName = "A" + Constants.GrammarExtension;
        }

        return fileName;
    }

    public static realElements(elements: Array<string | null>): Array<string | null> {
        return elements.slice(Token.MIN_USER_TOKEN_TYPE);
    }

    public static createATN(g: Grammar, useSerializer: boolean, options?: IGenerationOptions): ATN {
        ToolTestUtils.semanticProcess(g, options);
        expect(g.tool.getNumErrors()).toBe(0);

        const f = g.isLexer() ? new LexerATNFactory(g as LexerGrammar) : new ParserATNFactory(g);

        g.atn = f.createATN();
        expect(g.tool.getNumErrors()).toBe(0);

        const atn = g.atn;
        if (useSerializer) {
            // sets some flags in ATN
            const serialized = ATNSerializer.getSerialized(atn);

            return new ATNDeserializer().deserialize(serialized);
        }

        return atn;
    }

    /** Writes a grammar to the virtual file system and runs antlr-ng. */
    public static antlrOnString(parameters: IToolConfiguration, grammarStr: string,
        defaultListener: boolean): ErrorQueue {
        // The path must exist at this point.
        fileSystem.writeFileSync(parameters.grammarFiles[0], grammarStr);

        return this.antlrOnFile(parameters, defaultListener);
    }

    /** Run antlr-ng on stuff in workdir and error queue back. */
    public static antlrOnFile(parameters: IToolConfiguration, defaultListener: boolean): ErrorQueue {
        const tool = new Tool(fileSystem);

        const queue = new ErrorQueue(tool.errorManager);
        tool.errorManager.addListener(queue);
        if (defaultListener) {
            tool.errorManager.addListener(new ToolListener(tool.errorManager));
        }

        tool.generate(parameters);

        return queue;
    }

    public static semanticProcess(g: Grammar, options?: IGenerationOptions): void {
        if (!g.ast.hasErrors) {
            const tool = new Tool(fileSystem);
            const sem = new SemanticPipeline(g);
            sem.process(options ?? defineConfig({}).generationOptions);
            for (const imp of g.getImportedGrammars()) {
                tool.processNonCombinedGrammar({ g: imp, genCode: false });
            }
        }
    }

    public static getTokenTypesViaATN(text: string, lexerATN: LexerATNSimulator): number[] {
        const input = CharStream.fromString(text);
        const tokenTypes: number[] = [];
        let ttype: number;

        do {
            ttype = lexerATN.match(input, Lexer.DEFAULT_MODE);
            tokenTypes.push(ttype);
        } while (ttype !== Token.EOF);

        return tokenTypes;
    }

    /**
     * Renders a parse tree as a string.
     *
     * @param t The parse tree to render.
     * @param nodeTextProvider Provides the text for tree nodes.
     *
     * @returns The string representation of the parse tree.
     */
    public static toStringTree(t: ParseTree | null, nodeTextProvider: InterpreterTreeTextProvider): string {
        if (t === null) {
            return "null";
        }
        let s = escapeWhitespace(nodeTextProvider.getText(t), false);
        if (t.getChildCount() === 0) {
            return s;
        }

        const buf: string[] = [];
        buf.push("(");
        s = escapeWhitespace(nodeTextProvider.getText(t), false);
        buf.push(s);
        buf.push(" ");
        for (let i = 0; i < t.getChildCount(); i++) {
            if (i > 0) {
                buf.push(" ");
            }
            buf.push(this.toStringTree(t.getChild(i), nodeTextProvider));
        }
        buf.push(")");

        return buf.join("");
    }

    public static callParserMethod<T extends Parser, K extends MethodKeys<T>>(obj: T, methodName: string): unknown {
        const method = obj[methodName as K];
        if (typeof method === "function") {
            return method.call(obj);
        } else {
            throw new Error(`Method ${methodName} is not a function`);
        }
    };
}
