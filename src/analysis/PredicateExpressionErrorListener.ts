/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import {
    BaseErrorListener, type ATNSimulator, type RecognitionException, type Recognizer, type Token
} from "antlr4ng";

import { IssueCode } from "../tool/Issues.js";
import type { IPredicateExpressionError, IPredicateSourcePosition } from "./PredicateExpressionIsland.js";
import { PredicateExpressionSourceLocation } from "./PredicateExpressionSourceLocation.js";

/** Collects syntax errors while parsing a predicate expression. */
export class PredicateExpressionErrorListener extends BaseErrorListener {
    public constructor(private readonly errors: IPredicateExpressionError[], private readonly text: string,
        private readonly start: IPredicateSourcePosition) {
        super();
    }

    public override syntaxError<S extends Token, T extends ATNSimulator>(_recognizer: Recognizer<T>,
        _offendingSymbol: S | null, line: number, column: number, msg: string,
        _e: RecognitionException | null): void {
        const absolute = PredicateExpressionSourceLocation.toAbsolutePosition(this.start, line, column);
        this.errors.push({
            code: IssueCode.PredicateExpressionSyntaxError,
            message: msg,
            line: absolute.line,
            column: absolute.column,
            offset: PredicateExpressionSourceLocation.getOffset(this.text, line, column),
        });
    }
}
