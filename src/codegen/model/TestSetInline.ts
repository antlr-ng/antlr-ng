/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { IntervalSet } from "antlr4ng";

import { GrammarAST } from "../../tool/ast/GrammarAST.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { ITokenInfo } from "./ITokenInfo.js";
import { SrcOp } from "./SrcOp.js";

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
};

/** The parameters of the {@link TestSetInline} constructor. */
export interface ITestSetInlineParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The AST of the element that is tested, if any. */
    ast?: GrammarAST;

    /** The token set to test. */
    set: IntervalSet;

    /** The number of bits in one bitset word. */
    wordSize: number;

    /** The name of the lookahead variable (default: `_la`). */
    varName?: string;
}

export class TestSetInline extends SrcOp {

    public readonly bitsetWordSize: number;
    public readonly varName: string;
    public readonly bitsets: Bitset[];

    public constructor(parameters: ITestSetInlineParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, ast: GrammarAST | undefined, set: IntervalSet, wordSize: number,
        varName?: string);
    public constructor(...args: [ITestSetInlineParameters]
        | [IOutputModelFactory, GrammarAST | undefined, IntervalSet, number, string?]) {
        const { factory, ast, set, wordSize, varName = "_la" } = args.length === 1
            ? args[0]
            : { factory: args[0], ast: args[1], set: args[2], wordSize: args[3], varName: args[4] };
        super(factory, ast);

        this.bitsetWordSize = wordSize;
        const withZeroOffset = this.createBitsets(set, true);
        const withoutZeroOffset = this.createBitsets(set, false);
        this.bitsets = withZeroOffset.length <= withoutZeroOffset.length ? withZeroOffset : withoutZeroOffset;

        this.varName = varName;
    }

    private createBitsets(set: IntervalSet, useZeroOffset: boolean): Bitset[] {
        const bitsetList: Bitset[] = [];
        const target = this.factory!.getGenerator()!.targetGenerator;

        const wSize = BigInt(this.bitsetWordSize);
        let current: Bitset | undefined;
        for (const ttype of set.toArray()) {
            const type = BigInt(ttype);
            if (!current || type > (current.shift + wSize - 1n)) {
                let shift: number;
                if (useZeroOffset && type >= 0n && type < wSize - 1n) {
                    shift = 0;
                } else {
                    shift = ttype;
                }
                current = new Bitset(shift);
                bitsetList.push(current);
            }

            current.addToken(ttype, target.getTokenTypeAsTargetLabel(this.factory!.grammar, ttype));
        }

        return bitsetList;
    }
}
