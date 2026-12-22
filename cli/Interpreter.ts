#!/usr/bin/env node

/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { Option, program } from "commander";
import * as nodeFs from "node:fs";
import { resolve } from "node:path";

import { CharStream, CommonToken, CommonTokenStream, DecisionInfo, ParseInfo } from "antlr4ng";

import { defineConfig } from "../src/config/config.js";
import { NodeFileSystem } from "./NodeFileSystem.js";
import { Tool } from "../src/Tool.js";
import type { GrammarParserInterpreter } from "../src/tool/GrammarParserInterpreter.js";
import { Grammar, LexerGrammar } from "../src/tool/index.js";
import { ToolListener } from "../src/tool/ToolListener.js";
import { encodings, parseBoolean } from "./cli-options.js";
import { IgnoreTokenVocabGrammar } from "./IgnoreTokenVocabGrammar.js";

/** CLI parameters for the interpreter tool. */
export interface IInterpreterCliParameters {
    grammars: string[],
    inputFile?: string,
    startRuleName: string,
    encoding: BufferEncoding,
    tokens?: boolean,
    tree?: boolean,
    trace?: boolean,
    profile?: string,
}

/** The parameters for getting a value of the profiler output table. */
interface IProfilerValueParameters {
    /** The profiling information of the decision. */
    decisionInfo: DecisionInfo;

    /** The names of the rules containing the decisions, indexed by decision number. */
    ruleNamesByDecision: string[];

    /** The decision number. */
    decision: number;

    /** The column of the table (see `profilerColumnNames`). */
    col: number;
}

program
    .argument("startRuleName", "Name of the parser start rule")
    .option<boolean>("--tree", "Print out the parse tree", parseBoolean, false)
    .option<boolean>("--tokens", "Print out the tokens for each input symbol", parseBoolean, false)
    .option<boolean>("--trace", "Print out tracing information (rule enter/exit etc.).", parseBoolean, false)
    .addOption(new Option("--encoding [string]", "The input file encoding (default: utf-8)")
        .choices(encodings).default("utf-8"))
    .option("--profile <filename>", "Profile the parser and write the profiling information to this CSV file.")
    .argument("<input-filename>", "Input file")
    .argument("[grammar...]", "Lexer/Parser/Combined grammar files")
    .parse();

const interpreterOptions = program.opts<IInterpreterCliParameters>();
interpreterOptions.startRuleName = program.args[0];
interpreterOptions.inputFile = program.args[1];
interpreterOptions.grammars = program.args.slice(2);

const fs = new NodeFileSystem();

/** Interpret a lexer/parser, optionally printing tree string and dumping profile info */
export class Interpreter {
    public static readonly profilerColumnNames = [
        "Rule", "Invocations", "Time (ms)", "Total k", "Max k", "Ambiguities", "DFA cache miss",
    ];

    public static getValue(parameters: IProfilerValueParameters): number | string {
        const { decisionInfo, ruleNamesByDecision, decision, col } = parameters;
        switch (col) { // laborious but more efficient than reflection
            case 0: {
                return `${ruleNamesByDecision[decision]}:${decision}`;
            }

            case 1: {
                return decisionInfo.invocations;
            }

            case 2: {
                return decisionInfo.timeInPrediction; // antlr4ng measures in milliseconds already.
            }

            case 3: {
                return decisionInfo.llTotalLook + decisionInfo.sllTotalLook;
            }

            case 4: {
                return Math.max(decisionInfo.llMaxLook, decisionInfo.sllMaxLook);
            }

            case 5: {
                return decisionInfo.ambiguities.length;
            }

            case 6: {
                return decisionInfo.sllATNTransitions + decisionInfo.llATNTransitions;
            }

            default:

        }

        return "n/a";
    }

