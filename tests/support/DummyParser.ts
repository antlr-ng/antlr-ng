/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import {
    ATN, DecisionState, DFA, Parser, PredictionContextCache, TokenStream, type Vocabulary
} from "antlr4ng";

import type { Grammar } from "../../src/tool/Grammar.js";

export class DummyParser extends Parser {
    public readonly decisionToDFA: DFA[]; // not shared for interp
    public readonly sharedContextCache = new PredictionContextCache();
    public g: Grammar;

    readonly #atn: ATN;

    public constructor(g: Grammar, atn: ATN, input: TokenStream | null) {
        super(input!);
        this.g = g;
        this.#atn = atn;

        this.decisionToDFA = atn.decisionToState.map((ds: DecisionState, index: number) => {
            return new DFA(ds, index);
        });
    }

    public override get grammarFileName(): string {
        throw new Error("not implemented");
    }

    public override get ruleNames(): string[] {
        return Array.from(this.g.rules.keys());
    }

    public get vocabulary(): Vocabulary {
        throw new Error("Method not implemented.");
    }

    public get tokenNames(): Array<string | null> {
        return this.g.getTokenNames();
    }

    public get atn(): ATN {
        return this.#atn;
    }
}
