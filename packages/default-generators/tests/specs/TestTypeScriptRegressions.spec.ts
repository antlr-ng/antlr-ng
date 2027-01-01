/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { TypeScriptTargetGenerator } from "../../src/TypeScriptTargetGenerator.js";
import { generateParserCode } from "../support/TestHelper.js";

const tsGenerator = new TypeScriptTargetGenerator(false);
tsGenerator.setUp();

describe("TypeScript code generation regressions", () => {
    it("Bug #62 Triple quoted strings in actions", () => {
        const grammarText = `grammar T;
                @definitions {
                }

                @parser::members {
                    def here(self, type):
                        """Returns \`True\` iff on the current index of the parser's
                        token stream a token of the given \`type\` exists on the
                        \`HIDDEN\` channel.

                    Args:
                        type (int): the type of the token on the \`HIDDEN\` channel
                        to check.

                    Returns:
                        \`True\` iff on the current index of the parser's
                        token stream a token of the given \`type\` exists on the
                        \`HIDDEN\` channel.
                    """
                }

                s : a ;
                a : a ID {false}?<fail='custom message'>
                | ID
                ;
                ID : 'a'..'z'+ ;
                WS : (' '|'\\n') -> skip ;`;

        const output = generateParserCode(tsGenerator, grammarText);
        expect(output).toContain("createFailedPredicateException(\"false\", \"custom message\");");
        expect(output).toContain("\"\"\"Returns `True` iff on the current index of the parser's");
    });

    it("Bug #100 Bare element option on a rule reference hangs the tool", () => {
        // A bare option name (`<true>`) is an ID node in the grammar AST, which the tree walkers did not skip.
        const grammarText = `grammar T;
            s : '{' (ID | t <true>) '}' ;
            t : ID ;
            ID : 'a'..'z'+ ;
            WS : ' ' -> skip ;`;

        const output = generateParserCode(tsGenerator, grammarText);
        expect(output).toContain("this.t();");
    });
});
