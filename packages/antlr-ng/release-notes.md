<p align="center">
<img src="https://raw.githubusercontent.com/antlr-ng/antlr-ng/main/packages/antlr-ng/docs/antlr-ng-logo3.svg" title="ANTLR Next Generation" alt="antlr-ng the parser generator" height="200"/><br/>
<label style="font-size: 90%">Part of the Next Generation ANTLR Project</label>
</p>
<hr />

# antlr-ng Release Notes

## 2.1.0

- Added a grammar analysis API: `Tool.analyze()` processes grammars without generating code or writing files and
  returns the processed grammars (including implicit lexer grammars and imports) and the issues collected through a
  `ToolListener`. Token vocabularies of grammars analyzed in the same run are resolved in memory, so `tokenVocab`
  grammars need no `.tokens` file. `Grammar.getTokenVocabOutput()` and `Grammar.createInterpreterData()` expose the
  `.tokens` content and the interpreter data without files, and `grammarSyntax` exports the serialized syntax data of
  the antlr-ng grammar language (token and rule names, channels, modes, ATN and token constants).
- Fixed splitting of rule arguments, return values and locals that contain parentheses. After a `(`, the parser
  looked for `#` instead of `)`, so every declaration after the first parenthesis was merged into one. For example,
  `[int a = f(1), int b]` produced a single argument `a` with the initial value `f(1), int b`.
- Fixed case-insensitive lexer rules matching unrelated letters for characters whose case mapping consists of more
  than one code point. For example, `'ß'` matched `S`, because its upper case is `SS`. Such characters now keep their
  code point, like Java's simple case mapping, so `'ß'` only matches `ß`. The lower case of `İ` is still `i`, and the
  upper case of Greek letters with iota subscript is their title case letter (`'ᾳ'` matches `ᾼ`), as in Java.
- Removed the unused `Character` helpers `isIdentifierIgnorable()`, `isJavaIdentifierPart()`,
  `isJavaIdentifierStart()`, `isUnicodeIdentifierPart()` and `isUnicodeIdentifierStart()`. Some of them returned
  wrong results: `isIdentifierIgnorable()` returned true for every code point, and `isUnicodeIdentifierPart()`
  rejected digits.
- Fixed `ThrowRecognitionException` (the base of the `ThrowNoViableAlt` output model) never setting
  `grammarCharPosInLine`. The constructor assigned the column to `grammarLine` instead, so `grammarLine` held the
  column and `grammarCharPosInLine` was undefined.
- Fixed the `warningsAreErrors` message option, which emitted the same warning again as a warning until the call stack
  overflowed. A warning now emits one `WarningTreatedAsErrors` error at the warning's location and remains reported as
  a warning.
- Removed the `Issue.fromIssue()` method. It only copied an issue with the same code and severity; a new `Issue` must
  be created for a different code.
- Removed the deprecated `UnicodeEscapes` class. The language-specific escaping of Unicode code points is now
  implemented by `GeneratorBase.escapeCodePoint()`, which provides a Java-style default implementation and is
  overridden by target generators with a different syntax.
- Public and protected methods and constructors with more than two parameters now take a single parameter object, for
  example `tool.process({ g, configuration, genCode: true })`,
  `Grammar.forFile({ grammarClass, fileName, grammarText })` and
  `choice.getThrowNoViableAlt({ factory, ast, grammarFile })`. The generator API (`ITargetGenerator` and
  `GeneratorBase`) uses only the object form: the positional signatures of the file and test render methods, the left
  recursion helpers, `getRecognizerFileName()`, `getTargetStringLiteralFromANTLRStringLiteral()`, `renderMap()`,
  `renderTemplatedObjectList()` and `addEscapedChar()` were removed, and the default generators were updated. The
  render methods in `GeneratorBase` and the default generators are regular methods instead of arrow function
  properties now, so subclasses can override them with `override` and call them with `super`. For
  `Tool`, `Grammar`, `Rule`, `Issue`, `CommonTree.replaceChildren()` and the output model classes the object form was
  added as an overload, so the positional forms keep working, but they are deprecated and will be removed in a future
  major version.
- The test suite no longer depends on `@antlr-ng/antlr-ng-default-generators`. Tests which verify the code
  generation pipeline use the local `TestTargetGenerator`, while target-specific output and execution tests moved
  to the default generators package. Tests which only process grammars without generating code no longer configure
  a target generator. This removes the development dependency and the CI coupling between the two packages.

