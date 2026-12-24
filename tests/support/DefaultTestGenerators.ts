/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { TestTargetGenerator } from "./TestTargetGenerator.js";

class CppTestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "Cpp";
    public static readonly languageSpecifiers = ["cpp", "c++"];

    public constructor() {
        super(false, {
            id: "generator.test.cpp",
            language: CppTestTargetGenerator.language,
            languageSpecifiers: CppTestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".cpp",
            needsDeclarationFile: true,
            declarationFileExtension: ".h",
        });
    }
}

class CSharpTestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "CSharp";
    public static readonly languageSpecifiers = ["csharp", "c#"];

    public constructor() {
        super(false, {
            id: "generator.test.csharp",
            language: CSharpTestTargetGenerator.language,
            languageSpecifiers: CSharpTestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".cs",
        });
    }
}

class DartTestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "Dart";
    public static readonly languageSpecifiers = ["dart"];

    public constructor() {
        super(false, {
            id: "generator.test.dart",
            language: DartTestTargetGenerator.language,
            languageSpecifiers: DartTestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".dart",
        });
    }
}

class GoTestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "Go";
    public static readonly languageSpecifiers = ["go"];

    public constructor() {
        super(false, {
            id: "generator.test.go",
            language: GoTestTargetGenerator.language,
            languageSpecifiers: GoTestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".go",
        });
    }
}

class JavaTestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "Java";
    public static readonly languageSpecifiers = ["java"];

    public constructor() {
        super(false, {
            id: "generator.test.java",
            language: JavaTestTargetGenerator.language,
            languageSpecifiers: JavaTestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".java",
        });
    }
}

class PHPTestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "PHP";
    public static readonly languageSpecifiers = ["php"];

    public constructor() {
        super(false, {
            id: "generator.test.php",
            language: PHPTestTargetGenerator.language,
            languageSpecifiers: PHPTestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".php",
        });
    }
}

class Python3TestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "Python3";
    public static readonly languageSpecifiers = ["python3", "python"];

    public constructor() {
        super(false, {
            id: "generator.test.python3",
            language: Python3TestTargetGenerator.language,
            languageSpecifiers: Python3TestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".py",
        });
    }
}

class SwiftTestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "Swift";
    public static readonly languageSpecifiers = ["swift"];

    public constructor() {
        super(false, {
            id: "generator.test.swift",
            language: SwiftTestTargetGenerator.language,
            languageSpecifiers: SwiftTestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".swift",
            wantsBaseVisitor: true,
        });
    }
}

class TypeScriptTestTargetGenerator extends TestTargetGenerator {
    public static readonly language = "TypeScript";
    public static readonly languageSpecifiers = ["typescript", "ts"];

    public constructor() {
        super(false, {
            id: "generator.test.typescript",
            language: TypeScriptTestTargetGenerator.language,
            languageSpecifiers: TypeScriptTestTargetGenerator.languageSpecifiers,
            codeFileExtension: ".ts",
        });
    }
}

export {
    CppTestTargetGenerator, CSharpTestTargetGenerator, DartTestTargetGenerator, GoTestTargetGenerator,
    JavaTestTargetGenerator, PHPTestTargetGenerator, Python3TestTargetGenerator, SwiftTestTargetGenerator,
    TypeScriptTestTargetGenerator,
};
