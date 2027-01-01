# Available Generators

The default generators are exported by `@antlr-ng/antlr-ng-default-generators`. Each class provides its language
name and specifiers as static metadata (`language`, `languageSpecifiers`), so a tool can select a generator without
instantiating all classes.

| Generator class | Language | Runtime |
| --- | --- | --- |
| `TypeScriptTargetGenerator` | TypeScript | `antlr4ng` |
| `CppTargetGenerator` | C++ | C++ ANTLR4 runtime |
| `CSharpTargetGenerator` | C# | C# ANTLR4 runtime |
| `GoTargetGenerator` | Go | `github.com/antlr4-go/antlr/v4` |
| `PHPTargetGenerator` | PHP | `antlr/antlr4-php-runtime` |
| `SwiftTargetGenerator` | Swift | `Antlr4` |
| `Python3TargetGenerator` | Python 3 | `antlr4-python3-runtime` |
| `JavaTargetGenerator` | Java | `org.antlr:antlr4-runtime` |
| `DartTargetGenerator` | Dart | `antlr4` on pub.dev |

## Predicate expressions

The default generators render target-independent predicate expressions. When a recognizer contains predicates, the
generator adds a `<RecognizerName>PredicateContext` type with nullable/optional fields for the referenced variables
and functions and a public `predicateContext` property on the recognizer. Fields are unset by default. Reading an
unset value throws a runtime error (a Go `panic`) with `Predicate value "<name>" is not set`, and a missing function
fails with `Predicate function "<name>" is not set`; division by zero is checked explicitly and reported with
`Division by zero in predicate`. The generated runtime helpers build these messages from the overridable helpers in
`GeneratorBase`.

At the start of each predicate evaluation, the referenced context values and functions are read and validated once
into local variables; the expression itself only uses those locals. Context values can therefore change between
predicate evaluations, but a single evaluation uses a consistent snapshot. Dynamically typed targets additionally
validate the runtime type of context values. The runtime helpers receive the context value directly along with the
variable name (and expected type for dynamically typed targets) to avoid reflection overhead.

Predicate expressions may contain text literals, text equality and function calls. Text values use the target
string type (`string` in TypeScript, Java, C#, Dart, Swift and Go, `std::string` in C++, untyped in Python 3 and
PHP); text literals are rendered with the target string escaping. Text equality uses `===`/`!==` in TypeScript
(also for number comparisons) and PHP, `String.equals` in Java and `==`/`!=` in the other targets.

Function members are optional/nullable public fields of the predicate context type, typed with the inferred
parameter and return types (`(arg0: T, ...) => R` in TypeScript, generated `@FunctionalInterface` types in Java,
`std::function` in C++, `Func<...>` in C#, function types in Dart and Swift, `func` in Go, `\Closure` in PHP,
untyped in Python 3). At the start of a predicate evaluation all referenced functions are read and validated once
into local variables together with the variables, so a missing function fails even when short-circuit evaluation
would skip the call. Each call site invokes the host function with the rendered arguments; results are not cached
and exceptions (in Go: panics) raised by the host function propagate unchanged. Dynamically typed targets (PHP,
Python 3) validate the runtime type of function return values with `Predicate function "<name>" must return
<type>`.

The predicate contract requires generator version 3; antlr-ng checks the generator major version at first use.

The legacy target-code predicate path remains available with `predicateSyntax: "legacy"` during the migration.

Number mappings and semantics:

| Generator | Number type | Division, overflow and precision |
| --- | --- | --- |
| TypeScript | `number` | IEEE 754 double precision; `/` follows JavaScript semantics; overflow yields `Infinity` |
| C++ | `int64_t` | `/` truncates toward zero; signed overflow is undefined behavior; 64-bit |
| C# | `long` | `/` truncates toward zero; overflow wraps in an unchecked context; 64-bit |
| Dart | `num` | `/` yields a `double` for `int` operands; overflow and precision follow Dart `num` |
| Go | `int64` | `/` truncates toward zero; overflow wraps two's complement; 64-bit |
| Java | `long` | `/` truncates toward zero; overflow wraps two's complement; 64-bit |
| PHP | `int` | `/` follows PHP semantics and can yield a float; overflow converts to float; platform int size |
| Python 3 | `int` / `float` | arbitrary precision integers; `/` performs true division and yields a float |
| Swift | `Int` | `/` truncates toward zero; arithmetic overflow traps; platform word size (64-bit on 64-bit platforms) |

## TypeScriptTargetGenerator

The TypeScript target generator produces TypeScript code from ANTLR4 grammars. It generates:

