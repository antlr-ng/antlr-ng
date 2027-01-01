[![GitHub Workflow Status (with event)](https://img.shields.io/github/actions/workflow/status/antlr-ng/antlr-ng-default-generators/nodejs.yml?branch=main&style=for-the-badge&color=green&logo=github)](https://github.com/antlr-ng/antlr-ng-default-generators/actions/workflows/nodejs.yml)
![License](https://img.shields.io/github/license/antlr-ng/antlr-ng-default-generators?style=for-the-badge&color=lightgreen)
[![Weekly Downloads](https://img.shields.io/npm/dw/@antlr-ng/antlr-ng-default-generators?style=for-the-badge&color=blue)](https://www.npmjs.com/package/@antlr-ng/antlr-ng-default-generators)
[![npm version](https://img.shields.io/npm/v/@antlr-ng/antlr-ng-default-generators?style=for-the-badge&color=yellow)](https://www.npmjs.com/package/@antlr-ng/antlr-ng-default-generators)

<p align="center">
<img src="https://raw.githubusercontent.com/antlr-ng/antlr-ng/main/docs/antlr-ng-logo4.svg" title="ANTLR Next Generation" alt="antlr-ng the parser generator" height="200"/><br/>
<label style="font-size: 90%">Part of the Next Generation ANTLR Project</label>
</p>
<hr />

# antlr-ng Default Target Generators

This package contains the default target generators for [antlr-ng](https://www.antlr-ng.org/).

> [!NOTE]
> antlr-ng 2.0 is not limited to these generators. Target code generation is provided by external target generator packages, and any package that exports generator classes implementing `ITargetGenerator` and extending `GeneratorBase` can be used in an antlr-ng config file. The default generators in this package are a migration aid for the languages supported by antlr-ng 1.x until other target generator packages are available.

## Installation

The package has `@antlr-ng/antlr-ng` as a peer dependency, because a generator must use the same copy of the tool as the application. Install both packages in the same scope.

### Local installation (projects and config files)

```bash
npm install --save-dev @antlr-ng/antlr-ng @antlr-ng/antlr-ng-default-generators
```

Add the generators to an antlr-ng config file:

```typescript
import { defineConfig } from "@antlr-ng/antlr-ng";
import { JavaTargetGenerator, TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

export default defineConfig({
    grammarFiles: ["MyGrammar.g4"],
    generators: [new TypeScriptTargetGenerator(), new JavaTargetGenerator()],
});
```

### Global installation (command line)

> [!WARNING]
> The legacy command line (running antlr-ng without a config file) is deprecated and will be removed in antlr-ng 3.0. Use an antlr-ng config file instead. The legacy command line always uses this package (its name is hardcoded), so it must be installed even if you want to use another target generator.

```bash
npm install -g @antlr-ng/antlr-ng @antlr-ng/antlr-ng-default-generators
```

With a global installation, the legacy command line selects a generator with `-Dlanguage`:

```bash
antlr-ng -Dlanguage=TypeScript MyGrammar.g4
```

The legacy command line loads this package dynamically and creates only the selected generator.

A mixed installation (for example, globally installed antlr-ng with the generators only in a local project) is not supported, because both packages must resolve to the same `@antlr-ng/antlr-ng` instance.

The package exports all generator classes (`TypeScriptTargetGenerator`, `JavaTargetGenerator`, `CppTargetGenerator`, `CSharpTargetGenerator`, `GoTargetGenerator`, `Python3TargetGenerator`, `DartTargetGenerator`, `SwiftTargetGenerator`, `PHPTargetGenerator`). A config file instantiates only the generators it needs. Each class provides its language name and specifiers as static metadata (`language`, `languageSpecifiers`), so a tool can select a generator without instantiating all classes. To use a different target generator, install its package in the same scope and add its generator classes to the config file; the default generators are not required.

## Overview

Target generators implement the `ITargetGenerator` interface and extend `GeneratorBase`; both are exported by `@antlr-ng/antlr-ng`. They process output model objects exported by `@antlr-ng/antlr-ng` and generate language-specific code.

## Documentation

- [Available Generators](./docs/generators.md) — describes what each default generator produces, the generated files,
  runtime compatibility and language-specific details.
- [Creating a Target Generator](./docs/creating-generators.md) — explains the key concepts and how to write a
  generator for a new language.
- [Customizing a Generator](#customizing-a-generator-for-your-project) — shows how to adapt a default generator to
  your project.

## Customizing a Generator for Your Project

The default generators are normal classes. If you only need to change parts of the generated code, you do not have
to write a complete generator: extend one of the default generators and override the method that produces the part
you want to change.

### Adding a license header

Create a small generator in your project, for example `LicensedTypeScriptGenerator.ts`:

```typescript
import { type Lines, OutputModelObjects } from "@antlr-ng/antlr-ng";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

export class LicensedTypeScriptGenerator extends TypeScriptTargetGenerator {
    protected override renderFileHeader(file: OutputModelObjects.OutputFile): Lines {
        return [
            "/* Copyright (c) Example Corp. Licensed under the MIT License. */",
            ...super.renderFileHeader(file),
        ];
    }
}
```

Use your own class in the antlr-ng configuration file instead of the original generator:

```typescript
import { defineConfig } from "@antlr-ng/antlr-ng";
import { LicensedTypeScriptGenerator } from "./LicensedTypeScriptGenerator.js";

export default defineConfig({
    grammarFiles: ["Expr.g4"],
    generators: [new LicensedTypeScriptGenerator()],
});
```

### Changing other parts of the output

All render methods are regular methods. Override the method for the part of the output you want to change with the
`override` keyword and call the original implementation with `super`. For example, override `renderMatchToken` to
change how token matches are generated or `renderRuleFunction` to change how parser rules are rendered. The
methods and what they render are described in the JSDoc of `GeneratorBase` and `ITargetGenerator`.

A generator can also override properties such as `wantsBaseVisitor` or `supportsOverloadedMethods` if a language or
project needs different behavior. For a completely new target language, see
[Creating a Target Generator](./docs/creating-generators.md).
