/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { CommonToken } from "antlr4ng";

import { ANTLRv4Parser } from "../../generated/ANTLRv4Parser.js";
import { PredAST } from "./PredAST.js";

/** The internal predicate which guards an alternative of a left-recursive rule. */
export class PrecedencePredicateAST extends PredAST {
    public readonly precedence: number;

    public constructor(precedence: number);
    public constructor(node: PrecedencePredicateAST);
    public constructor(...args: [number] | [PrecedencePredicateAST]) {
        if (typeof args[0] === "number") {
            const [precedence] = args as [number];
            super(CommonToken.fromType(ANTLRv4Parser.SEMPRED, "{precedence}"));
            this.precedence = precedence;
        } else {
            const [node] = args as [PrecedencePredicateAST];
            super(node);
            this.precedence = node.precedence;
        }
    }

    public override dupNode(): PrecedencePredicateAST {
        return new PrecedencePredicateAST(this);
    }
}
