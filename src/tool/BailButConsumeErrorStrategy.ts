/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import {
    DefaultErrorStrategy, InputMismatchException, type Parser, type RecognitionException, type Token
} from "antlr4ng";

/**
 * We want to stop and track the first error but we cannot bail out like {@link BailErrorStrategy} as consume()
 * constructs trees. We make sure to create an error node during recovery with this strategy. We consume() 1
 * token during the "bail out of rule" mechanism in recover() and let it fall out of the rule to finish
 * constructing trees. For recovery in line, we throw InputMismatchException to engage recover().
 */
export class BailButConsumeErrorStrategy extends DefaultErrorStrategy {
    public firstErrorTokenIndex = -1;

    public override recover(recognizer: Parser, e: RecognitionException): void {
        const errIndex = recognizer.inputStream.index;
        if (this.firstErrorTokenIndex === -1) {
            this.firstErrorTokenIndex = errIndex; // Latch.
        }

        const input = recognizer.inputStream;
        if (input.index < input.size - 1) { // Don't consume EOF.
            // Just kill this bad token and let it continue.
            recognizer.consume();
        }
    }

    public override recoverInline(recognizer: Parser): Token {
        const errIndex = recognizer.inputStream.index;
        if (this.firstErrorTokenIndex === -1) {
            this.firstErrorTokenIndex = errIndex; // latch
        }

        throw new InputMismatchException(recognizer);
    }

    public override sync(recognizer: Parser): void {
        // Don't consume anything - let it fail later.
    }
}
