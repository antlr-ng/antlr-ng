/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/* eslint-disable jsdoc/require-param, jsdoc/require-returns */

import { MurmurHash } from "../../../support/MurmurHash.js";
import { IOutputModelFactory } from "../../IOutputModelFactory.js";
import { SrcOp } from "../SrcOp.js";
import { StructDecl } from "./StructDecl.js";

/** The parameters of the {@link Decl} constructor. */
export interface IDeclParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The name of the declared element. */
    name: string;

    /** Whole thing if copied from action. */
    decl?: string;
}

export class Decl extends SrcOp {
    public readonly name: string;

    public readonly escapedName: string;

    /** Whole thing if copied from action. */
    public readonly decl?: string;

    /** If local var (not in RuleContext struct). */
    public isLocal = false;

    /** Which context contains us? set by addDecl. */
    public ctx!: StructDecl;

    public constructor(parameters: IDeclParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, name: string, decl?: string);
    public constructor(...args: [IDeclParameters] | [IOutputModelFactory, string, string?]) {
        const { factory, name, decl } = args.length === 1
            ? args[0]
            : { factory: args[0], name: args[1], decl: args[2] };
        super(factory);
        this.name = name;
        this.escapedName = factory.getGenerator()!.targetGenerator.escapeIfNeeded(name);
        this.decl = decl;
    }

    public hashCode(): number {
        return MurmurHash.hashCode(this.name);
    }

    /** If same name, can't redefine, unless it's a getter. */
    public equals(obj: object): boolean {
        if (this === obj) {
            return true;
        }

        if (!(obj instanceof Decl)) {
            return false;
        }

        // A() and label A are different.
        if ("signature" in obj) { // ContextGetterDecl
            return false;
        }

        return this.name === obj.name;
    }
}
