/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { Rule } from "../../tool/Rule.js";
import { IOutputModelFactory } from "../IOutputModelFactory.js";
import { Action } from "./Action.js";
import { OutputModelObject } from "./OutputModelObject.js";

/** The parameters of the {@link RuleActionFunction} constructor. */
export interface IRuleActionFunctionParameters {
    /** The factory that creates the output model objects. */
    factory: IOutputModelFactory;

    /** The rule whose actions are collected. */
    r: Rule;

    /** The context type of the rule. */
    ctxType: string;
}

export class RuleActionFunction extends OutputModelObject {
    public readonly name: string;
    public readonly escapedName: string;
    public readonly ctxType: string;
    public readonly ruleIndex: number;

    /** Map actionIndex to Action */
    public readonly actions = new Map<number, Action>();

    public constructor(parameters: IRuleActionFunctionParameters);

    /** @deprecated Use the overload taking a single parameter object instead. */
    public constructor(factory: IOutputModelFactory, r: Rule, ctxType: string);
    public constructor(...args: [IRuleActionFunctionParameters] | [IOutputModelFactory, Rule, string]) {
        const { factory, r, ctxType } = args.length === 1
            ? args[0]
            : { factory: args[0], r: args[1], ctxType: args[2] };
        super(factory);
        this.name = r.name;
        this.escapedName = factory.getGenerator()!.targetGenerator.escapeIfNeeded(this.name);
        this.ruleIndex = r.index;
        this.ctxType = ctxType;
    }

}
