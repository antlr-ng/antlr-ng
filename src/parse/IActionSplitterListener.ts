/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import type { Token } from "antlr4ng";

/** The parameters for a two-part attribute reference like `$x.y` or `$x::y`. */
export interface IAttrReferenceParameters {
    /** The full text of the reference. */
    expr: string;

    /** The token of the first part of the reference (`x`). */
    x: Token;

    /** The token of the second part of the reference (`y`). */
    y: Token;
}

/** The parameters for an attribute assignment like `$x = expr;`. */
export interface ISetAttrParameters {
    /** The full text of the assignment. */
    expr: string;

    /** The token of the assigned attribute (`x`). */
    x: Token;

    /** The token of the assigned expression. */
    rhs: Token;
}

/** The parameters for a non-local attribute assignment like `$x::y = expr;`. */
export interface ISetNonLocalAttrParameters extends IAttrReferenceParameters {
    /** The text of the assigned expression. */
    rhs: string;
}

export interface IActionSplitterListener {
    qualifiedAttr(parameters: IAttrReferenceParameters): void;
    setAttr(parameters: ISetAttrParameters): void;
    attr(expr: string, x: Token): void;

    setNonLocalAttr(parameters: ISetNonLocalAttrParameters): void;
    nonLocalAttr(parameters: IAttrReferenceParameters): void;

    text(text: string): void;
}