## 2.0.0

- antlr-ng now requires Node.js 22.12 or later.
- Replaced the `memfs` dependency with the built-in `MemoryFileSystem`, a small Map-based implementation of the new
  `IFileSystem` interface. The file system is passed to the `Tool` constructor (`new Tool(fileSystem)`), which
  defaults to a fresh `MemoryFileSystem`. `useFileSystem` is removed. The CLI maps `IFileSystem` directly to
  `node:fs` (`NodeFileSystem`) instead of copying folders into a virtual file system. All paths passed to the tool
  must be absolute. The package entry exports `MemoryFileSystem`, `IFileSystem` and `IFileStats`.
- The tool sources no longer use Node.js APIs, so they can run in a browser. The Commander-based command line parsing
  and the Node.js file system helpers moved into the CLI modules, lib-relative grammar imports are resolved through
  the configured file system instead of `process.cwd()`, and the unused `Tool.exit` method was removed.
- Extracted the default target generators (`TypeScript`, `Java`, `Cpp`, `CSharp`, `Go`, `Python3`, `Dart`, `Swift`
  and `PHP`) into the separate `@antlr-ng/antlr-ng-default-generators` NPM package. `antlr-ng` no longer contains
  target code and can load any package which implements `ITargetGenerator` through the `generators` configuration
  field. The legacy command line (`-Dlanguage=...`) loads `@antlr-ng/antlr-ng-default-generators` dynamically and
  reports an installation
  hint when the package is missing. The generator package exports all generator classes and uses
  `@antlr-ng/antlr-ng` as a peer dependency. Config files instantiate the generators they need. The legacy command
  line selects the class by its static language metadata and creates only the selected generator.
