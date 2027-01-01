# ADR 0001: Target-Independent Predicate Expressions

- **Status:** Accepted
- **Date:** 2027-01-01
- **Issues:** #66, #129, #167, #169, #170, #171, #177, #178, #179, #180, #181

## Context

Semantic predicates (`{...}?`) currently require code written in the target language. The content of a predicate
is opaque to the tool: it is neither parsed nor type-checked, it binds grammars strongly to one application and
language, and it prevents grammars from being shared across targets. Issue #66 ("Remove target-specific code from
grammars") collects the tasks that replace target code with target-independent constructs; predicates are one of
them, collected in #167.

Most real-world predicates fall into one of a few categories: version checks such as
`{this.serverVersion >= 80024}?`, flag/state checks such as `{supportMle}?`, helper function calls that inspect
recognizer state, partly with arguments, such as `{this.notLineTerminator()}?` (JavaScript),
`{noTerminatorAfterParams(2)}?` (V) or `{this.isOperator(_input, "&&")}?` (Swift 5), and left-edge predicate
overrides for parsing decisions. Several other use cases are better served by other parts of the grammar redesign
(#129): keyword vs. identifier conflicts by the `keywords` field (#181), Unicode character classes by Unicode
property sets, and length/count limits by repetition quantifiers (#179). What remains is a small expression language
over simple values.

This ADR records the decisions for the expression language as a whole, covering the first implementation in #169
(numbers, booleans, context variables) and the extension in #170 (text values, function calls).

## Decision

### A predicate is an expression

A semantic predicate is a target-independent boolean expression over the abstract types `number`, `boolean` and
`text`. If the expression evaluates to true the predicate is true; otherwise it is false. A predicate is not
necessarily a top-level comparison.

The accepted syntax is defined and documented by a small grammar (`src/grammars/PredicateExpression.g4`). It is a
unified precedence grammar, parsed as an island by a generated parser, with syntax errors mapped back to the
original grammar position.

- Precedence, strongest to weakest: parentheses and primary values, function calls, unary minus, `* /`, `+ -`,
  comparisons, `not`, `and`, `or`.
- Boolean operators: `and`, `or`, `not` (lowercase, case-sensitive); Unicode alternatives `∧`, `∨`, `¬`.
- Comparison operators: `=`, `<>`, `<`, `>`, `<=`, `>=`; Unicode alternatives `≠`, `≤`, `≥`.
  Comparisons are non-associative (`a < b < c` is an error).
- Arithmetic operators: `+`, `-`, `*`, `/`; unary minus only, no unary plus.
- ASCII and Unicode operator sets must not be mixed within one predicate expression.
- Literals:
  - `true`, `false` — lowercase, case-sensitive.
  - Decimal integers only; negative values via unary minus; no decimal literals.
  - Text literals are double-quoted (`"text"`). Escapes: `\\`, `\"`, `\n`, `\r`, `\t`, `\b`, `\f`. Raw line
    breaks are not allowed inside a text literal; other Unicode characters may be written directly. Other escapes
    accepted by the grammar lexer inside actions (for example `\'` or `\u0041`) are syntax errors of the predicate
    expression.
- Identifiers are Unicode identifiers (`[\p{ID_Start}_][\p{ID_Continue}]*`), case-sensitive. `and`, `or`, `not`,
  `true` and `false` are reserved. Whitespace and line breaks are allowed; comments are not.
- Function calls have the form `name(argument1, argument2, ...)`; arguments are full expressions, may be nested
  calls, and the argument list may be empty. A function call is a primary expression.

Data types are generic at the grammar level. How `number`, `text` and `boolean` are represented, and which
operator semantics apply, is the responsibility of the target generator. Custom generators can adapt these details.

### Text values

Text values are compared for equality and inequality only (`=`, `<>`, `≠`). Ordering comparisons (`<`, `<=`, `>`,
`>=`) and arithmetic are defined for numbers only, because string ordering differs between target languages
(UTF-16 code unit order, UTF-8 byte order, Unicode code point order, locale/canonical equivalence). Text has no
truthiness and no implicit conversion: a comparison of a text operand with a number operand is a type error.
Text concatenation is not part of the language.

### Function calls

- Functions are named values in the recognizer's predicate context, provided by the host application. There are no
  built-ins and no external symbol declarations in the grammar.
- Function parameters and return values have the types `number`, `boolean` or `text`.
- There are no overloads: each function name has exactly one signature (arity, parameter types, return type) per
  recognizer scope. Different arities, parameter types or return types for the same name are tool errors.
- Variables and functions share one namespace in a recognizer scope. Using the same name as a variable and as a
  function is a tool error.
- Calls are synchronous. The host function is evaluated once per evaluation of the call site; results are not
  cached or deduplicated. Exceptions (or panics) raised by the host function propagate unchanged as runtime
  errors of the recognizer.
- Missing functions are detected at the start of the predicate evaluation together with missing variable values
  (also when short-circuit evaluation would skip the call), using the default message
  `Predicate function "<name>" is not set`.

### Type inference

Types are inferred from usage; there are no declarations.

- Every predicate is parsed first, then all predicates of a recognizer scope are typed together. Lexer and parser
  have separate scopes.
- Types are propagated as constraints over predicate variables, function parameters and function return types:
  literals are fixed; boolean positions require `boolean`; arithmetic and ordering comparisons require `number`;
  equality comparisons require both operands to have the same type from `{number, text}`; function arguments unify
  with the corresponding parameters and the call result with the return type.
- Constraints are resolved to a fixpoint (for example with union-find over type classes, each carrying its allowed
  type set), so evidence appearing later in the grammar still contributes. If an equality comparison class has no
  text evidence, its operands default to `number`.
- The resolved operand type of each equality comparison is recorded on the analysis node, so the model builder can
  emit `textEqual`/`textNotEqual`.
- A final validation walk in source order reports all diagnostics at the position of the first conflicting use.
  Existing diagnostics and positions of #169 stay unchanged, except for `boolean` operands of an equality
  comparison: they are reported as `PredicateTypeMismatch` with `number or text` as the expected type (for example
  `true = false`, or `f() = g()` when `g()` is also used as a predicate).
- Conflicts and mismatches are tool errors with grammar positions; new issue codes are appended to `IssueCode`
  after `IncompatibleGeneratorVersion` (all messages use at most `<arg>`..`<arg3>`, which is what
  `ErrorManager`/`Issue` support):
  - `PredicateFunctionArityMismatch`: `predicate function <arg> is called with <arg2> arguments, but previously
    with <arg3>`
  - `PredicateFunctionReturnTypeConflict`: `predicate function <arg> is used as both <arg2> and <arg3>`
  - `PredicateFunctionParameterTypeConflict`: `predicate function <arg> is used as both <arg2> and <arg3>`, where
    `<arg>` combines function name and 1-based parameter index (for example `isMode parameter 2`)
  - `PredicateNameConflict`: `predicate name <arg> is used as both a variable and a function`
  - `PredicateVariableTypeUnresolved`: `cannot infer the type of predicate variable <arg>`
  - `PredicateFunctionReturnTypeUnresolved`: `cannot infer the return type of predicate function <arg>`
- A type that cannot be inferred is a tool error, not a default: a variable used only as a function argument, or
  the return type of a nested function call without further evidence, is rejected. `text` is not used as an
  implicit fallback. An unresolved parameter type always implies an unresolved variable or function return in the
  same type class; it is reported through these, so no separate issue code is needed.
- Predicates are decoupled from the action processing pipeline; expression predicates are not processed by
  action splitting, attribute checks, use-def analysis or action translation.

### Output model and generator contract

- The island parser produces an analysis AST. The semantic pass attaches the resolved expression and symbol
  information to the predicate AST node; the output model contains target-independent expression nodes and the
  recognizer's predicate context. Target generators render from the output model, never from the parser AST or
  from target code embedded in the grammar.
- Model types exported through `OutputModelObjects` from `@antlr-ng/antlr-ng`:
  - `PredicateType` (`"number" | "boolean" | "text"`)
  - `PredicateNumberLiteral`, `PredicateBooleanLiteral`, `PredicateTextLiteral`
  - `PredicateVariableRef`, `PredicateFunctionCall` (with the return type)
  - `PredicateUnaryExpression`, `PredicateBinaryExpression` (`textEqual`/`textNotEqual` for text equality)
  - `PrecedencePredicate` (internal left-recursion predicate)
  - `PredicateContext`, `PredicateVariable`, `PredicateFunction`
  - `SemPred` and `RuleSempredFunction` carry either an expression or legacy action chunks.
- `IPredicateSemanticInfo` gets `functions: Map<string, IPredicateFunctionInfo>` with `{ parameters, returnType }`.
  `PredicateModelBuilder.buildExpression`/`buildContext` take the complete semantic info (variables and functions)
  instead of only the variable map; `SemPred` and `Recognizer` pass it through.
- Each generated recognizer gets its own typed `PredicateContext` type with public nullable/optional fields for the
  referenced variables and functions, and a public `predicateContext` property. The context is generated only when
  the recognizer contains predicate expressions. Fields have no defaults. Variables and functions are listed in
  order of first use, so the generated output is deterministic.
- At the start of a predicate evaluation the referenced variables and functions are read once into local
  snapshots; a single evaluation uses a consistent snapshot. Subsequent predicate evaluations read the context
  again.
- Runtime contract:
  - Missing values: `Predicate value "<name>" is not set`.
  - Missing functions: `Predicate function "<name>" is not set`.
  - Division by zero is checked explicitly before dividing and reported as `Division by zero in predicate`;
    target floating-point semantics alone are not sufficient.
  - Default messages live in `GeneratorBase` and can be overridden by generators.
  - Normal runtime error mechanism: exceptions where available; Go uses `panic` with a descriptive message.
  - Statically typed targets rely on the generated context and function types. Dynamically typed targets
    additionally validate runtime types of context values and function return values, with the default message
    `Predicate function "<name>" must return <type>`.
- Generator API versioning: generators must match the required generator major version of the tool (major
  version 3 for this contract). The check runs at first use of each generator, independent of whether the grammar
  contains predicates, and aborts code generation on a mismatch. Generated files carry the tool and generator
  versions in the file header. The bump to major 3 is mandatory already for #169: the published
  `@antlr-ng/antlr-ng-default-generators` 2.0.0 passes the previous major-2 check but does not implement the
  predicate contract of #169 (no `renderPrecedencePredicate`, no expression rendering). #169 and #170 are therefore
  released together as one contract; no core release happens between them.
- Target-specific rendering — type mappings for numbers, text and functions, function member types, calling
  conventions, text equality rendering and runtime checks in dynamically typed targets — is defined by the target
  generators. For the default generators it is documented in the `@antlr-ng/antlr-ng-default-generators` package.

### Left recursion and ATN

- Left-recursive rule alternatives are guarded by structured `PrecedencePredicateAST`/`PrecedencePredicate` model
  nodes carrying only the nesting level; no target-code predicate string is injected into the grammar AST.
  Generators render the precedence check through the dedicated `renderPrecedencePredicate(precedence)` API.
- Internal precedence predicates are never parsed by the island parser and are not mistaken for user predicates.
- The runtime ATN and serialized `.interp` data remain unchanged: a predicate is still a `PredicateTransition`
  with rule and predicate indices. Expression predicates create context-independent predicate transitions
  (`isCtxDependent = false`).

### Migration and legacy path

- This is a major-release change: the final release accepts only expression predicates.
- During development both forms coexist behind `IGenerationOptions.predicateSyntax: "legacy" | "expression"`.
  The default is `"expression"`; legacy mode is opt-in. The switch and legacy path are not part of the final
  release syntax and will be removed in #171.
- Migration of real grammars (grammars-v4 / grammars-ng, #180) happens incrementally; features of the expression
  language are added only when a grammar needs them and no alternative grammar solution is at least as good.

## Alternatives considered

- **Keep target code in predicates.** Rejected: it violates the target-agnostic grammar goal of #66, prevents
  tool-side analysis, and makes grammars unshareable.
- **External declarations for variables, functions and constants.** Deferred: types and signatures are inferred
  from usage instead, keeping grammars small. Named predicates and constants remain a later option.
- **Built-ins for recognizer state (`LA`, position, mode, text) or a general value cache with reflection.**
  Rejected for now: values are explicitly provided through a typed context; built-ins are added only when real
  grammars need them. Reflection-free direct field access keeps evaluation fast.
- **Text ordering comparisons.** Rejected: string ordering is not portable across targets (UTF-16 code units,
  UTF-8 bytes, code points, canonical equivalence). Equality covers the identified grammar use cases.
- **Overloaded functions / implicit defaults for unresolved types.** Rejected: both hide genuine ambiguities.
  A type mentioned in only one unconstrained position has no defined target representation.
- **Function results cached per predicate evaluation.** Rejected: call sites may have different arguments and
  host functions are expected to be pure; caching would add hidden state.
- **Generator capability negotiation / optional render hooks.** Rejected: model types are part of the exported
  contract and the generator major-version check guards compatibility.

## Consequences

- Grammars with predicates become target-independent, portable and statically checked; syntax, type and conflict
  errors are reported with grammar positions.
- Host applications must populate `predicateContext` variables and function members; missing entries fail fast
  with descriptive runtime errors.
- Every default generator must render the complete expression model, including text values, text equality and
  function calls; adding expression features later requires a generator contract version bump.
- Text is limited to equality and function passing; additions such as ordering or concatenation need a new
  decision after real grammar migration experience.
- The legacy target-code predicate path remains temporarily available and is removed with the major release.

## References

- Issue #66 — Remove target-specific code from grammars (umbrella)
- Issue #129 — Grammar redesign (recognizer scopes)
- Issue #167 — Target-independent semantic predicates (predicate umbrella, runtime analysis of predicate evaluation)
- Issue #169 — Replace target-code predicates with target-independent math expressions
- Issue #170 — Extend predicate expressions with text values and function calls
- Issue #171 — Remove deprecated APIs and compatibility code (including the legacy predicate path)
- Issue #177 — Removal of the predicate option `fail`
- Issue #178 — Left-edge lexer predicates and start-state caching
- Issue #179 — Repetition quantifiers in lexer rules
- Issue #180 — Documentation and grammar migration
- Issue #181 — `keywords` declaration
- `src/grammars/PredicateExpression.g4` — accepted predicate syntax
- `docs/generators.md` in `@antlr-ng/antlr-ng-default-generators` — target mappings and generated runtime behavior
