// Generated from PredicateExpression.g4 by antlr-ng 2.1.0 (generator 3.0.0). Do not edit!

import * as antlr from "antlr4ng";
import { Token } from "antlr4ng";

import { PredicateExpressionListener } from "./PredicateExpressionListener.js";

// for running tests with parameters, TODO: discuss strategy for typed parameters in CI
// eslint-disable-next-line no-unused-vars
type int = number;

export class PredicateExpressionParser extends antlr.Parser {
    public static readonly AND = 1;
    public static readonly OR = 2;
    public static readonly NOT = 3;
    public static readonly TRUE = 4;
    public static readonly FALSE = 5;
    public static readonly EQ = 6;
    public static readonly NEQ = 7;
    public static readonly LE = 8;
    public static readonly GE = 9;
    public static readonly LT = 10;
    public static readonly GT = 11;
    public static readonly PLUS = 12;
    public static readonly MINUS = 13;
    public static readonly STAR = 14;
    public static readonly SLASH = 15;
    public static readonly LPAREN = 16;
    public static readonly RPAREN = 17;
    public static readonly COMMA = 18;
    public static readonly NUMBER = 19;
    public static readonly TEXT = 20;
    public static readonly IDENT = 21;
    public static readonly WS = 22;
    public static readonly RULE_predicate = 0;
    public static readonly RULE_expression = 1;
    public static readonly RULE_orExpr = 2;
    public static readonly RULE_andExpr = 3;
    public static readonly RULE_notExpr = 4;
    public static readonly RULE_comparison = 5;
    public static readonly RULE_comparisonOperator = 6;
    public static readonly RULE_additive = 7;
    public static readonly RULE_multiplicative = 8;
    public static readonly RULE_unary = 9;
    public static readonly RULE_primary = 10;
    public static readonly RULE_arguments = 11;

    public static readonly literalNames = [
        null, null, null, null, "'true'", "'false'", "'='", null, null, 
        null, "'<'", "'>'", "'+'", "'-'", "'*'", "'/'", "'('", "')'", "','"
    ];

    public static readonly symbolicNames = [
        null, "AND", "OR", "NOT", "TRUE", "FALSE", "EQ", "NEQ", "LE", "GE", 
        "LT", "GT", "PLUS", "MINUS", "STAR", "SLASH", "LPAREN", "RPAREN", 
        "COMMA", "NUMBER", "TEXT", "IDENT", "WS"
    ];

    public static readonly ruleNames = [
        "predicate", "expression", "orExpr", "andExpr", "notExpr", "comparison", 
        "comparisonOperator", "additive", "multiplicative", "unary", "primary", 
        "arguments"
    ];

    public get grammarFileName(): string { return "PredicateExpression.g4"; }
    public get literalNames(): (string | null)[] { return PredicateExpressionParser.literalNames; }
    public get symbolicNames(): (string | null)[] { return PredicateExpressionParser.symbolicNames; }
    public get ruleNames(): string[] { return PredicateExpressionParser.ruleNames; }
    public get serializedATN(): number[] { return PredicateExpressionParser._serializedATN; }

    protected createFailedPredicateException(predicate?: string, message?: string): antlr.FailedPredicateException {
        return new antlr.FailedPredicateException(this, predicate, message);
    }

    public constructor(input: antlr.TokenStream) {
        super(input);
        this.interpreter = new antlr.ParserATNSimulator(this, PredicateExpressionParser._ATN, PredicateExpressionParser.decisionsToDFA, new antlr.PredictionContextCache());
    }

