/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { RuleActionFunction } from "./RuleActionFunction.js";
import type { SemPred } from "./SemPred.js";

export class RuleSempredFunction extends RuleActionFunction {
    /** Map predIndex to the predicate model, which carries either an expression or legacy action chunks. */
    public declare readonly actions: Map<number, SemPred>;
}