- Grammars can import other grammars by file path: `import '../shared/Unicode.g4';`. The path is relative to the
  importing grammar, so imported grammars no longer have to be in the same folder or the `lib` folder. Name imports
  (`import A;`) are searched for as before. All imported grammars are now cached by file path: a file that is reached
  through several imports, or imported both by name and by path, is loaded only once, and two files that declare the
  same grammar name no longer replace each other. Import cycles are detected by file path (#51).
- Dependency generation (`generateDependencies`) now loads the imported grammars, so they are listed, and lists them
  with the path they were loaded from instead of adding the `lib` folder again. Imported grammars are no longer
  listed as generated files.
- Added the Go target generator (`GoTargetGenerator`), which replaces the StringTemplate based Go target. It
  produces the same code as the ANTLR4 Go target, formatted for `gofmt`, and marks generated files with the
  `// Code generated ... DO NOT EDIT.` line.
- Added the PHP target generator (`PHPTargetGenerator`), which replaces the StringTemplate based PHP target.
- Added the Swift target generator (`SwiftTargetGenerator`), which replaces the StringTemplate based Swift target.
- Added the Python 3 target generator (`Python3TargetGenerator`), which replaces the StringTemplate based Python3 target.
- Added the Java target generator (`JavaTargetGenerator`), which replaces the StringTemplate based Java target.
  Its `renderSerializedATN` converts the serialized ATN to (segmented) string literals, so the Java specific
  `SerializedJavaATN` model and the `forJava` special casing in the code generator were removed.
- Added the Dart target generator (`DartTargetGenerator`), which replaces the StringTemplate based Dart target.
- Removed StringTemplate completely: the `stringtemplate4ts` dependency, the `templates/` folder (it only held the
  unused JavaScript template group) and the `copy-templates` step. The CLIs no longer copy templates. `JavaScript` is
  no longer a target language: JavaScript projects use the TypeScript target and transpile its output.
- `Issue` now exposes where an issue was found: `fileName`, `line`, `column`, and for issues at a token also
  `endLine` and `endColumn` (exclusive; columns count code points). `message` returns the issue text without
  severity, code and location, and `error` returns the causing exception. This lets tools such as language servers
  show an issue at its exact range instead of parsing the rendered string. `ErrorManager.syntaxError` takes the
  offending token as a new optional last parameter.
- The package entry now exports `MemoryFileSystem`, `IFileSystem` and `LexerGrammar`, which the documentation already
  imported from `@antlr-ng/antlr-ng`. It also exports what config files and target generators need: `defineConfig`
  with the configuration types (`IToolConfiguration`, `IGenerationOptions`, `IToolMessageOptions`), the generator
  API (`ITargetGenerator` and its types, `GeneratorBase`, `NamedActions`), the output model as the
  `OutputModelObjects` namespace, and `Rule`, `GrammarASTWithOptions`, `OptionalBlockAST`, `Character` and
  `antlrVersion`. A generator outside this package can now be written against `antlr-ng` alone. The built-in
  generators import only from the package entry.
- Fixed imports that used `src/...` paths instead of relative ones. The build kept them as they were, so
  `GeneratorHelper` could not be loaded from the published package, and the declaration files of the configuration
  and some analysis classes pointed to a missing `src` package. `tsconfig.json` no longer sets `baseUrl`, so the type
  check now rejects such imports.
- Fixed the CLI rejecting a config file given on its own: `antlr-ng -c antlr-ng.config.ts` failed with
  "missing required argument 'grammar'", because the grammar argument was required even though the config file lists
  the grammar files. Grammar files given together with a config file are now rejected like other options, instead of
  being ignored. Without a config file at least one grammar file is still required.
- Fixed the rendering of `$token.channel` references in actions, which was not handled by the generator base class.
- Fixed generation with a target generator that was created in a config file: the tool never called the
  generator's `setUp` method, so code generation failed with an internal error (`Cannot read properties of
  undefined (reading 'get')`). The tool now sets up each generator once before using it.
- Fixed loading a config file with `-c`/`--config` when it is given as a relative or a Windows path, and running the
  CLI with the default `lib` folder (`.`).
- Fixed importing the `antlr-ng` package as a library: interface re-exports failed at runtime (`does not provide an
  export named 'IToolParameters'`). `isolatedModules` is now enabled, so the type check catches this.
- Fixed token and rule property references (`$label.text`, `$label.start`, ...) for labels which are keywords in the
  target language in the TypeScript, C++, C# and Swift generators. The label is declared with its escaped name, but
  the references used the raw name. Also fixed `$label.ctx` in TypeScript (unbalanced parenthesis) and `$label.int`
  in C# (`..Text`).
- Fixed the token set test for sets containing EOF in the TypeScript, Go, C++ and C# generators. The negative bitset
  offset was dropped, so EOF was rejected by the generated parser.
- Errors during code generation are now reported as internal errors instead of making the tool fail without a message,
  and a configuration without target generators is rejected with a clear error. The CLI runner now also writes the
  `--log` file to disk.
- Fixed Bug #100: the tool hung on a rule reference with a bare element option (e.g. `r <true>`), because the tree
  walkers did not skip option nodes of type ID. Such options also made left-recursive rules fail with error 92.
- Fixed Bug #98: a label on the wildcard (`x=.`, `x+=.`) was rejected with error 58, because the label check allowed `*`
  instead of `.`. A list label on the wildcard now also generates an implicit token label, like on a token reference.
- Fixed Bug #121: the TypeScript, C++ and C# generators failed with "Maximum call stack size exceeded" for very large
  parsers (more than about 125k lines), and the ATN optimizer had the same problem for very large ATNs. The Dart, Go,
  PHP, Python 3 and Swift generators had the same problem in the serialized ATN and in the lexer action and predicate
  functions. `GeneratorBase` now has a protected `append()` helper for appending large line lists. A custom generator which declares its own
  private `append` member has to rename or remove it.
- Fixed the `interpreter` CLI, which failed for every grammar with "The ATN must be created before creating a lexer
  interpreter", because it configured no target generator and the tool only builds the ATN per generator. Its
  `--profile` option now takes the name of the CSV file. Before, profiling was always on and wrote `filename.csv`, and
  `--profile x.csv` treated `x.csv` as a grammar file. The profile's time column is now in milliseconds, as labeled.
- Fixed Bug #70: the TestRig (`grun`) could not load the generated lexer and parser on Windows.
- Fixed Bug #131: the `.interp` file of a lexer with custom `channels` had empty lines in its channel names and no
  empty line before the mode names, so `InterpreterDataReader` (antlr4ng and Java) failed with "Unexpected data
  entry". Unused channel values are now written as `null`, as ANTLR4 does.
- Fixed `generateDependencies`, which failed for every grammar with "internal error: Invalid URL": the file names were
  built with `new URL()` from plain paths. The generated file list now names the files the code generation writes:
  base listeners and visitors only with `generateBaseListener`/`generateBaseVisitor` and for targets which have them,
  no listener or visitor for lexer grammars, no lexer for a combined grammar without lexer rules and literals (rules
  overridden by the importing grammar don't count), declaration files only with `generateDeclarationFile`, and
  interpreter data files with `generateInterpreterData`. Imported grammars are only listed as dependencies. The
  `tokenVocab` file is listed in the lib directory if it is there, otherwise in the output directory, where the tool
  reads it. The dependency line has the make format
  `T.g4: A.tokens B.g4` (prerequisites separated by spaces), and spaces in all paths are escaped. The CLI no longer
  fails after listing the dependencies because of the missing output directory.
- When generating code, a `tokenVocab` file which is only in the grammar's folder is copied to the output
  directory (if there is no vocabulary with that name yet), so the tool uses vocabularies from the lib or the output
  directory only. The dependency list has a line for the copy, e.g. `out/L.tokens : src/L.tokens`. In the output
  directory, a path-qualified vocabulary (e.g. `tokenVocab = 'sub/L'`) is used and copied without its folder
  (`out/L.tokens`), like generated vocabularies.
- Grammar names must be unique in a build. A second grammar with the same name (in another folder) is reported as
  an error; before, it was silently ignored. Likewise, a grammar whose folder has a `tokenVocab` file is reported if
  another grammar of the build copied a different vocabulary with the same name to the output directory.
- `generateBaseListener` and `generateBaseVisitor` now only take effect for targets which have base classes
  (`wantsBaseListener`/`wantsBaseVisitor` of the target generator). The TypeScript and Python 3 generators wrote empty
  base listener and visitor files before.
- The `CSharpTargetGenerator` and `CppTargetGenerator` constructors no longer require the `logRendering` argument
  (default: `false`), like the other default generators. `new CSharpTargetGenerator()` in a config file failed to
  type-check before.
- `ITargetGenerator.getRecognizerFileName` takes an optional third parameter, `isLexer`, because the recognizer name of
  a lexer or parser grammar has no `Lexer` or `Parser` suffix. The Go generator uses it to name the files like the
  ANTLR4 Go target. Before, it guessed the kind of a name without suffix from the last rendered file, so
  `generateDependencies` listed `pl_parser.go` for `lexer grammar PL`, and a lexer grammar named `TokensParser` got
  the file name `tokens_parser.go`. Without `isLexer`, a name without suffix is now always taken as a parser.
- Fixed the `antlr-ng` CLI, which failed with "EISDIR: illegal operation on a directory" when the `lib` folder (by
  default the current folder) or the grammar's folder contained a symbolic link to a folder. Links to folders are now
  skipped like folders, links to files are copied as files and dangling links are ignored.
- Fixed #139: the command line without a config file configured no target generator, so it always failed with "no
  target generators configured", and it ignored `-D`. It now uses the default generator selected with `-Dlanguage`
  (TypeScript if not given, none for `None`, and with C++ header files as before), and the `-D` values override the
  grammar options. As before, it generates a listener (unless `-l false`), the base listener and visitor for targets
  which have them, and the `.interp` files. An unknown language and an encoding other than UTF-8 are reported as
  errors, and `--exact-output-dir` is reported as ignored. `-D` now takes one value per option, so
  `-D language=Cpp T.g4` no longer takes `T.g4` as another option.
- New configuration field `grammarOptions`, which overrides grammar options like `-D` on the command line.
- Fixed #140: grammars are processed without a target generator. Without one, the tool still builds the ATN, so
  interpreters work and grammars with the language `None` write their `.interp` and `.tokens` files. Other grammars
  report "no target generators configured". The interpreter CLI no longer configures a generator.
- Fixed processing with several target generators: each grammar was processed once per generator on the same
  grammar object, so even a simple combined grammar failed with errors like "cannot create implicit token for string
  literal in non-combined grammar", and left-recursive rules kept the code of the first generator. Each generator now
  processes its own copy of the grammars.
- Fixed #138: the `language` grammar option selects the configured target generators again. Without the option, all
  configured generators generate the grammar. Otherwise only the generators whose language name or language
  specifiers match the value (without case) generate it, e.g. `language = Cpp` with the TypeScript and C++ generators
  configured generates C++ only. A language that no configured generator supports (e.g. `language = Foo`) is
  reported as error `CannotCreateTargetGenerator` and the grammar is not generated. Before, all configured generators
  ignored the option. `language = None` still writes only the `.interp` and `.tokens` files.

## 1.0.10

- Fixed Bug #63: Newest ANTLRv4*.g4/LexerAdaptor.ts doesn't work for a couple of grammars
- Fixed Bug #61 Visitor file and Listener file generations do not get packageName passed to them
- Set up automatic API documentation (typedoc), which is used on the antlr-ng home page

## 1.0.9

Removed the need for a top-level await, which gets in the way when transpiling the code to CJS (e.g. in VS Code extensions).

## 1.0.8

Now certain error reporting/handling types are exported, to help consumers of the tool class to handle issues reported from the tool.

## 1.0.7

- Fixed a wrong match in NESTED_ACTION in the antlr-ng lexer.

## 1.0.6

- Fixed semantic predicate handling in left recursive rules (which showed a flaw in the antlr-ng lexer).
- Fixed cloning GrammarAST nodes with options.

## 1.0.5

- Upgraded antlr4ng dependency to fix a bug, for which also a test was added.
- Fixed TestRig execution.

## 1.0.4

Fixed some ANTLR grammar errors. The official ANTLRv4 grammar does not fully reflect the grammar used in ANTLRv4 (which is an ANTLRv3 grammar).

## 1.0.2 - 1.0.3

Upgraded dependencies that included the old antlr4ng-cli package.

## 1.0.1

The test rig and the interpreter tools work now after installation of antlr-ng. Additionally the alias `grun` was added for the test rig.

## 1.0.0

This is the first production-ready release of antlr-ng. All reported problems until now have been solved and tool shows a solid preformance, producing result just like the ANTLR4 4.13.2 release, from which it was derived.

- Added more Unicode data files to allow using additional Unicode characters in lexer charsets (EastAsianWidth, GraphemeBreakProperty, SentenceBreakProperty).
- Removed LexBasic.g4 grammar, which was thought as a sharable grammar, but was never used but by ANTLRv4Lexer.g4. This changed certain error messages, which now print the token text instead of a token name (e.g. ';' instead of SEMI).

## 0.7.0

- All remaining ANTLR3 types have been removed or migrated.
- The tool source is now fully cleaned up, including the comments. Removed thousands of lines of code (many from generated tree walkers and others by simplifying the overcomplicated class structure).
- Made TestRig (grun) and Interpreter tools working.
- Changed all embedded target templates: don't use the underscore char in template names.
- Upgraded 3rd party libs, which required to adjust the supported parameter syntax for the tool (only one letter short parameter, so `-lib` became `--lib`)
- Error types (now named issue types, because they include info + warning in addition to errors) converted to a simpler structure. There's now a real enum for each type and a map with the details for them. Renamed the enum/constants to camelCase for better readability. Also moved other related structures (severity) to the new implementation.
- Converted many all-uppercase identifiers and methods to PascalCase/camelCase.
- Fixed all reported bugs.

## 0.6.0

Fixed two problems in the token vocab parser (key/value parsing and import location).

The tool is now bootstrapping itself, that is, the parsers needed for the tool and its tests are now generated by the previous version of itself. No Java needed anymore!

## 0.5.2

Improved action escape handling. A simple search and replace doesn't work well.

## 0.5.1

Token vocab import handling was fixed and the lib dir parameter finally included in the import path search.

## 0.5.0

First public release, for public testing. Still some way to go.

## 0.4.0

The tool went through intensive testing by Ken Domino, who sent it through the entire grammar-v4 repository. Fixed quite a few bugs that came out of that.

## 0.3.0

All tool tests have been ported to TypeScript and are now running fine. The tool is now fully functional and can be used to generate parsers and lexers in TypeScript. However, the tests don't cover all features yet (listeners, visitors etc.), so there might still be some issues.

## 0.2.0

- Big reorganization of the project. Everything of the TS runtime has been moved to an own project.
- The tool files all build fine now.
- Had to add ports for certain ANTLR3 classes for now.
- Tool unit tests are not fixed yet.


## 0.1.0

- Initial commit.
- TypeScript files generated from Java.
- At this point the project contained both, the ANTLR4 tool and the ANTLR4 TS runtime.
