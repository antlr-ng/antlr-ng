/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { Utils } from "../../../misc/Utils.js";
import { MurmurHash } from "../../../support/MurmurHash.js";
import { Rule } from "../../../tool/Rule.js";
import { IOutputModelFactory } from "../../IOutputModelFactory.js";
import { ListenerDispatchMethod } from "../ListenerDispatchMethod.js";
import { VisitorDispatchMethod } from "../VisitorDispatchMethod.js";
import { StructDecl, type IStructDeclParameters } from "./StructDecl.js";

/** The parameters of the {@link AltLabelStructDecl} constructor. */
export interface IAltLabelStructDeclParameters extends Omit<IStructDeclParameters, "name"> {
    /** The number of the labeled alternative. */
    altNum: number;

    /** The label of the alternative. */
    label: string;
}

/** A StructDecl to handle a -> label on alt */
export class AltLabelStructDecl extends StructDecl {
    public altNum: number;
    public parentRule: string;
    public constructor(parameters: IAltLabelStructDeclParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, r: Rule, altNum: number, label: string, generateListener: boolean,
        generateVisitor: boolean);
    public constructor(...args: [IAltLabelStructDeclParameters]
        | [IOutputModelFactory, Rule, number, string, boolean, boolean]) {
        const parameters = args.length === 1
            ? args[0]
            : {
                factory: args[0], r: args[1], altNum: args[2], label: args[3], generateListener: args[4],
                generateVisitor: args[5],
            };
        const { factory, r, altNum, label, generateListener, generateVisitor } = parameters;

        // Override name set in super to the label ctx.
        const suffix = Utils.capitalize(label) + factory.getGenerator()!.targetGenerator.ruleContextNameSuffix;
        super({ factory, r, generateListener, generateVisitor, name: suffix });
        this.altNum = altNum;
        this.parentRule = r.name;
        this.derivedFromName = label;
    }

    public override addDispatchMethods(r: Rule): void {
        this.dispatchMethods.length = 0;
        if (this.generateListener) {
            this.dispatchMethods.push(new ListenerDispatchMethod(this.factory!, true));
            this.dispatchMethods.push(new ListenerDispatchMethod(this.factory!, false));
        }

        if (this.generateVisitor) {
            this.dispatchMethods.push(new VisitorDispatchMethod(this.factory));
        }
    }

    public override hashCode(): number {
        return MurmurHash.hashCode(this.name);
    }

    public override equals(obj: unknown): boolean {
        if (obj === this) {
            return true;
        }

        if (!(obj instanceof AltLabelStructDecl)) {
            return false;
        }

        return this.name === obj.name;
    }
}