    public predicate(): PredicateContext {
        let localContext = new PredicateContext(this.context, this.state);
        this.enterRule(localContext, 0, PredicateExpressionParser.RULE_predicate);

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 24;
            this.expression();
            this.state = 25;
            this.match(PredicateExpressionParser.EOF);
        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public expression(): ExpressionContext {
        let localContext = new ExpressionContext(this.context, this.state);
        this.enterRule(localContext, 2, PredicateExpressionParser.RULE_expression);

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 27;
            this.orExpr();
        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public orExpr(): OrExprContext {
        let localContext = new OrExprContext(this.context, this.state);
        this.enterRule(localContext, 4, PredicateExpressionParser.RULE_orExpr);
        let _la: number;

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 29;
            this.andExpr();
            this.state = 34;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 2) {
                this.state = 30;
                this.match(PredicateExpressionParser.OR);
                this.state = 31;
                this.andExpr();
                this.state = 36;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public andExpr(): AndExprContext {
        let localContext = new AndExprContext(this.context, this.state);
        this.enterRule(localContext, 6, PredicateExpressionParser.RULE_andExpr);
        let _la: number;

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 37;
            this.notExpr();
            this.state = 42;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 1) {
                this.state = 38;
                this.match(PredicateExpressionParser.AND);
                this.state = 39;
                this.notExpr();
                this.state = 44;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public notExpr(): NotExprContext {
        let localContext = new NotExprContext(this.context, this.state);
        this.enterRule(localContext, 8, PredicateExpressionParser.RULE_notExpr);

        try {
            this.state = 48;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
                case PredicateExpressionParser.NOT: {
                    this.enterOuterAlt(localContext, 1);
                    this.state = 45;
                    this.match(PredicateExpressionParser.NOT);
                    this.state = 46;
                    this.notExpr();
                    break;
                }
                case PredicateExpressionParser.TRUE:
                case PredicateExpressionParser.FALSE:
                case PredicateExpressionParser.MINUS:
                case PredicateExpressionParser.LPAREN:
                case PredicateExpressionParser.NUMBER:
                case PredicateExpressionParser.TEXT:
                case PredicateExpressionParser.IDENT: {
                    this.enterOuterAlt(localContext, 2);
                    this.state = 47;
                    this.comparison();
                    break;
                }
                default:
                    throw new antlr.NoViableAltException(this);
            }

        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public comparison(): ComparisonContext {
        let localContext = new ComparisonContext(this.context, this.state);
        this.enterRule(localContext, 10, PredicateExpressionParser.RULE_comparison);
        let _la: number;

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 50;
            this.additive();
            this.state = 54;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0&& ((1 << _la) & 4032) !== 0)) {
                this.state = 51;
                this.comparisonOperator();
                this.state = 52;
                this.additive();
            }

        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public comparisonOperator(): ComparisonOperatorContext {
        let localContext = new ComparisonOperatorContext(this.context, this.state);
        this.enterRule(localContext, 12, PredicateExpressionParser.RULE_comparisonOperator);
        let _la: number;

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 56;
            _la = this.tokenStream.LA(1);
            if (!((((_la) & ~0x1F) === 0&& ((1 << _la) & 4032) !== 0))) {
                this.errorHandler.recoverInline(this);
            } else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public additive(): AdditiveContext {
        let localContext = new AdditiveContext(this.context, this.state);
        this.enterRule(localContext, 14, PredicateExpressionParser.RULE_additive);
        let _la: number;

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 58;
            this.multiplicative();
            this.state = 63;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 12 || _la === 13) {
                this.state = 59;
                _la = this.tokenStream.LA(1);
                if (!(_la === 12 || _la === 13)) {
                    this.errorHandler.recoverInline(this);
                } else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 60;
                this.multiplicative();
                this.state = 65;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public multiplicative(): MultiplicativeContext {
        let localContext = new MultiplicativeContext(this.context, this.state);
        this.enterRule(localContext, 16, PredicateExpressionParser.RULE_multiplicative);
        let _la: number;

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 66;
            this.unary();
            this.state = 71;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14 || _la === 15) {
                this.state = 67;
                _la = this.tokenStream.LA(1);
                if (!(_la === 14 || _la === 15)) {
                    this.errorHandler.recoverInline(this);
                } else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 68;
                this.unary();
                this.state = 73;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public unary(): UnaryContext {
        let localContext = new UnaryContext(this.context, this.state);
        this.enterRule(localContext, 18, PredicateExpressionParser.RULE_unary);

        try {
            this.state = 77;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
                case PredicateExpressionParser.MINUS: {
                    this.enterOuterAlt(localContext, 1);
                    this.state = 74;
                    this.match(PredicateExpressionParser.MINUS);
                    this.state = 75;
                    this.unary();
                    break;
                }
                case PredicateExpressionParser.TRUE:
                case PredicateExpressionParser.FALSE:
                case PredicateExpressionParser.LPAREN:
                case PredicateExpressionParser.NUMBER:
                case PredicateExpressionParser.TEXT:
                case PredicateExpressionParser.IDENT: {
                    this.enterOuterAlt(localContext, 2);
                    this.state = 76;
                    this.primary();
                    break;
                }
                default:
                    throw new antlr.NoViableAltException(this);
            }

        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public primary(): PrimaryContext {
        let localContext = new PrimaryContext(this.context, this.state);
        this.enterRule(localContext, 20, PredicateExpressionParser.RULE_primary);
        let _la: number;

        try {
            this.state = 95;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
                case PredicateExpressionParser.NUMBER: {
                    this.enterOuterAlt(localContext, 1);
                    this.state = 79;
                    this.match(PredicateExpressionParser.NUMBER);
                    break;
                }
                case PredicateExpressionParser.TEXT: {
                    this.enterOuterAlt(localContext, 2);
                    this.state = 80;
                    this.match(PredicateExpressionParser.TEXT);
                    break;
                }
                case PredicateExpressionParser.IDENT: {
                    this.enterOuterAlt(localContext, 3);
                    this.state = 81;
                    this.match(PredicateExpressionParser.IDENT);
                    this.state = 87;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 16) {
                        this.state = 82;
                        this.match(PredicateExpressionParser.LPAREN);
                        this.state = 84;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                        if ((((_la) & ~0x1F) === 0&& ((1 << _la) & 3743800) !== 0)) {
                            this.state = 83;
                            this.arguments();
                        }

                        this.state = 86;
                        this.match(PredicateExpressionParser.RPAREN);
                    }

                    break;
                }
                case PredicateExpressionParser.TRUE: {
                    this.enterOuterAlt(localContext, 4);
                    this.state = 89;
                    this.match(PredicateExpressionParser.TRUE);
                    break;
                }
                case PredicateExpressionParser.FALSE: {
                    this.enterOuterAlt(localContext, 5);
                    this.state = 90;
                    this.match(PredicateExpressionParser.FALSE);
                    break;
                }
                case PredicateExpressionParser.LPAREN: {
                    this.enterOuterAlt(localContext, 6);
                    this.state = 91;
                    this.match(PredicateExpressionParser.LPAREN);
                    this.state = 92;
                    this.expression();
                    this.state = 93;
                    this.match(PredicateExpressionParser.RPAREN);
                    break;
                }
                default:
                    throw new antlr.NoViableAltException(this);
            }

        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }

    public arguments(): ArgumentsContext {
        let localContext = new ArgumentsContext(this.context, this.state);
        this.enterRule(localContext, 22, PredicateExpressionParser.RULE_arguments);
        let _la: number;

        try {
            this.enterOuterAlt(localContext, 1);
            this.state = 97;
            this.expression();
            this.state = 102;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 18) {
                this.state = 98;
                this.match(PredicateExpressionParser.COMMA);
                this.state = 99;
                this.expression();
                this.state = 104;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
        } catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        } finally {
            this.exitRule();
        }

        return localContext;
    }


    public static readonly _serializedATN: number[] = [
        4,1,22,106,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,7,
        6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,1,0,1,0,1,0,1,1,1,
        1,1,2,1,2,1,2,5,2,33,8,2,10,2,12,2,36,9,2,1,3,1,3,1,3,5,3,41,8,3,
        10,3,12,3,44,9,3,1,4,1,4,1,4,3,4,49,8,4,1,5,1,5,1,5,1,5,3,5,55,8,
        5,1,6,1,6,1,7,1,7,1,7,5,7,62,8,7,10,7,12,7,65,9,7,1,8,1,8,1,8,5,
        8,70,8,8,10,8,12,8,73,9,8,1,9,1,9,1,9,3,9,78,8,9,1,10,1,10,1,10,
        1,10,1,10,3,10,85,8,10,1,10,3,10,88,8,10,1,10,1,10,1,10,1,10,1,10,
        1,10,3,10,96,8,10,1,11,1,11,1,11,5,11,101,8,11,10,11,12,11,104,9,
        11,1,11,0,0,12,0,2,4,6,8,10,12,14,16,18,20,22,0,3,1,0,6,11,1,0,12,
        13,1,0,14,15,108,0,24,1,0,0,0,2,27,1,0,0,0,4,29,1,0,0,0,6,37,1,0,
        0,0,8,48,1,0,0,0,10,50,1,0,0,0,12,56,1,0,0,0,14,58,1,0,0,0,16,66,
        1,0,0,0,18,77,1,0,0,0,20,95,1,0,0,0,22,97,1,0,0,0,24,25,3,2,1,0,
        25,26,5,0,0,1,26,1,1,0,0,0,27,28,3,4,2,0,28,3,1,0,0,0,29,34,3,6,
        3,0,30,31,5,2,0,0,31,33,3,6,3,0,32,30,1,0,0,0,33,36,1,0,0,0,34,32,
        1,0,0,0,34,35,1,0,0,0,35,5,1,0,0,0,36,34,1,0,0,0,37,42,3,8,4,0,38,
        39,5,1,0,0,39,41,3,8,4,0,40,38,1,0,0,0,41,44,1,0,0,0,42,40,1,0,0,
        0,42,43,1,0,0,0,43,7,1,0,0,0,44,42,1,0,0,0,45,46,5,3,0,0,46,49,3,
        8,4,0,47,49,3,10,5,0,48,45,1,0,0,0,48,47,1,0,0,0,49,9,1,0,0,0,50,
        54,3,14,7,0,51,52,3,12,6,0,52,53,3,14,7,0,53,55,1,0,0,0,54,51,1,
        0,0,0,54,55,1,0,0,0,55,11,1,0,0,0,56,57,7,0,0,0,57,13,1,0,0,0,58,
        63,3,16,8,0,59,60,7,1,0,0,60,62,3,16,8,0,61,59,1,0,0,0,62,65,1,0,
        0,0,63,61,1,0,0,0,63,64,1,0,0,0,64,15,1,0,0,0,65,63,1,0,0,0,66,71,
        3,18,9,0,67,68,7,2,0,0,68,70,3,18,9,0,69,67,1,0,0,0,70,73,1,0,0,
        0,71,69,1,0,0,0,71,72,1,0,0,0,72,17,1,0,0,0,73,71,1,0,0,0,74,75,
        5,13,0,0,75,78,3,18,9,0,76,78,3,20,10,0,77,74,1,0,0,0,77,76,1,0,
        0,0,78,19,1,0,0,0,79,96,5,19,0,0,80,96,5,20,0,0,81,87,5,21,0,0,82,
        84,5,16,0,0,83,85,3,22,11,0,84,83,1,0,0,0,84,85,1,0,0,0,85,86,1,
        0,0,0,86,88,5,17,0,0,87,82,1,0,0,0,87,88,1,0,0,0,88,96,1,0,0,0,89,
        96,5,4,0,0,90,96,5,5,0,0,91,92,5,16,0,0,92,93,3,2,1,0,93,94,5,17,
        0,0,94,96,1,0,0,0,95,79,1,0,0,0,95,80,1,0,0,0,95,81,1,0,0,0,95,89,
        1,0,0,0,95,90,1,0,0,0,95,91,1,0,0,0,96,21,1,0,0,0,97,102,3,2,1,0,
        98,99,5,18,0,0,99,101,3,2,1,0,100,98,1,0,0,0,101,104,1,0,0,0,102,
        100,1,0,0,0,102,103,1,0,0,0,103,23,1,0,0,0,104,102,1,0,0,0,11,34,
        42,48,54,63,71,77,84,87,95,102
    ];

    private static __ATN: antlr.ATN;
    public static get _ATN(): antlr.ATN {
        if (!PredicateExpressionParser.__ATN) {
            PredicateExpressionParser.__ATN = new antlr.ATNDeserializer().deserialize(PredicateExpressionParser._serializedATN);
        }

        return PredicateExpressionParser.__ATN;
    }

    private static readonly vocabulary = new antlr.Vocabulary(PredicateExpressionParser.literalNames, PredicateExpressionParser.symbolicNames, []);
    public override get vocabulary(): antlr.Vocabulary {
        return PredicateExpressionParser.vocabulary;
    }
    private static readonly decisionsToDFA = PredicateExpressionParser._ATN.decisionToState.map((ds: antlr.DecisionState, index: number) => { return new antlr.DFA(ds, index); });
}

export class PredicateContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }

    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }

    public EOF(): antlr.TerminalNode {
        return this.getToken(PredicateExpressionParser.EOF, 0)!;
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_predicate;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterPredicate?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitPredicate?.(this);
    }
}
export class ExpressionContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }

    public orExpr(): OrExprContext {
        return this.getRuleContext(0, OrExprContext)!;
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_expression;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterExpression?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitExpression?.(this);
    }
}
export class OrExprContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public andExpr(): AndExprContext[];
    public andExpr(i: number): AndExprContext | null;
    public andExpr(i?: number): AndExprContext[] | AndExprContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AndExprContext);
        }

        return this.getRuleContext(i, AndExprContext);
    }
    public OR(): antlr.TerminalNode[];
    public OR(i: number): antlr.TerminalNode | null;
    public OR(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
        if (i === undefined) {
            return this.getTokens(PredicateExpressionParser.OR);
        } else {
            return this.getToken(PredicateExpressionParser.OR, i);
        }
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_orExpr;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterOrExpr?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitOrExpr?.(this);
    }
}
export class AndExprContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public notExpr(): NotExprContext[];
    public notExpr(i: number): NotExprContext | null;
    public notExpr(i?: number): NotExprContext[] | NotExprContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NotExprContext);
        }

        return this.getRuleContext(i, NotExprContext);
    }
    public AND(): antlr.TerminalNode[];
    public AND(i: number): antlr.TerminalNode | null;
    public AND(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
        if (i === undefined) {
            return this.getTokens(PredicateExpressionParser.AND);
        } else {
            return this.getToken(PredicateExpressionParser.AND, i);
        }
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_andExpr;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterAndExpr?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitAndExpr?.(this);
    }
}
export class NotExprContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }

    public NOT(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.NOT, 0);
    }

    public notExpr(): NotExprContext| null {
        return this.getRuleContext(0, NotExprContext);
    }

    public comparison(): ComparisonContext| null {
        return this.getRuleContext(0, ComparisonContext);
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_notExpr;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterNotExpr?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitNotExpr?.(this);
    }
}
export class ComparisonContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public additive(): AdditiveContext[];
    public additive(i: number): AdditiveContext | null;
    public additive(i?: number): AdditiveContext[] | AdditiveContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AdditiveContext);
        }

        return this.getRuleContext(i, AdditiveContext);
    }

    public comparisonOperator(): ComparisonOperatorContext| null {
        return this.getRuleContext(0, ComparisonOperatorContext);
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_comparison;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterComparison?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitComparison?.(this);
    }
}
export class ComparisonOperatorContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }

    public EQ(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.EQ, 0);
    }

    public NEQ(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.NEQ, 0);
    }

    public LT(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.LT, 0);
    }

    public GT(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.GT, 0);
    }

    public LE(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.LE, 0);
    }

    public GE(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.GE, 0);
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_comparisonOperator;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterComparisonOperator?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitComparisonOperator?.(this);
    }
}
export class AdditiveContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public multiplicative(): MultiplicativeContext[];
    public multiplicative(i: number): MultiplicativeContext | null;
    public multiplicative(i?: number): MultiplicativeContext[] | MultiplicativeContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MultiplicativeContext);
        }

        return this.getRuleContext(i, MultiplicativeContext);
    }
    public PLUS(): antlr.TerminalNode[];
    public PLUS(i: number): antlr.TerminalNode | null;
    public PLUS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
        if (i === undefined) {
            return this.getTokens(PredicateExpressionParser.PLUS);
        } else {
            return this.getToken(PredicateExpressionParser.PLUS, i);
        }
    }
    public MINUS(): antlr.TerminalNode[];
    public MINUS(i: number): antlr.TerminalNode | null;
    public MINUS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
        if (i === undefined) {
            return this.getTokens(PredicateExpressionParser.MINUS);
        } else {
            return this.getToken(PredicateExpressionParser.MINUS, i);
        }
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_additive;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterAdditive?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitAdditive?.(this);
    }
}
export class MultiplicativeContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public unary(): UnaryContext[];
    public unary(i: number): UnaryContext | null;
    public unary(i?: number): UnaryContext[] | UnaryContext | null {
        if (i === undefined) {
            return this.getRuleContexts(UnaryContext);
        }

        return this.getRuleContext(i, UnaryContext);
    }
    public STAR(): antlr.TerminalNode[];
    public STAR(i: number): antlr.TerminalNode | null;
    public STAR(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
        if (i === undefined) {
            return this.getTokens(PredicateExpressionParser.STAR);
        } else {
            return this.getToken(PredicateExpressionParser.STAR, i);
        }
    }
    public SLASH(): antlr.TerminalNode[];
    public SLASH(i: number): antlr.TerminalNode | null;
    public SLASH(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
        if (i === undefined) {
            return this.getTokens(PredicateExpressionParser.SLASH);
        } else {
            return this.getToken(PredicateExpressionParser.SLASH, i);
        }
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_multiplicative;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterMultiplicative?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitMultiplicative?.(this);
    }
}
export class UnaryContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }

    public MINUS(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.MINUS, 0);
    }

    public unary(): UnaryContext| null {
        return this.getRuleContext(0, UnaryContext);
    }

    public primary(): PrimaryContext| null {
        return this.getRuleContext(0, PrimaryContext);
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_unary;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterUnary?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitUnary?.(this);
    }
}
export class PrimaryContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }

    public NUMBER(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.NUMBER, 0);
    }

    public TEXT(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.TEXT, 0);
    }

    public IDENT(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.IDENT, 0);
    }

    public LPAREN(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.LPAREN, 0);
    }

    public RPAREN(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.RPAREN, 0);
    }

    public arguments(): ArgumentsContext| null {
        return this.getRuleContext(0, ArgumentsContext);
    }

    public TRUE(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.TRUE, 0);
    }

    public FALSE(): antlr.TerminalNode | null {
        return this.getToken(PredicateExpressionParser.FALSE, 0);
    }

    public expression(): ExpressionContext| null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_primary;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterPrimary?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitPrimary?.(this);
    }
}
export class ArgumentsContext extends antlr.ParserRuleContext {

    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expression(): ExpressionContext[];
    public expression(i: number): ExpressionContext | null;
    public expression(i?: number): ExpressionContext[] | ExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExpressionContext);
        }

        return this.getRuleContext(i, ExpressionContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
        if (i === undefined) {
            return this.getTokens(PredicateExpressionParser.COMMA);
        } else {
            return this.getToken(PredicateExpressionParser.COMMA, i);
        }
    }
    public override get ruleIndex(): number {
        return PredicateExpressionParser.RULE_arguments;
    }

    public override enterRule(listener: PredicateExpressionListener): void {
        listener.enterArguments?.(this);
    }

    public override exitRule(listener: PredicateExpressionListener): void {
        listener.exitArguments?.(this);
    }
}