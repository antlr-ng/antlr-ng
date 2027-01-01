/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

// Grammar for the target-independent predicate expression language. This grammar is also the documentation
// of the accepted syntax.

grammar PredicateExpression;

predicate
    : expression EOF
    ;

expression
    : orExpr
    ;

orExpr
    : andExpr ( OR andExpr )*
    ;

andExpr
    : notExpr ( AND notExpr )*
    ;

notExpr
    : NOT notExpr
    | comparison
    ;

comparison
    : additive ( comparisonOperator additive )?
    ;

comparisonOperator
    : EQ
    | NEQ
    | LT
    | GT
    | LE
    | GE
    ;

additive
    : multiplicative ( ( PLUS | MINUS ) multiplicative )*
    ;

multiplicative
    : unary ( ( STAR | SLASH ) unary )*
    ;

unary
    : MINUS unary
    | primary
    ;

primary
    : NUMBER
    | TEXT
    | IDENT ( LPAREN arguments? RPAREN )?
    | TRUE
    | FALSE
    | LPAREN expression RPAREN
    ;

arguments
    : expression ( COMMA expression )*
    ;

AND                     : 'and' | '∧' ;
OR                      : 'or' | '∨' ;
NOT                     : 'not' | '¬' ;
TRUE                    : 'true' ;
FALSE                   : 'false' ;

EQ                      : '=' ;
NEQ                     : '<>' | '≠' ;
LE                      : '<=' | '≤' ;
GE                      : '>=' | '≥' ;
LT                      : '<' ;
GT                      : '>' ;

PLUS                    : '+' ;
MINUS                   : '-' ;
STAR                    : '*' ;
SLASH                   : '/' ;
LPAREN                  : '(' ;
RPAREN                  : ')' ;
COMMA                   : ',' ;

NUMBER                  : [0-9]+ ;
TEXT                    : '"' ( '\\' [btnfr"\\] | ~["\\\r\n] )* '"' ;
IDENT                   : [\p{ID_Start}_] [\p{ID_Continue}]* ;

WS                      : [ \t\r\n]+ -> skip ;
