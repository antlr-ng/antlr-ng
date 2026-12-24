/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { ILeftRecursiveRuleAltInfo } from "../analysis/ILeftRecursiveRuleAltInfo.js";
import { Grammar } from "./Grammar.js";
import { Rule } from "./Rule.js";
import { AltAST } from "./ast/AltAST.js";
import type { GrammarAST } from "./ast/GrammarAST.js";
import { RuleAST } from "./ast/RuleAST.js";

/** The parameters for creating a left recursive rule. */
interface ILeftRecursiveRuleParameters {
    /** The grammar containing the rule. */
    g: Grammar;

    /** The name of the rule. */
    name: string;

    /** The original AST of the rule. */
    ast: RuleAST;
}

export class LeftRecursiveRule extends Rule {
    /** Did we delete any labels on direct left-recur refs? Points at ID of ^(= ID el) */
    public leftRecursiveRuleRefLabels = new Array<[GrammarAST, string | undefined]>();

    public recPrimaryAlts!: ILeftRecursiveRuleAltInfo[];
    public recOpAlts!: Map<number, ILeftRecursiveRuleAltInfo>;

    private originalAST: RuleAST;

    public constructor(parameters: ILeftRecursiveRuleParameters) {
        const { g, name, ast } = parameters;
        super({ g, name, ast, numberOfAlts: 1 }); // Always just one.
        this.originalAST = ast;
    }

    public override hasAltSpecificContexts(): boolean {
        return super.hasAltSpecificContexts() || this.getAltLabels() !== null;
    }

    public override getOriginalNumberOfAlts(): number {
        return this.recPrimaryAlts.length + this.recOpAlts.size;
    }

    public getOriginalAST(): RuleAST {
        return this.originalAST;
    }

    public override getUnlabeledAltASTs(): AltAST[] | null {
        const alts = new Array<AltAST>();
        for (const altInfo of this.recPrimaryAlts) {
            if (altInfo.altLabel === undefined) {
                alts.push(altInfo.originalAltAST!);
            }
        }

        for (const altInfo of this.recOpAlts.values()) {
            if (altInfo.altLabel === undefined) {
                alts.push(altInfo.originalAltAST!);
            }

        }

        if (alts.length === 0) {
            return null;
        }

        return alts;
    }

    /**
     * @returns an array that maps predicted alt from primary decision to original alt of rule. For following rule,
     * returns [0, 2, 4]
     *
     * ```antlr
     * e : e '*' e
     *   | INT
     *   | e '+' e
     *   | ID
     *   ;
     * ```
     *
     * That maps predicted alt 1 to original alt 2 and predicted 2 to alt 4.
     */
    public getPrimaryAlts(): number[] {
        const alts: number[] = [0];
        for (const altInfo of this.recPrimaryAlts) {
            alts.push(altInfo.altNum);
        }

        return alts;
    }

    /**
     * @returns an array that maps predicted alt from recursive op decision to original alt of rule. For following rule,
     * returns [0, 1, 3]
     *
     * ```antlr
     * e : e '*' e
     *   | INT
     *   | e '+' e
     *   | ID
     *   ;
     * ```
     * That maps predicted alt 1 to original alt 1 and predicted 2 to alt 3.
     */
    public getRecursiveOpAlts(): number[] {
        const alts: number[] = [0];
        for (const [_, altInfo] of this.recOpAlts) {
            alts.push(altInfo.altNum);
        }

        return alts;
    }

    /** @returns labels from those alts we deleted for left-recursive rules. */
    public override getAltLabels(): Map<string, Array<[number, AltAST]>> | null {
        const labels = new Map<string, Array<[number, AltAST]>>();
        const normalAltLabels = super.getAltLabels();
        if (normalAltLabels !== null) {
            normalAltLabels.forEach((value, key) => {
                labels.set(key, value);
            });
        }

        for (const altInfo of this.recPrimaryAlts) {
            if (altInfo.altLabel !== undefined) {
                let pairs = labels.get(altInfo.altLabel);
                if (!pairs) {
                    pairs = [];
                    labels.set(altInfo.altLabel, pairs);
                }

                pairs.push([altInfo.altNum, altInfo.originalAltAST!]);
            }
        }

        for (const altInfo of this.recOpAlts.values()) {
            if (altInfo.altLabel !== undefined) {
                let pairs = labels.get(altInfo.altLabel);
                if (!pairs) {
                    pairs = [];
                    labels.set(altInfo.altLabel, pairs);
                }

                pairs.push([altInfo.altNum, altInfo.originalAltAST!]);
            }
        }

        if (labels.size === 0) {
            return null;
        }

        return labels;
    }
}
