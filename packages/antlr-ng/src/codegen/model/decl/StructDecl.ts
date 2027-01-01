/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { HashSet, OrderedHashSet } from "antlr4ng";

import type { IAttribute } from "../../../tool/IAttribute.js";
import type { Rule } from "../../../tool/Rule.js";
import type { IOutputModelFactory } from "../../IOutputModelFactory.js";
import type { DispatchMethod } from "../DispatchMethod.js";
import { ListenerDispatchMethod } from "../ListenerDispatchMethod.js";
import type { OutputModelObject } from "../OutputModelObject.js";
import { VisitorDispatchMethod } from "../VisitorDispatchMethod.js";
import { AttributeDecl } from "./AttributeDecl.js";
import { ContextGetterDecl } from "./ContextGetterDecl.js";
import { Decl } from "./Decl.js";
import { RuleContextDecl } from "./RuleContextDecl.js";
import { RuleContextListDecl } from "./RuleContextListDecl.js";
import { TokenDecl } from "./TokenDecl.js";
import { TokenListDecl } from "./TokenListDecl.js";
import { TokenTypeDecl } from "./TokenTypeDecl.js";

/** The parameters of the {@link StructDecl} constructor. */
export interface IStructDeclParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The rule for which the structure is created. */
    r: Rule;

    /** Whether to add listener dispatch methods. */
    generateListener: boolean;

    /** Whether to add visitor dispatch methods. */
    generateVisitor: boolean;

    /** The name of the structure (default: the context struct name of the rule). */
    name?: string;
}

/**
 * This object models the structure holding all of the parameters,
 *  return values, local variables, and labels associated with a rule.
 */
export class StructDecl extends Decl {
    public derivedFromName: string; // rule name or label name
    public provideCopyFrom = false;

    // Track these separately; Go target needs to generate getters/setters
    // Do not make them templates; we only need the Decl object not the ST
    // built from it. Avoids adding args to StructDecl template
    public readonly tokenDecls = new OrderedHashSet<Decl>();
    public readonly tokenTypeDecls = new OrderedHashSet<Decl>();
    public readonly tokenListDecls = new OrderedHashSet<Decl>();
    public readonly ruleContextDecls = new OrderedHashSet<Decl>();
    public readonly ruleContextListDecls = new OrderedHashSet<Decl>();
    public readonly attributeDecls = new HashSet<Decl>();

    public readonly dispatchMethods: DispatchMethod[] = [];

    public readonly attrs = new OrderedHashSet<Decl>();

    public readonly getters = new OrderedHashSet<Decl>();

    public ctorAttrs: AttributeDecl[] = [];

    public readonly interfaces: OutputModelObject[] = [];

    public readonly extensionMembers: OutputModelObject[] = [];

    /** Used to generate method signatures in Go target interfaces */
    public readonly signatures = new OrderedHashSet<Decl>();

    protected readonly generateListener: boolean;
    protected readonly generateVisitor: boolean;

    public constructor(parameters: IStructDeclParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, r: Rule, generateListener: boolean, generateVisitor: boolean,
        name?: string);
    public constructor(...args: [IStructDeclParameters] | [IOutputModelFactory, Rule, boolean, boolean, string?]) {
        const parameters = args.length === 1
            ? args[0]
            : { factory: args[0], r: args[1], generateListener: args[2], generateVisitor: args[3], name: args[4] };
        const { factory, r, generateListener, generateVisitor } = parameters;
        let { name } = parameters;
        if (!name) {
            const generator = factory.getGenerator()!.targetGenerator;
            name = generator.getRuleFunctionContextStructName(r);
        }

        super({ factory, name });
        this.generateListener = generateListener;
        this.generateVisitor = generateVisitor;
        this.derivedFromName = r.name;
        this.provideCopyFrom = r.hasAltSpecificContexts();

        this.addDispatchMethods(r);
    }

    public addDispatchMethods(r: Rule): void {
        if (!r.hasAltSpecificContexts()) {
            // No enter/exit for this ruleContext if rule has labels.
            if (this.generateListener) {
                this.dispatchMethods.push(new ListenerDispatchMethod(this.factory!, true));
                this.dispatchMethods.push(new ListenerDispatchMethod(this.factory!, false));
            }

            if (this.generateVisitor) {
                this.dispatchMethods.push(new VisitorDispatchMethod(this.factory));
            }
        }
    }

    public addDecl(a: Decl | IAttribute): void {
        if (a instanceof Decl) {
            a.ctx = this;

            if (a instanceof ContextGetterDecl) {
                this.getters.add(a);
                this.signatures.add(a.getSignatureDecl());
            } else {
                this.attrs.add(a);
            }

            // add to specific "lists"
            if (a instanceof TokenTypeDecl) {
                this.tokenTypeDecls.add(a);
            } else if (a instanceof TokenListDecl) {
                this.tokenListDecls.add(a);
            } else if (a instanceof TokenDecl) {
                this.tokenDecls.add(a);
            } else if (a instanceof RuleContextListDecl) {
                this.ruleContextListDecls.add(a);
            } else if (a instanceof RuleContextDecl) {
                this.ruleContextDecls.add(a);
            } else if (a instanceof AttributeDecl) {
                this.attributeDecls.add(a);
            }
        } else {
            this.addDecl(new AttributeDecl(this.factory!, a));
        }
    }

    public addDecls(attrList: IAttribute[]): void {
        for (const a of attrList) {
            this.addDecl(a);
        }
    }

    public isEmpty(): boolean {
        return this.attrs.size === 0;
    }

}