    public async run(): Promise<ParseInfo | undefined> {
        if (interpreterOptions.grammars.length === 0 || !interpreterOptions.inputFile) {
            return undefined;
        }

        let g: Grammar;
        let lg = null;

        const tool = new Tool(fs);
        const listener = new ToolListener(tool.errorManager);

        const grammarFiles = interpreterOptions.grammars.map((grammarFile) => {
            return resolve(grammarFile);
        });
        const parameters = defineConfig({
            grammarFiles,
            generationOptions: {
                outputDirectory: resolve("."),
                generateListener: false,
                generateVisitor: false,
                atn: false,
            },
            messageFormatOptions: {
                longMessages: false,
                warningsAreErrors: false,
            },
            forceAtn: false,
            log: false,
            lib: resolve("."),

            // No code is generated, so no target generator is needed. The tool builds the ATN without one.
            generators: [],
        });

        if (grammarFiles.length === 1) {
            // Must be a combined grammar.
            const grammarContent = await nodeFs.promises.readFile(grammarFiles[0], "utf8");
            g = Grammar.forFile({
                grammarClass: IgnoreTokenVocabGrammar, fileName: grammarFiles[0], grammarText: grammarContent, listener,
                fileSystem: fs,
            });
            g.tool.process({ g, configuration: parameters, genCode: false });
        } else {
            const lexerGrammarContent = await nodeFs.promises.readFile(grammarFiles[1], "utf8");
            lg = new LexerGrammar(lexerGrammarContent, undefined, fs);
            lg.tool.errorManager.addListener(listener);
            lg.tool.process({ g: lg, configuration: parameters, genCode: false });

            const parserGrammarContent = await nodeFs.promises.readFile(grammarFiles[0], "utf8");
            g = Grammar.forFile({
                grammarClass: IgnoreTokenVocabGrammar, fileName: grammarFiles[0], grammarText: parserGrammarContent,
                tokenVocabSource: lg, listener, fileSystem: fs,
            });
            g.tool.process({ g, configuration: parameters, genCode: false });
        }

        const input = await nodeFs.promises.readFile(interpreterOptions.inputFile, interpreterOptions.encoding);
        const charStream = CharStream.fromString(input);
        const lexEngine = lg ? lg.createLexerInterpreter(charStream) : g.createLexerInterpreter(charStream);
        const tokens = new CommonTokenStream(lexEngine);

        tokens.fill();

        if (interpreterOptions.tokens) {
            for (const tok of tokens.getTokens()) {
                if (tok instanceof CommonToken) {
                    console.log(tok.toString(lexEngine));
                } else {

                    console.log(tok.toString());
                }
            }
        }

        const parser = g.createGrammarParserInterpreter(tokens);
        if (interpreterOptions.profile) {
            parser.setProfile(true);
        }
        parser.setTrace(interpreterOptions.trace ?? false);

        const r = g.rules.get(interpreterOptions.startRuleName);
        if (!r) {
            console.error("No such start rule: " + interpreterOptions.startRuleName);

            return undefined;
        }

        const t = parser.parse(r.index);
        const parseInfo = parser.getParseInfo();

        if (interpreterOptions.tree) {
            console.log(t.toStringTree(parser));
        }

        if (interpreterOptions.profile && parseInfo) {
            this.dumpProfilerCSV(parser, parseInfo);
        }

        return parseInfo ?? undefined;
    }

    private dumpProfilerCSV(parser: GrammarParserInterpreter, parseInfo: ParseInfo): void {
        const ruleNamesByDecision = new Array<string>(parser.atn.decisionToState.length);
        const ruleNames = parser.ruleNames;
        for (let i = 0; i < ruleNamesByDecision.length; ++i) {
            ruleNamesByDecision[i] = ruleNames[parser.atn.getDecisionState(i)!.ruleIndex];
        }

        const decisionInfo = parseInfo.getDecisionInfo();
        const table: string[][] = [];

        for (let decision = 0; decision < decisionInfo.length; ++decision) {
            table.push([]);
            for (let col = 0; col < Interpreter.profilerColumnNames.length; col++) {
                const colVal = Interpreter.getValue({
                    decisionInfo: decisionInfo[decision], ruleNamesByDecision, decision, col,
                });
                table[decision].push(colVal.toString());
            }
        }

        const writer = nodeFs.createWriteStream(interpreterOptions.profile!);

        for (let i = 0; i < Interpreter.profilerColumnNames.length; i++) {
            if (i > 0) {
                writer.write(",");
            }

            writer.write(Interpreter.profilerColumnNames[i]);
        }

        writer.write("\n");
        for (const row of table) {
            for (let i = 0; i < Interpreter.profilerColumnNames.length; i++) {
                if (i > 0) {
                    writer.write(",");
                }
                writer.write(row[i]);
            }
            writer.write("\n");
        }
        writer.close();
    }
}

const interpreter = new Interpreter();
await interpreter.run();
