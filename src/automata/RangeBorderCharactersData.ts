/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { Character } from "../support/Character.js";
import { IssueCode } from "../tool/Issues.js";
import { Grammar } from "../tool/Grammar.js";
import type { CommonTree } from "../tree/CommonTree.js";

/** The lower and upper case variants of the borders of a character range. */
export interface IRangeBorderCharacters {
    /** The lower case variant of the start of the range. */
    lowerFrom: number;

    /** The upper case variant of the start of the range. */
    upperFrom: number;

    /** The lower case variant of the end of the range. */
    lowerTo: number;

    /** The upper case variant of the end of the range. */
    upperTo: number;

    /** Whether one border of the range is lower case and the other upper case. */
    mixOfLowerAndUpperCharCase: boolean;
}

/** The parameters for computing and checking the border characters of a range. */
export interface IRangeBorderCheckParameters {
    /** The first code point of the range. */
    from: number;

    /** The last code point of the range. */
    to: number;

    /** The grammar in which the range is defined, used to report issues. */
    grammar: Grammar;

    /** The AST node of the range, used to report issues. */
    tree: CommonTree;

    /** Whether to report a range that probably contains characters the user did not intend to include. */
    reportRangeContainsNotImpliedCharacters: boolean;
}

export class RangeBorderCharactersData implements IRangeBorderCharacters {
    public readonly lowerFrom: number;
    public readonly upperFrom: number;
    public readonly lowerTo: number;
    public readonly upperTo: number;
    public readonly mixOfLowerAndUpperCharCase: boolean;

    public constructor(characters: IRangeBorderCharacters) {
        this.lowerFrom = characters.lowerFrom;
        this.upperFrom = characters.upperFrom;
        this.lowerTo = characters.lowerTo;
        this.upperTo = characters.upperTo;
        this.mixOfLowerAndUpperCharCase = characters.mixOfLowerAndUpperCharCase;
    }

    public static getAndCheckCharactersData(parameters: IRangeBorderCheckParameters): RangeBorderCharactersData {
        const { from, to, grammar, tree, reportRangeContainsNotImpliedCharacters } = parameters;
        const lowerFrom = Character.toLowerCase(from);
        const upperFrom = Character.toUpperCase(from);
        const lowerTo = Character.toLowerCase(to);
        const upperTo = Character.toUpperCase(to);

        const isLowerFrom = lowerFrom === from;
        const isLowerTo = lowerTo === to;
        const mixOfLowerAndUpperCharCase = isLowerFrom && !isLowerTo || !isLowerFrom && isLowerTo;
        if (reportRangeContainsNotImpliedCharacters && mixOfLowerAndUpperCharCase && from <= 0x7F && to <= 0x7F) {
            let notImpliedCharacters = "";
            for (let i = from; i < to; i++) {
                if (!Character.isAlphabetic(i)) {
                    notImpliedCharacters += String.fromCodePoint(i);
                }
            }

            if (notImpliedCharacters.length > 0) {
                grammar.tool.errorManager.grammarError(IssueCode.RangeProbablyContainsNotImpliedCharacter,
                    grammar.fileName, tree.token!,
                    String.fromCodePoint(from),
                    String.fromCodePoint(to),
                    notImpliedCharacters
                );
            }
        }

        return new RangeBorderCharactersData({ lowerFrom, upperFrom, lowerTo, upperTo, mixOfLowerAndUpperCharCase });
    }

    public isSingleRange(): boolean {
        return this.lowerFrom === this.upperFrom && this.lowerTo === this.upperTo ||
            this.mixOfLowerAndUpperCharCase ||
            this.lowerTo - this.lowerFrom !== this.upperTo - this.upperFrom;
    }
}
