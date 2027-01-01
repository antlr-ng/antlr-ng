/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { GrammarTreeVisitor } from "../tree/walkers/GrammarTreeVisitor.js";
import type { TerminalAST } from "./ast/TerminalAST.js";

/** Collects all string literals in a grammar tree. */
export class StringLiteralCollector extends GrammarTreeVisitor {
    public readonly literals = new Set<string>();

    public override stringRef(ref: TerminalAST): void {
        this.literals.add(ref.getText());
    }
}
