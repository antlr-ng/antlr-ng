[![GitHub Workflow Status (with event)](https://img.shields.io/github/actions/workflow/status/antlr-ng/antlr-ng/nodejs.yml?branch=main&style=for-the-badge&color=green&logo=github)](https://github.com/antlr-ng/antlr-ng/actions/workflows/nodejs.yml)
![License](https://img.shields.io/github/license/antlr-ng/antlr-ng?style=for-the-badge&color=lightgreen)
[![Weekly Downloads](https://img.shields.io/npm/dw/@antlr-ng/antlr-ng?style=for-the-badge&color=blue)](https://www.npmjs.com/package/@antlr-ng/antlr-ng)
[![npm version](https://img.shields.io/npm/v/@antlr-ng/antlr-ng?style=for-the-badge&color=yellow)](https://www.npmjs.com/package/@antlr-ng/antlr-ng)

<p align="center">
<img src="https://raw.githubusercontent.com/antlr-ng/antlr-ng/main/docs/antlr-ng-logo3.svg" title="ANTLR Next Generation" alt="antlr-ng the parser generator" height="200" /><br/>
<label style="font-size: 90%">Part of the Next Generation ANTLR Project</label>
</p>

<hr />

# <span class="antlrng">antlr-ng</span> - Next Generation ANTLR

**Another Tool for Language Recognition**

antlr-ng takes a language definition in an ANTLR grammar file and generates parsers, lexers, listeners and visitors for your target language. It is a TypeScript-based parser generator and a complete port of ANTLR4 4.13.2, enhanced with Unicode 16 support and a new, pluggable code generation architecture.

## Repository Layout

This repository contains the antlr-ng tool and its default target generators. Both are separate npm packages with their own versions, which are developed together in an npm workspace:

| Package | Folder | Description |
|---|---|---|
| [@antlr-ng/antlr-ng](https://www.npmjs.com/package/@antlr-ng/antlr-ng) | [packages/antlr-ng](./packages/antlr-ng/readme.md) | The tool: grammar processing, analysis, code generation engine and the generator API. |
| [@antlr-ng/antlr-ng-default-generators](https://www.npmjs.com/package/@antlr-ng/antlr-ng-default-generators) | [packages/default-generators](./packages/default-generators/README.md) | The default target generators for TypeScript, Java, C++, C#, Go, Python3, Dart, Swift and PHP. |

## Key Features

- Full ANTLR4 grammar support, including left recursion, semantic predicates, lexer modes and grammar imports (also by file path).
- Target-language agnostic tool: code generation is provided by external target generator packages. A target generator matching the desired target language is required to generate a parser.
- Configurable through an antlr-ng config file, with one or more target generators passed in via the `generators` field.
- The familiar command line interface still works (`antlr-ng -Dlanguage=... ...`).
- Generator API (`ITargetGenerator`, `GeneratorBase`, output model objects) exported for writing custom target generators.
- Unicode 16 support.
- Runs on Node.js and uses a lightweight in-memory file system (`MemoryFileSystem`) internally, which allows using it as a library without touching the disk or in a browser.
- No StringTemplate templates anymore: all target generators are written in TypeScript.

## Requirements

- Node.js 22.12 or later.

## Installation

antlr-ng does not contain any target code generation itself. For every parser you want to generate, you need a **target generator package for the target language of the parser** (for example TypeScript, Java, C++, C#, Go, Python3, Dart, Swift or PHP). Target generators are external packages that implement the generator API of antlr-ng.

The tool and the target generator must be installed in the same scope (both locally in the project or both globally). A mixed installation (for example, a globally installed `antlr-ng` with the generator only in a local project) is not supported, because a generator has to use the same copy of `@antlr-ng/antlr-ng` as the tool.

For convenience, the package `@antlr-ng/antlr-ng-default-generators` provides the default target generators for the languages supported by antlr-ng 1.x. It is a migration aid; using it is **not mandatory** if you want to use another target generator package. Any package that exports generator classes implementing `ITargetGenerator` can be used. (There are no other target generator packages available yet.)

### Global Installation (Command Line)

> [!WARNING]
> The legacy command line (running antlr-ng without a config file) is deprecated and will be removed in antlr-ng 3.0. Use an antlr-ng config file instead.
>
> The legacy command line always uses `@antlr-ng/antlr-ng-default-generators` (the package name is hardcoded), so that package must be installed in the same scope even if you want to use another target generator.

Install the tool and the default generators globally:

```bash
npm install -g @antlr-ng/antlr-ng @antlr-ng/antlr-ng-default-generators
```

The legacy command line works as in 1.x:

```bash
antlr-ng -Dlanguage=TypeScript -o generated MyGrammar.g4
```

Without `-Dlanguage` the TypeScript generator is used. The command line loads `@antlr-ng/antlr-ng-default-generators` dynamically and creates only the generator for the selected language. Other target generator packages cannot be selected on the legacy command line; use a config file for them.

### TypeScript Project (Config File)

Installing into a TypeScript project takes a bit more setup, but works the same way: install the tool and a target generator for the target language into the project's `package.json`:

```bash
npm install --save-dev @antlr-ng/antlr-ng
npm install --save-dev @antlr-ng/antlr-ng-default-generators
```

The second command installs the default generators for convenience. Replace it with another target generator package if one exists for your target language.

Create a configuration file (for example `antlr-ng.config.mjs`; TypeScript projects can use a `.ts` or `.mts` config when their Node runtime or loader supports it):

```javascript
import { defineConfig } from "@antlr-ng/antlr-ng";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

export default defineConfig({
    grammarFiles: ["MyGrammar.g4"],
    generationOptions: {
        outputDirectory: "generated",
        generateListener: true,
        generateVisitor: true,
    },
    generators: [new TypeScriptTargetGenerator()],
});
```

Run the tool:

```bash
npx antlr-ng -c antlr-ng.config.mjs
```

A grammar with `options { language = TypeScript; }` (or `-Dlanguage=TypeScript`) selects the matching configured generator; without a language option all configured generators generate the grammar. `language = None` writes only the language-independent metadata (`.interp` and `.tokens` files).

## Using antlr-ng as a Library

```typescript
import { defineConfig, MemoryFileSystem, Tool } from "@antlr-ng/antlr-ng";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

const fileSystem = new MemoryFileSystem();
fileSystem.writeFileSync("/MyGrammar.g4", "grammar MyGrammar;\ns : ID+ EOF ;\nID : [a-z]+ ;\n");
const tool = new Tool(fileSystem);
const success = tool.generate(defineConfig({
    grammarFiles: ["/MyGrammar.g4"],
    generationOptions: { outputDirectory: "/generated" },
    generators: [new TypeScriptTargetGenerator()],
}));
```

The package exports `Tool`, `Grammar`, `LexerGrammar`, `defineConfig`, `MemoryFileSystem`, `IFileSystem`, the configuration types, the target generator API (`ITargetGenerator`, `GeneratorBase`, `OutputModelObjects`) and related model/AST types. The tool works on absolute paths in a file system implementation. If none is passed to the `Tool` constructor, it creates an empty `MemoryFileSystem`. Pass a populated `MemoryFileSystem` or your own `IFileSystem` implementation to read grammars and write generated files elsewhere. The command line tool maps the same interface directly to the host file system.

## Target Generators

Target generators are TypeScript classes that extend `GeneratorBase` and implement `ITargetGenerator`. They are exported by generator packages and instantiated in the `generators` array of an antlr-ng config. The default package ships generators for:

- TypeScript (`TypeScriptTargetGenerator`)
- Java (`JavaTargetGenerator`)
- C++ (`CppTargetGenerator`)
- C# (`CSharpTargetGenerator`)
- Go (`GoTargetGenerator`)
- Python3 (`Python3TargetGenerator`)
- Dart (`DartTargetGenerator`)
- Swift (`SwiftTargetGenerator`)
- PHP (`PHPTargetGenerator`)

See the [default generators package](./packages/default-generators/README.md) for details about these generators and how to write your own.

## Development

Node.js 22.12 or later is required. Install the dependencies and build both packages in the root folder:

```bash
npm i
npm run build
npm test
```

The root scripts `build`, `test`, `coverage`, `lint`, `lint:fix` and `check` run the corresponding scripts of both packages. To run a script for one package only, add `-w packages/antlr-ng` or `-w packages/default-generators`. See [Building antlr-ng](./packages/antlr-ng/docs/building-antlr-ng.md) for details.

`npm run test:targets` compiles and runs the generated code of the target languages in Docker containers: Java, Python 3, Go, PHP, C#, Dart, C++ and Swift. TypeScript runs in-process, as part of the regular test suite. The grammars of the code generation specs are only compiled. The container images carry a hash of their definition as tag and are published to ghcr.io by the [Target images](./.github/workflows/target-images.yml) workflow on pushes to `dev` and `main`. The test runner pulls an image when it is not available locally and builds it otherwise (e.g. for an unpublished change to a container definition or without access to the registry). Without a running Docker daemon these tests are skipped, except in CI. To run only some targets, set `ANTLR_NG_TEST_TARGETS` to a comma separated list of the folder names in [tests/targets](./packages/default-generators/tests/targets), e.g. `ANTLR_NG_TEST_TARGETS=java npm run test:targets`.

## Documentation

- [antlr-ng website](https://www.antlr-ng.org) – documentation, getting started and guides.
- [Release notes](./packages/antlr-ng/release-notes.md)
- [README for antlr-ng 1.x](./packages/antlr-ng/legacy-readme.md) – the previous version, including its project background and supported targets.

## About the ANTLR Next Generation Project

antlr-ng started as a TypeScript port of the ANTLR4 4.13.2 tool and is part of the ANTLR Next Generation project. The project aims to separate the parser generator tool from target generators and target runtimes, so that target languages can be maintained by people who know the language. See the [antlr-ng website](https://www.antlr-ng.org) and the [1.x README](./packages/antlr-ng/legacy-readme.md) for the project history and background.
