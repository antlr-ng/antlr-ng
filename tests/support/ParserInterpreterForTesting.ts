/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import {
    ATNState, DecisionState, ParserATNSimulator, ParserRuleContext, TokenStream
} from "antlr4ng";

import type { Grammar } from "../../src/tool/Grammar.js";
import { DummyParser } from "./DummyParser.js";

export class ParserInterpreterForTesting {
    public parser: DummyParser;

    protected g: Grammar;
    protected atnSimulator: ParserATNSimulator;
    protected input: TokenStream;

    public constructor(g: Grammar, input?: TokenStream | null) {
        if (input === undefined) {
            this.g = g;
        } else {
            this.parser = new DummyParser(g, g.atn!, input);
            this.atnSimulator = new ParserATNSimulator(this.parser, g.atn!, this.parser.decisionToDFA,
                this.parser.sharedContextCache);
        }
    }

    public adaptivePredict(input: TokenStream, decision: number, outerContext: ParserRuleContext | null): number {
        return this.atnSimulator.adaptivePredict(input, decision, outerContext);
    }

    public matchATN(input: TokenStream, startState: ATNState): number {
        if (startState.transitions.length === 1) {
            return 1;
        } else {
            if (startState instanceof DecisionState) {
                return this.atnSimulator.adaptivePredict(input, (startState).decision, null);
            } else {
                if (startState.transitions.length > 0) {
                    return 1;
                } else {
                    return -1;
                }
            }
        }
    }

    public getATNSimulator(): ParserATNSimulator {
        return this.atnSimulator;
    }
}
