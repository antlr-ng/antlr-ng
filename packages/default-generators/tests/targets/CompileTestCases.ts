/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { nameFromGrammar } from "../support/CodeGenerationHelper.js";
import type { IGrammarSource } from "../support/CodeGenerationHelper.js";

/**
 * A grammar, whose generated code must compile with a target. The code is not executed. The grammars come from specs
 * that check the generated text, and these specs import them from here.
 */
export interface ICompileTestCase {
    /** A unique name, which is also used as folder name for the generated files. */
    name: string;

    grammars: IGrammarSource[];

    /** The targets (folder names in tests/targets) to compile the code with. All targets, if not given. */
    targets?: string[];
}

/** Grammars without actions from TestLeftRecursion. */
export const leftRecursionGrammars = {
    LR5: "grammar LR5;\n" +
        "e : l+=e '+' r+=e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR6: "grammar LR6;\n" +
        "e : e '+' e | <assoc=right> e '^' e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR7: "grammar LR7;\n" +
        "e : e '+' e | e '^'<assoc=right> e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR8: "grammar LR8;\n" +
        "e : <assoc=middle> e '^' e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR11: "grammar LR11;\n" +
        "e : e '[' (e (',' e)*)? ']'\n" +
        "  | e ('.' ID)+\n" +
        "  | ('-'|'+') e\n" +
        "  | '(' e ')' e\n" +
        "  | ID ('(' ')')*\n" +
        "  ;\n" +
        "ID : [a-z]+ ;\n",
    LR14: "grammar LR14;\n" +
        "public e : e '+' e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR15: "grammar LR15;\n" +
        "e : x=e '!' | '-' y=e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR16: "grammar LR16;\n" +
        "e : e ('*'|'/') e\n" +
        "  | e ~('*'|'/') e\n" +
        "  | e . e\n" +
        "  | ID\n" +
        "  ;\n" +
        "ID : [a-z]+ ;\n",
    LR17: "grammar LR17;\n" +
        "e : ID e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR19: "grammar LR19;\n" +
        "e : e '/'<x='s'> e | e '%'<tokenIndex=7> e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR20: "grammar LR20;\n" +
        "e : e ('+'<tokenIndex=1> | '-'<assoc=left>) e | ID ;\n" +
        "ID : [a-z]+ ;\n",
    LR21: "grammar LR21;\n" +
        "e : e (ID ID | INT) e | ID ;\n" +
        "ID : [a-z]+ ;\n" +
        "INT : [0-9]+ ;\n",
    LR22: "grammar LR22;\n" +
        "e : e '.' x=f | e '!' .<tokenIndex=2> | e '?' . | ID ;\n" +
        "f : ID ;\n" +
        "ID : [a-z]+ ;\n",
};

/** Grammars from TestLeftRecursion with types and actions, which are valid Java and Python. */
export const leftRecursionTypedGrammars = {
    LR12: "grammar LR12;\n" +
        "e locals [int n] options { k=1; } : e '+' e | f[1] | ;\n" +
        "f[int k] : ID ;\n" +
        "ID : [a-z]+ ;\n",
    LRRet: "grammar LRRet;\n" +
        "s : e ;\n" +
        "e returns [int v] : a=e '*' b=e {$v = 1;} | INT {$v = 2;} ;\n" +
        "INT : [0-9]+ ;\n",
};

/** A left recursive rule with alternative labels, used by TestJavaCodeGeneration and TestPython3CodeGeneration. */
export const labeledLeftRecursionGrammar = "grammar T;\n" +
    "e : e '*' e # mul\n" +
    "  | e '+' e # add\n" +
    "  | INT     # int\n" +
    "  ;\n" +
    "INT : [0-9]+ ;\n";

/** Grammars from TestJavaCodeGeneration. Those with actions contain Java code. */
export const javaGrammars = {
    serializedATN: "grammar T;\n" +
        "a : 'a' ;\n",
    keywordEscaping: "grammar T;\n" +
        "int : class rule ;\n" +
        "class : CLASS ;\n" +
        "rule : ID ;\n" +
        "CLASS : 'class' ;\n" +
        "ID : [a-z]+ ;\n",
    ruleArguments: "grammar T;\n" +
        "a[int depth] returns [int value] locals [boolean seen]\n" +
        "  : {$depth < 10}? t=ID { $value = $depth + 1; } { int x = $t.channel + $t.line; }\n" +
        "  ;\n" +
        "ID : [a-z]+ ;\n",
    sets: "grammar T;\n" +
        "a : (A | B | C | D)* ~(A | B) . ids+=ID (ids+=ID)* ;\n" +
        "A : 'a' ;\n" +
        "B : 'b' ;\n" +
        "C : 'c' ;\n" +
        "D : 'd' ;\n" +
        "ID : [e-z]+ ;\n",
    escapedLabels: "grammar K;\n" +
        "default : e t r p EOF ;\n" +
        "e : class=e '*' e | INT ;\n" +
        "t : (EOF | A | B)? X ;\n" +
        "r returns [int v] : class=b { $v = $class.value; } ;\n" +
        "b returns [int value] : INT { $value = 42; } ;\n" +
        "p : {true // trailing comment}? INT ;\n" +
        "A : 'a' ;\n" +
        "B : 'b' ;\n" +
        "X : 'x' ;\n" +
        "INT : [0-9]+ ;\n",
    escapedPropertyLabels: "grammar K;\n" +
        "s returns [int v, String w] : class=INT try=b {\n" +
        "    $v = $class.int + $class.channel + $class.line;\n" +
        "    $w = $class.text + $try.text + $try.start + $try.stop + $try.ctx;\n" +
        "} ;\n" +
        "b : INT ;\n" +
        "INT : [0-9]+ ;\n",
    wildcardLabels: "grammar T;\n" +
        "s : '(' x=.+? ')' y+=. y+=. EOF ;\n" +
        "ID : [a-z]+ ;\n",
};

