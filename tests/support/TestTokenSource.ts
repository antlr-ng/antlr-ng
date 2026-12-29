/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { CharStream, type Token, type TokenFactory, type TokenSource } from "antlr4ng";

/** A token source backed by a fixed token list for token stream tests. */
export class TestTokenSource implements TokenSource {
    public readonly line = 0;
    public readonly column = 0;
    public readonly inputStream: CharStream | null = null;

    public sourceName: string;

    private i = 0;
    private readonly tokens: Token[];

    public constructor(tokens: Token[], sourceName = "test") {
        this.tokens = tokens;
        this.sourceName = sourceName;
    }

    public set tokenFactory(_factory: TokenFactory<Token>) {
        throw new Error("Method not implemented.");
    }

    public get tokenFactory(): TokenFactory<Token> {
        throw new Error("Method not implemented.");
    }

    public nextToken(): Token {
        return this.tokens[this.i++];
    }

    public getSourceName(): string {
        return this.sourceName;
    }

    public getCharPositionInLine(): number {
        return 0;
    }

    public getLine(): number {
        return 0;
    }

    public getInputStream(): CharStream | null {
        return null;
    }

    public setTokenFactory(_factory: TokenFactory<Token>): void {
        // not used
    }

    public getTokenFactory(): TokenFactory<Token> | null {
        return null;
    }
}
