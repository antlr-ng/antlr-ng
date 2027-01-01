/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { CppTargetGenerator } from "../../src/CppTargetGenerator.js";
import { CSharpTargetGenerator } from "../../src/CSharpTargetGenerator.js";
import { GoTargetGenerator } from "../../src/GoTargetGenerator.js";
import { JavaTargetGenerator } from "../../src/JavaTargetGenerator.js";
import { PHPTargetGenerator } from "../../src/PHPTargetGenerator.js";
import { Python3TargetGenerator } from "../../src/Python3TargetGenerator.js";
import { SwiftTargetGenerator } from "../../src/SwiftTargetGenerator.js";

class TestCppTargetGenerator extends CppTargetGenerator {
    public escape(codePoint: number): string {
        return this.escapeCodePoint(codePoint);
    }
}

class TestCSharpTargetGenerator extends CSharpTargetGenerator {
    public escape(codePoint: number): string {
        return this.escapeCodePoint(codePoint);
    }
}

class TestGoTargetGenerator extends GoTargetGenerator {
    public escape(codePoint: number): string {
        return this.escapeCodePoint(codePoint);
    }
}

class TestJavaTargetGenerator extends JavaTargetGenerator {
    public escape(codePoint: number): string {
        return this.escapeCodePoint(codePoint);
    }
}

class TestPHPTargetGenerator extends PHPTargetGenerator {
    public escape(codePoint: number): string {
        return this.escapeCodePoint(codePoint);
    }
}

class TestPython3TargetGenerator extends Python3TargetGenerator {
    public escape(codePoint: number): string {
        return this.escapeCodePoint(codePoint);
    }
}

class TestSwiftTargetGenerator extends SwiftTargetGenerator {
    public escape(codePoint: number): string {
        return this.escapeCodePoint(codePoint);
    }
}

describe("Unicode code point escapes", () => {
    const cpp = new TestCppTargetGenerator();
    const csharp = new TestCSharpTargetGenerator();
    const go = new TestGoTargetGenerator();
    const java = new TestJavaTargetGenerator();
    const php = new TestPHPTargetGenerator();
    const python = new TestPython3TargetGenerator();
    const swift = new TestSwiftTargetGenerator();

    it("latinJavaEscape", () => {
        expect(java.escape(0x0061)).toBe("\\u0061");
    });

    it("latinPythonEscape", () => {
        expect(python.escape(0x0061)).toBe("\\u0061");
    });

    it("latinSwiftEscape", () => {
        expect(swift.escape(0x0061)).toBe("\\u{0061}");
    });

    it("bmpJavaEscape", () => {
        expect(java.escape(0xABCD)).toBe("\\uABCD");
    });

    it("bmpPythonEscape", () => {
        expect(python.escape(0xABCD)).toBe("\\uABCD");
    });

    it("bmpSwiftEscape", () => {
        expect(swift.escape(0xABCD)).toBe("\\u{ABCD}");
    });

    it("smpJavaEscape", () => {
        expect(java.escape(0x1F4A9)).toBe("\\uD83D\\uDCA9");
    });

    it("smpPythonEscape", () => {
        expect(python.escape(0x1F4A9)).toBe("\\U0001F4A9");
    });

    it("smpSwiftEscape", () => {
        expect(swift.escape(0x1F4A9)).toBe("\\u{1F4A9}");
    });

    it.each([
        ["Cpp", cpp, "\\uABCD", "\\U0001F4A9"],
        ["CSharp", csharp, "\\uABCD", "\\U0001F4A9"],
        ["Go", go, "\\uABCD", "\\U0001F4A9"],
        ["PHP", php, "\\u{ABCD}", "\\u{1F4A9}"],
    ])("%s escapes BMP and supplementary code points", (_name, generator, bmp, smp) => {
        expect(generator.escape(0xABCD)).toBe(bmp);
        expect(generator.escape(0x1F4A9)).toBe(smp);
    });

});
