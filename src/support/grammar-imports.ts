/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { CharStream, Token } from "antlr4ng";

import { ANTLRv4Lexer } from "../generated/ANTLRv4Lexer.js";

/** An import of a grammar, as written in an import statement. */
export interface IGrammarImport {
    /** True for an import by file path (a string literal), false for an import by grammar name. */
    isPath: boolean;

    /** The grammar name, or the string literal including its quotes. */
    text: string;
}

/**
 * Lists the imports of a grammar. The grammar is only tokenized, not parsed, so this also works for grammars with
 * errors. Text in comments, actions and string literals is not mistaken for an import statement.
 *
 * @param content The text of the grammar.
 *
 * @returns The imported grammars, in the order in which they are imported. For `import X = A;` this is A.
 */
export const findGrammarImports = (content: string): IGrammarImport[] => {
    const lexer = new ANTLRv4Lexer(CharStream.fromString(content));
    lexer.removeErrorListeners();
    const tokens = lexer.getAllTokens().filter((token) => {
        return token.channel === Token.DEFAULT_CHANNEL;
    });

    const result: IGrammarImport[] = [];
    for (let i = 0; i < tokens.length; ++i) {
        if (tokens[i].type !== ANTLRv4Lexer.IMPORT) {
            continue;
        }

        // Each import is the last token before a comma or the semicolon.
        for (++i; i < tokens.length && tokens[i].type !== ANTLRv4Lexer.SEMI; ++i) {
            const next = tokens[i + 1]?.type;
            if (next !== ANTLRv4Lexer.COMMA && next !== ANTLRv4Lexer.SEMI) {
                continue;
            }

            const token = tokens[i];
            switch (token.type) {
                case ANTLRv4Lexer.STRING_LITERAL: {
                    result.push({ isPath: true, text: token.text! });
                    break;
                }

                case ANTLRv4Lexer.TOKEN_REF:
                case ANTLRv4Lexer.RULE_REF: {
                    result.push({ isPath: false, text: token.text! });
                    break;
                }

                default:
            }
        }
    }

    return result;
};
