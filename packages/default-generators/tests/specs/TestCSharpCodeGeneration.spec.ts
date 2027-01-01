/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { CSharpTargetGenerator } from "../../src/CSharpTargetGenerator.js";
import { generateParserCode } from "../support/TestHelper.js";

const csGenerator = new CSharpTargetGenerator(false);
csGenerator.setUp();

describe("TestCSharpCodeGeneration", () => {
    it("CSharpAccessLevelOption", (): void => {
        const grammarText =
            "grammar T;\n" +
            "options { language=CSharp; accessLevel=internal; }\n" +
            "a : 'a' ;\n";

        const generatedCode = generateParserCode(csGenerator, grammarText);

        // Verify internal accessibility is used instead of public
        expect(generatedCode).toContain("internal partial class");
        expect(generatedCode).not.toContain("public partial class");
    });

    it("CSharpDefaultAccessLevel", (): void => {
        const grammarText =
            "grammar T;\n" +
            "options { language=CSharp; }\n" +
            "a : 'a' ;\n";

        const generatedCode = generateParserCode(csGenerator, grammarText);

        // Verify public accessibility is used by default
        expect(generatedCode).toContain("public partial class");
    });
});
