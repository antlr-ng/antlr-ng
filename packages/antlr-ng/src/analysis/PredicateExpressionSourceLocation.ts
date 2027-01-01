/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { IPredicateSourcePosition } from "./PredicateExpressionIsland.js";

/** Maps predicate expression positions to absolute grammar positions. */
export class PredicateExpressionSourceLocation {
    public static getOffset(text: string, line: number, column: number): number {
        const codePoints = Array.from(text);
        let currentLine = 1;
        let currentColumn = 0;
        for (let i = 0; i < codePoints.length; i++) {
            if (currentLine === line && currentColumn === column) {
                return i;
            }

            if (codePoints[i] === "\n") {
                currentLine++;
                currentColumn = 0;
            } else {
                currentColumn++;
            }
        }

        return codePoints.length;
    }

    public static toAbsolutePosition(start: IPredicateSourcePosition, line: number,
        column: number): IPredicateSourcePosition {
        if (line === 1) {
            return { line: start.line, column: start.column + column };
        }

        return { line: start.line + line - 1, column };
    }
}
