/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ANTLRv4Lexer } from "./generated/ANTLRv4Lexer.js";
import { ANTLRv4Parser } from "./generated/ANTLRv4Parser.js";

/** Serialized data and constants for the antlr-ng grammar language syntax. */
export interface IGrammarSyntaxLanguage {
    literalNames: Array<string | null>;
    symbolicNames: Array<string | null>;
    ruleNames: string[];
    channels: string[];
    modes: string[];
    serializedATN: number[];
    tokens: Record<string, number>;
}

/** Syntax data for the parser grammar language itself. */
export interface IGrammarSyntax {
    lexer: IGrammarSyntaxLanguage;
    parser: IGrammarSyntaxLanguage;
}

const collectNumericConstants = (target: unknown): Record<string, number> => {
    const result: Record<string, number> = {};
    for (const name of Object.getOwnPropertyNames(target)) {
        const descriptor = Object.getOwnPropertyDescriptor(target, name);
        if (typeof descriptor?.value === "number") {
            result[name] = descriptor.value;
        }
    }

    return result;
};

const lexerTokens = collectNumericConstants(ANTLRv4Lexer);
const parserTokens = collectNumericConstants(ANTLRv4Parser);
const parserRules: Record<string, number> = {};
for (const [name, value] of Object.entries(parserTokens)) {
    if (name.startsWith("RULE_")) {
        parserRules[name] = value;
    }
}

/** Public syntax data for the antlr-ng grammar language. */
export const grammarSyntax: IGrammarSyntax = {
    lexer: {
        literalNames: ANTLRv4Lexer.literalNames,
        symbolicNames: ANTLRv4Lexer.symbolicNames,
        ruleNames: ANTLRv4Lexer.ruleNames,
        channels: ANTLRv4Lexer.channelNames,
        modes: ANTLRv4Lexer.modeNames,
        serializedATN: ANTLRv4Lexer._serializedATN,
        tokens: lexerTokens,
    },
    parser: {
        literalNames: ANTLRv4Parser.literalNames,
        symbolicNames: ANTLRv4Parser.symbolicNames,
        ruleNames: ANTLRv4Parser.ruleNames,
        channels: [],
        modes: [],
        serializedATN: ANTLRv4Parser._serializedATN,
        tokens: parserRules,
    },
};
