<div id="logoBox">
    <img src="/images/antlr-ng-logo2.svg" class="logo"></img>
    <h1>Introducing <span class="antlrng">antlr-ng</span>:<br />
    the Next Generation Parser Generator of ANTLR</h1>
</div>


<span class="antlrng">antlr-ng</span> is the modern TypeScript evolution of the ANTLR4 Java tool for language recognition. Based on ANTLR 4.13.2, it turns grammars into parsers and lexers and can be used as a command line tool or embedded as a library in Node.js applications and web browsers.

## Key Features and Improvements

<span class="antlrng">antlr-ng</span> builds upon the foundation of ANTLR4 while introducing several improvements:

1. **TypeScript Implementation**: The tool is implemented in TypeScript and published as an npm package, with no Java runtime or ANTLR jar required. It provides a typed API for programmatic use and integrates with modern Node.js and ESM projects.
2. **Multi-language Support**: <span class="antlrng">antlr-ng</span> generates parser and lexer classes for TypeScript (used for JavaScript projects too), Java, C++, C#, Go, Python3, Dart, Swift, and PHP.
3. **Pluggable Target Generators**: Since version 2.0, code generation is performed by target generators provided by separate packages and configured in an `antlr-ng` configuration file. This allows adjusting the generation process, using private target generators, and adding support for new target languages without changing the tool itself.
4. **Node.js and Browser Support**: The core tool does not depend on Node.js APIs and works on a lightweight in-memory file system (`MemoryFileSystem`), so grammars can be processed without touching the disk and directly in the browser. Try it in the [Playground](/playground).

> [!NOTE]
> This documentation describes <span class="antlrng">antlr-ng</span> 2.x. The documentation for 1.x is available through the version switcher at the top of the site.

## Usage and Integration

For a detailed description of how to use <span class="antlrng">antlr-ng</span> see the [Getting Started Page](/getting-started). You can also try grammars directly in the browser with the [Playground](/playground).

## Compatibility and Migration

ANTLR4 grammars remain compatible with <span class="antlrng">antlr-ng</span>, which uses the ANTLR4 4.13.2 grammar syntax and parsing behavior. Version 1.x was a drop-in replacement for the ANTLR4 Java tool and could be used with the familiar ANTLR4 command line. Version 2.0 is configured with an `antlr-ng` configuration file and generates code through separate target generator packages, so build scripts and integrations need to be adapted. The legacy command line options from 1.x are still accepted, but deprecated and will be removed in antlr-ng 3.0. See [Getting Started](/getting-started), [Tool Configuration](/tool-options), and [Writing a Target Generator](/customizing-code-generation) for the new setup.

The 1.x documentation is preserved in the version switcher of this site, so existing projects can continue to use the version 1.x documentation.

## Future Developments

The <span class="antlrng">antlr-ng</span> project is actively maintained, with ongoing work on:

1. **Grammar Structure and Composition**: A redesign of grammar structure and composition to make large grammar sets easier to organize and reuse.
2. **Better Import Handling**: Support for controlling grammar imports at the rule level.
3. **Independent Target Generators**: Because target generators are separate packages, additional target languages and specialized generators can be developed and released independently of the tool.

## Advantages of Using <span class="antlrng">antlr-ng</span>

1. **No Java Runtime Required**: The tool is implemented in TypeScript and distributed as an npm package. It runs on Node.js without a JVM or the ANTLR4 jar and fits directly into TypeScript and ESM projects.
2. **Browser and In-Memory Operation**: The core has no dependency on Node.js APIs and uses an in-memory file system (`MemoryFileSystem`) by default. Grammars can be processed programmatically without disk access, and the tool runs in the browser in the [Playground](/playground).
3. **Pluggable Target Generators**: Code generation is implemented by TypeScript classes in separate generator packages. Multiple generators can be configured for one build, and existing generators can be customized or new target languages added without modifying the tool.
4. **Typed Configuration and Tooling API**: A configuration file with `defineConfig` and TypeScript types replaces the legacy command line options and StringTemplate templates as the primary configuration. The package exports the configuration types, the generator API, the output model, and detailed issue locations for language servers and other tools.
5. **Modern Grammar Processing**: Includes Unicode 16 support (ANTLR4 uses Unicode 11), grammar imports by file path with caching and cycle detection, dependency generation, and a modernized code base with fixes for long-standing issues.
6. **Actively Maintained**: <span class="antlrng">antlr-ng</span> is actively developed, while development of the ANTLR4 tool itself has largely stopped.

## Considerations and Limitations

<span class="antlrng">antlr-ng</span> 2.0 is production ready. It is a complete port of ANTLR4 4.13.2, implements the same parsing behavior, and is covered by an extensive unit test suite. It is actively maintained, while the 1.x line is deprecated.

Before using <span class="antlrng">antlr-ng</span>, consider the following:

1. **Learning Curve**: As with ANTLR4, writing grammars and understanding parser generation concepts requires some initial learning.
2. **Migration from ANTLR4 or 1.x**: Version 2.0 uses a configuration file and separate target generator packages instead of ANTLR4's StringTemplate templates. Grammars remain compatible, but build scripts and integrations need to be updated. The legacy command line is still accepted but deprecated and will be removed in antlr-ng 3.0.
3. **Target Generator Installation**: The tool itself contains no target code. A target generator package, such as `@antlr-ng/antlr-ng-default-generators`, must be installed in the same scope as the tool.
4. **Runtime Requirements**: The command line tool and library require Node.js 22.12 or later. For browser use, grammars can be processed with the in-memory file system through the [Playground](/playground) or by embedding the library.
5. **Specific Use Cases**: A full parser generator may be more than needed for very simple parsing tasks. Evaluate whether it is the right fit for the language or format being parsed.

In conclusion, <span class="antlrng">antlr-ng</span> combines the grammar language and parsing behavior of ANTLR4 with a modern TypeScript implementation, configurable target generators, and browser support. It is a production-ready tool for projects that need to parse complex languages and formats.

## License

Like its predecessor, <span class="antlrng">antlr-ng</span> is licensed under the BSD 3-Clause License. For more information see the [BSD 3-Clause License](https://opensource.org/licenses/BSD-3-Clause).
