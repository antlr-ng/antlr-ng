---
applyTo: "packages/default-generators/**"
---

# GitHub Copilot Instructions for @antlr-ng/antlr-ng-default-generators

These instructions add to [copilot-instructions.md](../copilot-instructions.md), whose code style and ESLint rules apply
to this package as well. All paths below are relative to `packages/default-generators/`, and all npm commands run
in that folder (or from the repository root with `-w packages/default-generators`).

## Project Overview

@antlr-ng/antlr-ng-default-generators is the NPM package with the default target generators for [antlr-ng](https://www.antlr-ng.org/). The TypeScript classes render parser, lexer, listener and visitor code for 9 target languages: TypeScript, Java, C++, C#, Go, Python3, Dart, Swift, and PHP.

**Key characteristics:**
- The generators were converted from the StringTemplate templates of ANTLR4 and produce the same output as the old ST4 based generation
- Each generator operates on the output model objects that antlr-ng's code generation engine passes to it
- `@antlr-ng/antlr-ng` is a peer dependency: generators must use the tool's classes, not a second copy
- Runs in Node.js environment with no file system access of its own (antlr-ng supplies the file system)

## Architecture

The codebase is organized into several key directories:

- **src/**: The target generator classes, one file per language (e.g. `TypeScriptTargetGenerator.ts`)
- **src/index.ts**: The package entry, which exports all generator classes
- **tests/specs/**: Test suite using Vitest, including the generator tests and `generators/built-in.spec.ts`
- **tests/support/**: Test helpers (e.g. `TestHelper.ts` for code generation into a virtual file system)
- **tests/grammars/**: Grammars used by the tests (e.g. the MySQL lexer/parser grammars)

## Code Style and Standards

The TypeScript configuration, ESLint rules and code patterns are the same as for antlr-ng (see
[copilot-instructions.md](../copilot-instructions.md)). The sources are compiled with `tsc -p tsconfig.json`.

## Testing Guidelines

### Test Framework: Vitest

- Test files use `.spec.ts` extension
- Tests located in `tests/specs/` directory
- Test timeout: 10 seconds (configurable via testTimeout)
- Use concurrent test execution when possible
- Test file pattern: `TestXxx.spec.ts` where Xxx describes the feature

### Running Tests

```bash
npm test                          # Run all tests
npm run coverage                  # Run all tests with coverage
npm run lint                      # Check sources and tests with ESLint
npm run check                     # Type check the sources
npx tsc -p tests/tsconfig.json    # Type check the tests
```

### Test Structure

Use the helpers in `tests/support/TestHelper.ts` to generate code without writing physical files:

```typescript
import { describe, it, expect } from "vitest";

import { TypeScriptTargetGenerator } from "../../src/TypeScriptTargetGenerator.js";
import { generateParserCode } from "../support/TestHelper.js";

describe("FeatureName", () => {
    it("should handle basic case", () => {
        const generator = new TypeScriptTargetGenerator(false);
        generator.setUp();

        const code = generateParserCode(generator, "grammar T;\na : ID ;\nID : [a-z]+ ;\n");
        expect(code).toContain("expected");
    });
});
```

The built-in generator tests (`tests/specs/generators/built-in.spec.ts`) write the generated MySQL files to `tests/generated/` (git-ignored) for manual inspection.

## Build and Development Workflow

### Build Process

```bash
npm run build                    # Compile sources with tsc to dist/
npm run lint                     # Check sources and tests with ESLint
npm run lint:fix                 # Check sources and fix what ESLint can fix
npm run check                    # Type check the sources without emitting
npm run tsc:native -- -p tests/tsconfig.json  # Type check the tests
```

### Using the Tool API

- Import generator support types from the public package entry:
  `import { GeneratorBase, defineConfig, ... } from "@antlr-ng/antlr-ng";`
- Never import from relative paths into `packages/antlr-ng`. The npm workspace links `@antlr-ng/antlr-ng` to
  that package, so the classes come from the tool build (`packages/antlr-ng/dist`). Build antlr-ng before building
  or testing this package.
- The tool calls `setUp()` on each configured generator before the first use. Tests must call it explicitly.

## Common Tasks and Patterns

### Adding a Target Generator

To add a target language:

1. Create `src/XxxTargetGenerator.ts` which extends `GeneratorBase` and implements `ITargetGenerator`.
2. Define static `language` and `languageSpecifiers` metadata and initialize the instance fields `language` and
   `languageSpecifiers` from them. The legacy command line selects a generator class by this metadata.
3. Implement the required render methods and language-specific properties (`codeFileExtension`,
   `declarationFileExtension`, `reservedWords`, etc.).
4. Export the class from `src/index.ts`.
5. Add a test in `tests/specs/TestXxxCodeGeneration.spec.ts` and update the export test in
   `tests/specs/TestGeneratorExports.spec.ts`.
6. Test with representative grammars from the grammars-v4 repository.

### Code Generation Flow

1. antlr-ng parses the grammar, runs the semantic and ATN phases and builds output model objects.
2. The tool calls the generator's `renderParserFile`, `renderLexerFile`, `renderListenerFile`,
   `renderVisitorFile` and `renderBaseListenerFile`/`renderBaseVisitorFile` with the model objects.
3. A generator walks the model objects and renders code. The `srcOpMap` maps output model types to render
   methods.
4. antlr-ng writes the rendered files.

## Common Pitfalls to Avoid

1. **Module imports**: Always use `.js` extension, not `.ts`
2. **Module identity**: Import tool classes only from `@antlr-ng/antlr-ng`; a second copy of the tool's model
   classes breaks code generation
3. **Arrow functions**: Must have block body with explicit return
4. **Generated files**: Don't edit files in `tests/generated/`
5. **Null checks**: TypeScript strict null checks are enabled - handle undefined/null explicitly
6. **Line length**: Keep lines under 120 characters
7. **Comments**: Only add JSDoc comments for public APIs unless necessary for clarity
8. **Static lookup maps**: `setUp()` must not be called from the constructor, because the lookup maps use `this`.
   Classes which override `setUp()` must call `super.setUp()` first.

## Performance Considerations

- Code generation can be memory-intensive for large grammars
- Avoid spreading large line lists into function calls (`lines.push(...other)`); use `this.append()` instead, as
  large files can otherwise overflow the call stack
- Use lazy initialization where appropriate
- Cache frequently accessed data structures

## Documentation

- Use JSDoc for all public APIs
- Include `@param` for parameters with descriptions
- Include `@returns` for return values with descriptions
- Document thrown exceptions with `@throws`
- Keep documentation concise but complete

## Target Language Support

Currently supported target languages:
- Cpp (C++)
- CSharp (C#)
- Dart
- Go
- Java
- PHP
- Python3
- Swift
- TypeScript

## Version and Release

- Version defined in `package.json`
- Generated code checks the version of the target runtime where the target requires it (e.g. 4.13.2 for the
  ANTLR4 Java, Python and Dart runtimes), not the antlr-ng version

## Additional Resources

- Main documentation: https://www.antlr-ng.org
- Grammars repository: https://github.com/antlr/grammars-v4
- Original ANTLR4: https://github.com/antlr/antlr4