- Parser files (.ts)
- Lexer files (.ts)
- Listener interfaces (.ts)
- Visitor interfaces (.ts)

TypeScript features:

- Uses ES6+ syntax
- Supports optional methods in interfaces (no base listener/visitor needed)
- Generates type-safe code with proper TypeScript types

> Note: The TypeScript target generator has already been optimized for TypeScript best practices and does not strictly follow the old ANTLR4 ST4 templates.

The generated code is compatible with the current antlr4ng TypeScript runtime.

## CppTargetGenerator

The C++ target generator produces C++ code from ANTLR4 grammars. It generates:

- Parser header and implementation files (.h, .cpp)
- Lexer header and implementation files (.h, .cpp)
- (Base)Listener interface and base class (.h)
- (Base)Visitor interface and base class (.h)

The generated code is compatible with the current C++ ANTLR4 runtime.

## CSharpTargetGenerator

The C# target generator produces C# code from ANTLR4 grammars. It generates:

- Parser files (.cs)
- Lexer files (.cs)
- (Base)Listener interface and base class (.cs)
- (Base)Visitor interface and base class (.cs)

The generated code is compatible with the current C# ANTLR4 runtime.

## GoTargetGenerator

The Go target generator produces Go code from ANTLR4 grammars. It generates:

- Parser files (`<name>_parser.go`)
- Lexer files (`<name>_lexer.go`)
- (Base)Listener interface and base struct (`<name>_listener.go`, `<name>_base_listener.go`)
- (Base)Visitor interface and base struct (`<name>_visitor.go`, `<name>_base_visitor.go`)

Go specifics:

- File names are derived from the grammar name in lower case, like the ANTLR4 Go target did (e.g. `MySQLParser`
  becomes `mysql_parser.go`).
- The package name comes from the `package` generation option and defaults to `parser`.
- Rule and label names which are Go keywords or clash with methods of the runtime (e.g. `start`, `stop`) get an
  underscore suffix (`type` becomes `Type_()`).
- Exception clauses (`catch`) in a grammar are ignored, because Go has no exceptions. Error handling is done
  via the `errorExit` label in each rule function, as in the ANTLR4 Go target.
- Generated files start with a `// Code generated ... DO NOT EDIT.` line, which Go tools recognize.
- Statements in grammar actions must be separated by line breaks, not by semicolons (Go syntax).

The generated code is compatible with the current Go ANTLR4 runtime (`github.com/antlr4-go/antlr/v4`).

## PHPTargetGenerator

The PHP target generator produces PHP code from ANTLR4 grammars. It generates:

- Parser files (.php), with the rule contexts in a `Context` sub namespace of the same file
- Lexer files (.php)
- (Base)Listener interface and base class (.php)
- (Base)Visitor interface and base class (.php)

PHP specifics:

- The `package` generation option becomes the PHP namespace. Without it the global namespace is used.
- PHP variables in grammar actions must be written with an escaped dollar sign (`\$this->foo`), because `$name`
  is an attribute reference in ANTLR actions. Rule attributes are declared without the dollar
  (`r[int depth] returns [int value]`) and referenced as `$depth` in actions.
- Rule and token names are used as they are (PHP allows keywords as method and constant names).
- Dollar signs in predicate messages and literal names are escaped, so PHP doesn't interpolate them.
- `RuntimeMetaData::checkVersion()` is called with the ANTLR version the PHP runtime expects (4.13.2), not with
  the antlr-ng version, to avoid a version mismatch warning at runtime.

The generated code is compatible with the current PHP ANTLR4 runtime (`antlr/antlr4-php-runtime`).

## SwiftTargetGenerator

The Swift target generator produces Swift code from ANTLR4 grammars. It generates:

- Parser files (.swift), with the rule contexts as nested classes of the parser
- Lexer files (.swift)
- Listener protocol and base class (.swift)
- Visitor class and base class (.swift)

Swift specifics:

- Swift has no packages in the Java sense, so the `package` generation option is ignored. All generated files
  `import Antlr4` and are meant to be compiled together.
- Rule, token and label names which are Swift keywords (including `Type`, `Protocol` and `Self`) are escaped with
  backticks (`` `class` ``).
- Grammar actions must be valid Swift. Attribute references like `$depth` and `$t.text` are translated to nil-safe
  Swift expressions. Rule attribute types `int`, `long`, `float`, `double`, `bool` and `boolean` are mapped to
  `Int`, `Int64`, `Float`, `Double` and `Bool`.
- The `accessLevel` grammar option replaces the default `open`/`public` access levels of the generated declarations.
- `RuntimeMetaData.checkVersion()` is called with the ANTLR version the Swift runtime expects (4.13.2), not with
  the antlr-ng version, to avoid a version mismatch warning at runtime.

