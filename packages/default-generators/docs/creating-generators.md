# Creating a Target Generator

Target generators for other languages can live in their own packages and only need the public API exported by
`@antlr-ng/antlr-ng`.

## Creating a New Generator

To create a new target generator:

1. Create a new file in the `src` directory (e.g., `KotlinTargetGenerator.ts`).
2. Extend `GeneratorBase` for common functionality; it already implements `ITargetGenerator`.
3. Implement all abstract methods. The JSDoc on the abstract methods of `GeneratorBase` describes what each method
   renders. The most important methods are:
   - `renderParserFile(parameters)` and `renderLexerFile(parameters)`
   - `renderListenerFile(parameters)` and `renderBaseListenerFile(parameters)` (if needed)
   - `renderVisitorFile(parameters)` and `renderBaseVisitorFile(parameters)` (if needed)
   - `renderTestFile(parameters)` for test harness generation
   - The render methods for the output model objects (for example `renderMatchToken`, `renderRuleFunction` or
     `renderStructDecl`)
   - The left-recursion helpers and the lexer command renderers

   The file render methods take a parameter object with `file` (the model object), `declaration` (whether a
   declaration file is requested) and `options` (the generation options from the configuration).
4. Define language-specific properties:
   - static `language` and `languageSpecifiers` metadata
   - `codeFileExtension` (e.g., ".java", ".cpp")
   - `declarationFileExtension` (e.g., ".h" for C++)
   - `reservedWords` set
   - Override `escapeCodePoint()` if the target language uses a different Unicode escape syntax than Java
   - Other language-specific settings

## Key Concepts

### Output Model Objects

The generators process output model objects (OMOs) which represent semantic elements of the grammar:

- `ParserFile`, `LexerFile` - Top-level file structures
- `RuleFunction` - Parser rules
- `StructDecl` - Rule context classes
- `SrcOp` - Various source operations (match, invoke, etc.)

The structure of the generators closely follows the old ANTLR4 ST4 templates for easier migration. A naming scheme
is used to map OMO types (and hence string template names) to render method names. For example, the `ParserFile`
OMO is rendered by the `renderParserFile` method. The model classes are exported by `@antlr-ng/antlr-ng` in the
`OutputModelObjects` namespace.

### Source Operations

`GeneratorBase` maps output model object types to their render methods. This allows clean separation of concerns
and easy addition of new operations. The lookup maps are built in `setUp()`, which is called once before the first
generator run.

### Code Generation Flow

1. antlr-ng parses the grammar file(s) and creates a parse tree.
2. The parse tree is converted to an AST and processed to create output model objects. There are several phases
   involved in this process (grammar import, semantic phase, left recursion removal etc.).
3. The generated output model is passed to the code generator, which in turn invokes the target generator(s).
4. A target generator walks the model and renders code.
5. The rendered code is written to output files.

### Renderer Dispatch

`GeneratorBase` builds lookup tables from model object classes to their render methods in `setUp()`. The tool calls
`setUp()` once before it starts generating. The render methods are regular methods, so a subclass overrides them
with the `override` keyword and can call the base implementation with `super`.

## Testing a Generator

Generator tests live in `tests/specs/Test<Language>CodeGeneration.spec.ts`. The helpers in
`tests/support/TestHelper.ts` generate parser and lexer code in the in-memory file system without writing files.
`tests/support/CodeGenerationHelper.ts` runs the complete tool pipeline, and `tests/support/ToolTestUtils.ts` writes
generated TypeScript files to a temporary directory and executes them with the `antlr4ng` runtime, which is a
development dependency of this package. Execution tests use test grammars from the antlr-ng package in the same
repository (`packages/antlr-ng/tests/grammars`), such as `Java.g4` and `Psl.g4`.
