# Options

There are a number of options that you can specify at the grammar and rule element level (there are currently no rule options.) These change how <span className="antlrng">antlr-ng</span> generates code from your grammar. The general syntax is:

```antlr
options { name1 = value1; ... nameN = valueN; };
```

where a value can be an identifier, a qualified identifier (for example, a.b.c), a string, and an integer.

## Grammar Options

All grammars can use the following options. In combined grammars, all options except language pertain only to the generated parser. Options are set within the grammar file using the options syntax described above. Version 1 of <span className="antlrng">antlr-ng</span> also allowed setting them on the command line with the `-D` option. In version 2.0 they can be overridden for all grammars with the `grammarOptions` field in the [Tool Configuration](/tool-options#grammaroptions-undefined).

### `superClass`

Set the superclass of the generated parser or lexer. For combined grammars, it sets the superclass of the parser.

```antlr
grammar Hi;
options { superClass = XX; }
a : 'hi' ;

// Generation produces this:
class HiParser extends XX {
```

### `language`

In ANTLR4 and <span className="antlrng">antlr-ng</span> 1.x this option selected the target language. Since version 2.0 the code is produced by the target generators in the [configuration](/tool-options). The option selects which of them generate the grammar: only the generators for this language (case is ignored), instead of all configured generators. A language that no configured generator supports is reported as an error.

The value `None` processes the grammar and writes the interpreter data and token files, but no code. No generator is needed for it:

```antlr
grammar Expr;
options { language = None; }
```

### `tokenVocab`

ANTLR assigns token type numbers to the tokens as it encounters them in a file. To use different token type values, such as with a separate lexer, use this option to have <span className="antlrng">antlr-ng</span> pull in the `tokens` file. <span className="antlrng">antlr-ng</span> generates a `tokens` file from each grammar.

The `tokens` file is searched for in the `lib` folder, then in the output directory (where the lexer grammar's generated `tokens` file is), and then in the folder of the grammar. A file found in the grammar's folder is copied to the output directory when code is generated, so the generated code and the build use the same file. A path in the value, e.g. `tokenVocab = 'sub/SomeLexer'`, is used for the `lib` folder and the grammar's folder. In the output directory the file has no folder (`SomeLexer.tokens`), like the generated `tokens` files.

```antlr
lexer grammar SomeLexer;
ID : [a-z]+;

parser grammar R;
options {tokenVocab = SomeLexer;}
tokens {A, B, C} // normally, these would be token types 1, 2, 3
a : ID ;

// Lexer tokens:
ID=1

// Parser tokens:
A=2
B=3
C=4
ID=1
```

### `TokenLabelType`

ANTLR normally uses type `Token` when it generates variables referencing tokens. If you have passed a `TokenFactory` to your parser and lexer so that they create custom tokens, you should set this option to your specific type. This ensures that the context objects know your type for fields and method return values.

```antlr
grammar T2;
options {TokenLabelType = MyToken;}
a: x=ID ;

// TokenLabelType is used for x in T2Parser.
public MyToken x;
```

### `contextSuperClass`

Specify the super class of parse tree internal nodes. Default is `ParserRuleContext`. Should derive from ultimately `ParserRuleContext` at minimum. You can use `contextSuperClass=RuleContextWithAltNum` for convenience. It adds a backing field for `altNumber`, the alt matched for the associated rule node.

### `caseInsensitive`

<span className="antlrng">antlr-ng</span> supports case-insensitive lexers using a grammar option. For example, the parser from the following grammar:

```antlr
lexer grammar L;
options {caseInsensitive = true; }
ENGLISH_TOKEN:   [a-z]+;
GERMAN_TOKEN:    [äéöüß]+;
FRENCH_TOKEN:    [àâæ-ëîïôœùûüÿ]+;
CROATIAN_TOKEN:  [ćčđšž]+;
ITALIAN_TOKEN:   [àèéìòù]+;
SPANISH_TOKEN:   [áéíñóúü¡¿]+;
GREEK_TOKEN:     [α-ω]+;
RUSSIAN_TOKEN:   [а-я]+;
WS:              [ ]+ -> skip;
```

matches words such as the following:

`abcXYZ äéöüßÄÉÖÜß àâæçÙÛÜŸ ćčđĐŠŽ àèéÌÒÙ áéÚÜ¡¿ αβγΧΨΩ абвЭЮЯ`

ANTLR considers only one-length chars in all cases. For instance, german lower `ß` is not treated as upper `ss` and vice versa.

The mechanism works by automatically transforming grammar references to characters to there upper/lower case equivalent; e.g., `a` to `[aA]`. This means that you do not need to convert your input characters to uppercase&ndash;token text will be as it appears in the input stream.

## Rule Options

### caseInsensitive

The tool support `caseInsensitive` lexer rule option that is described in <a href="/lexer-rules">Lexer Rules Page</a>.

## Rule Element Options

Token options have the form `&lt;name=value&gt;`. The only token option is `assoc`, and it accepts values `left` and `right`. Here’s a sample grammar with a left-recursive expression rule that specifies a token option on the `^` exponent operator token:

```antlr
grammar ExprLR;

expr: expr '^'<assoc=right> expr
    | expr '*' expr // match subexpressions joined with '*' operator
    | expr '+' expr // match subexpressions joined with '+' operator
    | INT // matches simple integer atom
    ;

INT : '0'..'9'+ ;
WS : [ \\n]+ -> skip ;
```

Semantic predicates also accept an option. The only valid option is the `fail` option, which takes either a string literal in double-quotes or an action that evaluates to a string. The string literal or string result from the action should be the message to emit upon predicate failure.

```antlr
ints[int max]
locals [int i = 1]
    : INT ( ',' {$i++;} {$i & lt;=$max}? <fail={"exceeded max " + $max}> INT )*
    ;
```

The action can execute a function as well as compute a string when a predicate fails:

```antlr
{...}?<fail={doSomethingAndReturnAString()}>
```