The generated code is compatible with the current Swift ANTLR4 runtime (`Antlr4`).

## Python3TargetGenerator

The Python 3 target generator produces Python code from ANTLR4 grammars. It generates:

- Parser files (.py), with the rule contexts as nested classes of the parser class
- Lexer files (.py)
- Listener classes (.py)
- Visitor classes (.py)

Python specifics:

- There are no base listener/visitor classes. The generated listener and visitor classes are complete
  implementations (the context dispatch methods check with `hasattr` whether a listener/visitor implements a method).
- The `package` generation option is not used. The generated listener and visitor import the parser relative to
  their own package when they are part of one (`if "." in __name__`).
- Rule, token and label names which are Python keywords or builtins (e.g. `list`, `type`, `None`) get an
  underscore appended (`list_`, `None_`) in method and attribute names. Rule and token names in the name lists and
  the `RULE_*` constants are not changed.
- The text of grammar actions is re-indented: leading and trailing blank lines are removed, tabs in the leading
  whitespace are expanded (tab stops of 8 columns) and the common indentation of all lines is stripped, so an
  action can be written in any indentation in the grammar. Multiple statements in an action must be placed on
  separate lines (a trailing semicolon after an attribute assignment like `$value = 1;` is consumed by the action
  translator). Because whole lines are re-indented, the content of a multi-line (triple-quoted) string in an action
  changes too; use `\n` escapes or `textwrap.dedent` if the exact whitespace in such a string matters.
- Empty or comment-only blocks (`catch` blocks, lexer actions, empty alternatives, empty predicates) get a `pass`
  statement.
  Multi-line predicates are wrapped in parentheses.
- `checkVersion()` is called with the ANTLR version the Python runtime expects (4.13.2), not with the antlr-ng
  version, to avoid a version mismatch warning at runtime.

The generated code is compatible with the current Python 3 ANTLR4 runtime (`antlr4-python3-runtime`).

## JavaTargetGenerator

The Java target generator produces Java code from ANTLR4 grammars. It generates:

- Parser files (.java), with the rule contexts as nested static classes
- Lexer files (.java)
- (Base)Listener interface and base class (.java)
- (Base)Visitor interface and base class (.java)

Java specifics:

- The `package` generation option becomes the Java package.
- The serialized ATN is emitted as a string literal of 16-bit char escapes, because Java limits the size of int
  array initializers. The generator's `renderSerializedATN` does this conversion itself (the informational
  `isATNSerializedAsInts` property is set to false, but it is not what triggers the string form). Values which
  don't fit in 15 bits are encoded in two chars. The string is split into segments of 21845 chars (the class
  file limit for a UTF-8 encoded string constant), which are joined at runtime.
- The old template rendered a blank line for an empty action (e.g. the `{}` the tool inserts into left-recursive
  rules); the generator leaves such actions out.
- Rule and token names which are Java keywords (plus `rule` and `parserRule`) get an underscore appended
  (`class` becomes `class_()`).
- `RuntimeMetaData.checkVersion()` is called with the ANTLR version the Java runtime expects (4.13.2), not with
  the antlr-ng version, to avoid a version mismatch warning at runtime.

The generated code is compatible with the current Java ANTLR4 runtime (`org.antlr:antlr4-runtime`).

## DartTargetGenerator

The Dart target generator produces Dart code from ANTLR4 grammars. It generates:

- Parser files (.dart), with the rule context classes in the same file
- Lexer files (.dart)
- (Base)Listener abstract class and base class (.dart)
- (Base)Visitor abstract class and base class (.dart)

Dart specifics:

- Dart has no packages in the Java sense, so the `package` generation option is ignored. Generated files import
  each other by relative file name.
- Token type constants are prefixed with `TOKEN_` (e.g. `TParser.TOKEN_ID`), rule indexes are top-level
  `RULE_<name>` constants.
- Dollar signs start an interpolation in Dart strings, so they are escaped (`\$`) in predicate messages and
  literal names. A literal dollar in a grammar action must be written as `\$`, because `$name` is an attribute
  reference in ANTLR actions.
- Rule and label names which are Dart keywords get an underscore appended (`class` becomes `class_()`).
- The base listener and visitor files are only imported by the parser when they are generated.
- `RuntimeMetaData.checkVersion()` is called with the ANTLR version the Dart runtime expects (4.13.2), not with
  the antlr-ng version, to avoid a version mismatch warning at runtime.

The generated code is compatible with the current Dart ANTLR4 runtime (`antlr4` on pub.dev).
