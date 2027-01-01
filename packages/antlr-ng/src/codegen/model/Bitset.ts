/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { ITokenInfo } from "./ITokenInfo.js";

/** A set of token types stored as bits in a single word. */
export class Bitset {
    public readonly shift: bigint;
    public readonly tokens: ITokenInfo[] = [];

    private bits = 0n;

    public constructor(shift: number) {
        this.shift = BigInt(shift);
    }

    public addToken(type: number, name: string): void {
        this.tokens.push({ type, name });
        this.bits |= 1n << (BigInt(type) - this.shift);
    }

    public getTokens(): ITokenInfo[] {
        return this.tokens;
    }

    public get calculated(): string {
        return BigInt.asIntN(64, this.bits).toString();
    }
}
