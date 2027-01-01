/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

// Renders all files of a generated grammar with many rules in one built-in target generator and prints the line count
// of each result as JSON (or the error message if rendering failed). It runs in a separate Node.js process with a
// small stack (see TestLargeGrammarGeneration.spec.ts), because the test workers have a larger stack than a normal
// Node.js process and a smaller stack lowers the size at which a spread call fails.

import { defineConfig, MemoryFileSystem, Tool, type ITargetGenerator } from "@antlr-ng/antlr-ng";

import { CppTargetGenerator } from "../../src/CppTargetGenerator.js";
import { CSharpTargetGenerator } from "../../src/CSharpTargetGenerator.js";
import { DartTargetGenerator } from "../../src/DartTargetGenerator.js";
import { GoTargetGenerator } from "../../src/GoTargetGenerator.js";
import { JavaTargetGenerator } from "../../src/JavaTargetGenerator.js";
import { PHPTargetGenerator } from "../../src/PHPTargetGenerator.js";
import { Python3TargetGenerator } from "../../src/Python3TargetGenerator.js";
import { SwiftTargetGenerator } from "../../src/SwiftTargetGenerator.js";
import { TypeScriptTargetGenerator } from "../../src/TypeScriptTargetGenerator.js";

const ruleCount = Number(process.argv[2]);
const language = process.argv[3];

// Parser rules have predicates and two labeled alternatives, lexer rules have actions, so that the sempred and
// action functions and the listener/visitor files grow with the rule count as well.
const predicates = "{true}? ".repeat(6);
const actions = "{this.count++;} ".repeat(6);
const parserRules = Array.from({ length: ruleCount }, (_, i) => {
    return `r${i} : ${predicates}ID (',' ID)* # A${i} | INT # B${i} ;`;
});
const lexerRules = Array.from({ length: ruleCount }, (_, i) => {
    return `K${i} : 'k${i}' ${predicates.repeat(3)}${actions};`;
});
const grammarText = `grammar T;\ns : r0 EOF ;\n${parserRules.join("\n")}\n${lexerRules.join("\n")}\n` +
    "ID : [a-z]+ ;\nINT : [0-9]+ ;\nWS : ' ' -> skip ;\n";

const allGenerators: ITargetGenerator[] = [
    new TypeScriptTargetGenerator(),
    new CppTargetGenerator(),
    new CSharpTargetGenerator(),
    new DartTargetGenerator(),
    new GoTargetGenerator(),
    new JavaTargetGenerator(),
    new PHPTargetGenerator(),
    new Python3TargetGenerator(),
    new SwiftTargetGenerator(),
];
const generators = allGenerators.filter((generator) => {
    return generator.language === language;
});

if (generators.length === 0) {
    throw new Error(`Unknown target language: ${language}`);
}

const fileSystem = new MemoryFileSystem();
const grammarFile = "/T.g4";
fileSystem.writeFileSync(grammarFile, grammarText);

const parameters = defineConfig({
    grammarFiles: [grammarFile],
    generationOptions: {
        outputDirectory: "/out",
        generateListener: true,
        generateVisitor: true,
        generateBaseListener: true,
        generateBaseVisitor: true,
        generateDeclarationFile: true,
    },
    generators,
});

const tool = new Tool(fileSystem);
const result: Record<string, number | string> = { errors: tool.errorManager.errors };
try {
    tool.generate(parameters);
    result.errors = tool.errorManager.errors;

    for (const file of fileSystem.readdirSync("/out", "utf-8")) {
        const content = fileSystem.readFileSync(`/out/${file}`, "utf-8");
        result[`${language}.${file}`] = content.split("\n").length;
    }
} catch (e) {
    result.error = String(e);
}

console.log(JSON.stringify(result));
