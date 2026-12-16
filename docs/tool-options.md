# Tool Configuration

Starting with version 2.0, <span className="antlrng">antlr-ng</span> is configured with a configuration file. The file lists the grammars to process, the target generators that produce the code and the options for both.

> [!IMPORTANT]
> The command line options from version 1 are deprecated. They still work when no configuration file is given, but
> they will be removed in antlr-ng 3.0. Use a configuration file for new projects and migrate existing projects as
> soon as possible. The [Legacy Command Line Options](#legacy-command-line-options) section shows how the old options
> map to the configuration.

## The Configuration File

A configuration file is a JavaScript or TypeScript module whose default export is the configuration. The `defineConfig` function fills in default values for everything you don't specify:

```typescript
// antlr-ng.config.mts
import { defineConfig } from "@antlr-ng/antlr-ng";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

export default defineConfig({
    grammarFiles: ["src/grammars/ExprLexer.g4", "src/grammars/ExprParser.g4"],
    generationOptions: {
        outputDirectory: "src/generated",
        generateVisitor: true,
    },
    generators: [new TypeScriptTargetGenerator()],
});
```

> [!NOTE]
> The default target generators are in the separate package `@antlr-ng/antlr-ng-default-generators` (TypeScript, Java, C++, C#, Go, Python3, Dart, Swift and PHP). You can also use other generator packages. The tool and its generators must be installed in the same scope, because a generator has to use the same copy of `@antlr-ng/antlr-ng` as the tool.

Pass the file with `-c` (or `--config`):

```bash
npx antlr-ng -c antlr-ng.config.mts
```

The configuration file is loaded with `import()`, so it must be an ES module:

- Use `.mjs` or `.mts` as the file extension, or put `"type": "module"` in the `package.json` next to it. Otherwise a `.js` or `.ts` file is loaded as CommonJS. A TypeScript config loaded as CommonJS gets its own copy of the <span className="antlrng">antlr-ng</span> classes, and code generation fails with an error like `internal error: Unhandled source op type: CodeBlockForOuterMostAlt`.
- A TypeScript configuration file needs a Node.js version that can load TypeScript, or a loader like [tsx](https://tsx.is) (`node --import tsx node_modules/@antlr-ng/antlr-ng/dist/cli/runner.js -c antlr-ng.config.mts`). Otherwise use a JavaScript file.

A configuration file cannot be combined with other command line options or with grammar files on the command line. Everything goes into the file.

Relative paths in the configuration are resolved against the current working directory, not against the location of the configuration file.

## Configuration Reference

The configuration has this structure. All fields are optional for `defineConfig`. The defaults are given in parentheses.

```typescript
interface IToolConfiguration {
    grammarFiles: string[];
    generators: ITargetGenerator[];
    generationOptions: IGenerationOptions;
    messageFormatOptions: IToolMessageOptions;
    forceAtn: boolean;
    log: boolean;
    lib: string;
    grammarOptions: Record<string, string>;
}
```

### `grammarFiles` (`[]`)

The grammar files to process. Only list files that belong together, e.g. a lexer and a parser grammar. <span className="antlrng">antlr-ng</span> sorts them so that a grammar is processed after the grammar whose tokens it imports with the `tokenVocab` option. The tool reports an error if the list is empty.

Grammar names must be unique in a build, since grammars with the same name would write the same files. A second grammar with the same name (in another folder) is reported as an error. A file listed twice, also with a different path, is processed once. Vocabularies that are copied to the output directory (see [`tokenVocab`](/options#tokenvocab)) must have different names for the same reason.

### `generators` (`[]`)

The target generators that produce the code. Each grammar is processed once for each generator, so a single run can produce, for example, a TypeScript and a Java parser. All generators write to the same output directory. Files which are the same for all targets (`.tokens`, `.interp`) are written once per generator, with the same content.

The grammar option `language` selects which of the configured generators generate a grammar. Without it, all of them do. With it, only the generators whose language matches the value generate the grammar (case is ignored, and a generator can accept other names too, like `C++` for `Cpp`). For example, `options { language = Cpp; }` with a TypeScript and a C++ generator configured generates only C++ code. A language that no configured generator supports is reported as an error, and the grammar is not generated:

```
error(111): grammars/E.g4:2:21: no configured target generator supports the language Foo (configured: TypeScript, Cpp)
```

A grammar with `language = None` needs no generator (see [below](#generating-no-code)). For all other grammars the tool reports an error if no generator is configured. `generateDependencies` also needs a generator, since only the generator knows the names of the files it writes.

See [Writing a Target Generator](/customizing-code-generation) for how to adjust a generator or write your own.

### `generationOptions`

| Option | Default | Description |
| --- | --- | --- |
| `outputDirectory` | `"."` | The folder for all generated files. Generated files go directly into this folder, regardless of the folder of the grammar or the `package` option. Without it, they go into the current working directory, not next to the grammar. |
| `generateListener` | `false` | Generate a parse tree listener. Note the different default: ANTLR4 generated a listener by default. |
| `generateVisitor` | `false` | Generate a parse tree visitor. |
| `generateBaseListener` | `false` | Also generate a base listener class with empty methods (e.g. `TBaseListener.java`). Only used together with `generateListener`. Targets whose listeners have optional methods, like TypeScript, don't need it. |
| `generateBaseVisitor` | `false` | Also generate a base visitor class. Only used together with `generateVisitor`. |
| `generateDeclarationFile` | `false` | Generate declaration files for targets which use them, e.g. C++ header files. |
| `generateInterpreterData` | `false` | Generate interpreter data files (`.interp`). See [Interpreters](/interpreters). |
| `package` | `""` | A package or namespace for the generated code. How it is used depends on the target. For example, the Java generator writes a `package` statement, the C# generator a namespace. Some targets ignore it. |
| `atn` | `false` | Write a DOT graph file for the ATN of each rule (`<grammar>.<rule>.dot`). |
| `generateDependencies` | `false` | Instead of generating code, print the files each grammar reads and writes, in the format of make rules (see [below](#dependencies)). Build tools can use this to find out when to regenerate. |

#### Dependencies

With `generateDependencies`, the tool prints one line per generated file, with the grammar it is generated from, e.g. for a lexer grammar `L` and a parser grammar `P` that uses its tokens:

```
out/L.ts : src/L.g4
out/L.tokens : src/L.g4
out/L.interp : src/L.g4
src/P.g4: out/L.tokens
out/P.ts : src/P.g4
...
```

A grammar which reads other files (imported grammars and the `tokenVocab` file) gets a line like `src/P.g4: out/L.tokens src/Base.g4`. If the `tokenVocab` file is only in the grammar's folder, the tool copies it to the output directory when it generates code (see [`tokenVocab`](/options#tokenvocab)), and the list has a line for the copy, e.g. `out/L.tokens : src/L.tokens`. Spaces in paths are escaped with a backslash.

### `messageFormatOptions`

These options control how errors and warnings are printed.

| Option | Default | Description |
| --- | --- | --- |
| `warningsAreErrors` | `false` | Treat warnings as errors, so that the tool fails when a grammar has warnings. |
| `messageFormat` | `"<severity>(<issueCode>): <location> <message>"` | The format of a message. The placeholders in angle brackets are replaced with the values of the issue. |
| `locationFormat` | `"<file>:<line>:<column>:"` | The format of the `<location>` placeholder. |
| `singleLine` | `true` | Print each message on a single line. |
| `longMessages` | `false` | Currently not used. |

For example, to get messages in the format many editors understand:

```typescript
messageFormatOptions: {
    messageFormat: "<location> <severity>: <message> [<issueCode>]",
    locationFormat: "<file>(<line>,<column>):",
},
```

### `forceAtn` (`false`)

<span className="antlrng">antlr-ng</span> normally generates simple `switch` statements for decisions where one token of lookahead is enough. With this option all decisions use the adaptive LL(*) prediction instead. This is mostly useful for testing the prediction.

### `log` (`false`)

Write a log file with internal processing details to the current working directory (`antlr-ng-<timestamp>.log`). For example, it shows how left-recursive rules are rewritten.

### `lib` (`"."`, deprecated)

A folder to search for grammars imported by name (`import B;`) and for `.tokens` files. An import can also name the grammar file by its path, as a string literal: `import '../shared/B.g4';`. The path is relative to the importing grammar (or absolute), so no search is done and this folder is not used. A file that is imported more than once, also through other imported grammars, is loaded only once.

### `grammarOptions` (`undefined`)

Grammar options which override the options in all grammars, e.g. `{ superClass: "MyBaseParser" }`. This is what `-D` did on the command line.

## Generating No Code

With `options { language = None; }` in a grammar, <span className="antlrng">antlr-ng</span> processes it and writes the interpreter data and token files, but no code. No generator is needed for such a grammar.

## Legacy Command Line Options

> [!WARNING]
> The command line options from version 1 are deprecated. They are still accepted when no configuration file is given,
> so existing build scripts keep working for now, but they will be removed in antlr-ng 3.0. Migrate existing projects
> to a configuration file as soon as possible, and do not start new projects with the legacy command line.

For backward compatibility, the version 1 options are still accepted when no configuration file is given. The
generator is chosen with `-Dlanguage`, from the default generators: TypeScript if it is not given, and none for
`None`. An unknown language is reported as an error. Like in version 1, a run generates a listener (unless `-l false`),
the base listener and visitor for targets which have them, the interpreter data files, and for C++ the header files.

```bash
npx antlr-ng -Dlanguage=Cpp -o generated grammars/MyGrammar.g4
```

Here is how the old options map to the configuration:

| Command line option | Configuration |
| --- | --- |
| `<grammar...>` | `grammarFiles` |
| `-o`, `--output-directory` | `generationOptions.outputDirectory` |
| `-l`, `--generate-listener` | `generationOptions.generateListener` |
| `-v`, `--generate-visitor` | `generationOptions.generateVisitor` |
| `-p`, `--package` | `generationOptions.package` |
| `--atn` | `generationOptions.atn` |
| `-d`, `--generate-dependencies` | `generationOptions.generateDependencies` |
| `-w`, `--warnings-are-errors` | `messageFormatOptions.warningsAreErrors` |
| `--long-messages` | `messageFormatOptions.longMessages` |
| `-f`, `--force-atn` | `forceAtn` |
| `--log` | `log` |
| `--lib` | `lib` |
| `-Dlanguage=<target>` | `generators` (and the `language` grammar option, see `generators` above) |
| `-D<option>=<value>` | `grammarOptions` |
| `-e`, `--encoding` | No replacement. Grammar files are read as UTF-8; other encodings are reported as an error. |
| `--exact-output-dir` | No replacement. Output always goes directly into the output directory; the option is ignored with a warning. |