/** Grammars from TestPython3CodeGeneration. Those with actions contain Python code. */
export const python3Grammars = {
    keywords: "grammar T;\n" +
        "list : print (type | str)* class? None? ;\n" +
        "print : PRINT ;\n" +
        "type : TYPE ;\n" +
        "str : STR ;\n" +
        "class : CLASS id=ID? ;\n" +
        "None : NONE ;\n" +
        "PRINT : 'print' ;\n" +
        "TYPE : 'type' ;\n" +
        "STR : 'str' ;\n" +
        "CLASS : 'class' ;\n" +
        "NONE : 'None' ;\n" +
        "ID : [a-z]+ ;\n",
    ruleArguments: "grammar T;\n" +
        "a[int depth] returns [int value] locals [bool seen]\n" +
        "@init { self.started = True }\n" +
        "@after {\n" +
        "    self.finished = True\n" +
        "}\n" +
        "  : {$depth < 10}? t=ID {\n" +
        "        $value = $depth + 1;\n" +
        "        x = [$t.channel, $t.int, $start, $text]\n" +
        "    }\n" +
        "  ;\n" +
        "  catch [RecognitionException as e] { self.caught = e }\n" +
        "  finally { self.cleaned = True }\n" +
        "ID : [a-z]+ ;\n",
    lexer: "lexer grammar L;\n" +
        "channels { COMMENTS, DIRECTIVES }\n" +
        "OPEN : '<' -> pushMode(TAG) ;\n" +
        "COMMENT : '//' ~[\\r\\n]* -> channel(COMMENTS) ;\n" +
        "NUMBER : [0-9]+ { print(\"number\") } ;\n" +
        "PRED : 'pred' { self.nesting == 0 }? ;\n" +
        "UNI : '\\u{1F600}' | 'é' ;\n" +
        "mode TAG;\n" +
        "CLOSE : '>' -> popMode ;\n" +
        "mode STR;\n" +
        "QUOTE : '\"' -> popMode ;\n",
    sets: "grammar T;\n" +
        "a : (A | B | C | D)* ~(A | B) . ids+=ID (ids+=ID)* (E | F)? ;\n" +
        "A : 'a' ;\n" +
        "B : 'b' ;\n" +
        "C : 'c' ;\n" +
        "D : 'd' ;\n" +
        "E : 'e' ;\n" +
        "F : 'f' ;\n" +
        "ID : [g-z]+ ;\n",
    emptyAlternatives: "grammar T;\n" +
        "a : (A | )? B (C | {}) ;\n" +
        "b : A {\n" +
        "        self.x and\n" +
        "        self.y\n" +
        "    }? B ;\n" +
        "A : 'a' ;\n" +
        "B : 'b' ;\n" +
        "C : 'c' ;\n",
    escapedLabels: "grammar K;\n" +
        "async : e t r p ;\n" +
        "e : class=e '*' e | INT ;\n" +
        "t : (EOF | A | B)? X ;\n" +
        "r returns [int v] : class=b { $v = $class.value } ;\n" +
        "b returns [int value] : INT { $value = 42 } ;\n" +
        "p : { True # trailing comment }? INT ;\n" +
        "q\n" +
        "@init {\n" +
        "# initialization\n" +
        "    self.started = True\n" +
        "  # less indented comment\n" +
        "}\n" +
        "    : INT ;\n" +
        "catch [RecognitionException as ex] {\n" +
        "    # ignored\n" +
        "}\n" +
        "A : 'a' ;\n" +
        "B : 'b' ;\n" +
        "X : 'x' { # comment only\n" +
        "} ;\n" +
        "INT : [0-9]+ ;\n",
    commentOnlyLexer: "lexer grammar KLexer;\n" +
        "X : 'x' { # comment only\n" +
        "} ;\n",
};

const createCases = (prefix: string, grammars: Record<string, string>, targets?: string[]): ICompileTestCase[] => {
    return Object.entries(grammars).map(([name, grammar]) => {
        return {
            name: `${prefix}-${name}`,
            grammars: [{ name: nameFromGrammar(grammar), content: grammar }],
            targets,
        };
    });
};

const { ruleArguments: javaRuleArguments, escapedLabels: javaEscapedLabels,
    escapedPropertyLabels: javaEscapedPropertyLabels, ...neutralJavaGrammars } = javaGrammars;
const { keywords: pythonKeywords, sets: pythonSets, ...pythonOnlyGrammars } = python3Grammars;

export const compileTestCases: ICompileTestCase[] = [
    ...createCases("LeftRecursion", leftRecursionGrammars),
    ...createCases("LeftRecursion", leftRecursionTypedGrammars, ["java", "python3"]),
    ...createCases("LeftRecursion", { labeled: labeledLeftRecursionGrammar }),
    ...createCases("Java", neutralJavaGrammars),
    ...createCases("Java", {
        ruleArguments: javaRuleArguments,
        escapedLabels: javaEscapedLabels,
        escapedPropertyLabels: javaEscapedPropertyLabels,
    }, ["java"]),
    ...createCases("Python3", { keywords: pythonKeywords, sets: pythonSets }),
    ...createCases("Python3", pythonOnlyGrammars, ["python3"]),
];
