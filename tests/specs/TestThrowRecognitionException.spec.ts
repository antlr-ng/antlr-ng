/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { CommonToken } from "antlr4ng";

import type { IOutputModelFactory } from "../../src/codegen/IOutputModelFactory.js";
import { ThrowNoViableAlt } from "../../src/codegen/model/ThrowNoViableAlt.js";
import { ANTLRv4Parser } from "../../src/generated/ANTLRv4Parser.js";
import { GrammarAST } from "../../src/tool/ast/GrammarAST.js";

describe("TestThrowRecognitionException", () => {
    it("records the grammar position of the AST", () => {
        const token = CommonToken.fromType(ANTLRv4Parser.BLOCK, "BLOCK");
        token.line = 12;
        token.column = 7;
        const ast = new GrammarAST(token);

        // The base class only asks the factory for the current block and rule function.
        const factory = {
            getCurrentBlock: () => { return undefined; },
            getCurrentRuleFunction: () => { return undefined; },
        } as unknown as IOutputModelFactory;

        const exception = new ThrowNoViableAlt(factory, ast, "T.g4");
        expect(exception.grammarFile).toBe("T.g4");
        expect(exception.grammarLine).toBe(12);
        expect(exception.grammarCharPosInLine).toBe(7);
    });
});
