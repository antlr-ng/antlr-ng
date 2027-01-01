/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/* eslint-disable jsdoc/require-param, jsdoc/require-returns */

import {
    ATNConfig, ATNState, AbstractPredicateTransition, ActionTransition, AtomTransition, BlockEndState, BlockStartState,
    DFAState, DecisionState, NotSetTransition, PlusBlockStartState, PlusLoopbackState, RangeTransition,
    RuleStartState, RuleStopState, RuleTransition, SetTransition, StarBlockStartState, StarLoopEntryState,
    StarLoopbackState, Token,
    type Transition
} from "antlr4ng";

import { Grammar } from "./Grammar.js";

/** The parameters for rendering the DOT description of a state machine. */
interface IDOTFromStateParameters {
    /** The state to start from. All states reachable from it are included. */
    startState: ATNState;

    /** Whether the state machine belongs to a lexer. Defaults to false. */
    isLexer?: boolean;

    /** The names of the rules, used to label rule transitions. Defaults to the rule names of the grammar. */
    ruleNames?: string[];
}

/** The parameters for rendering a DFA. */
interface IDfaRenderParameters {
    /** The name of the graph. */
    name: string;

    /** The direction of the graph layout. */
    rankdir: string;

    /** The states of the DFA. */
    states: ATNState[];

    /** The rendered edges of the DFA. */
    edges: string[];
}

/** The parameters for rendering a state. */
interface IStateRenderParameters {
    /** The label of the state. */
    label: string;

    /** The name of the state node. */
    name: string;

    /** The outgoing transitions of the state. */
    transitions: Transition[];
}

/** The parameters for rendering a rule stop state. */
interface IStopStateRenderParameters {
    /** The label of the state. */
    label: string;

    /** The name of the state node. */
    name: string;

    /** The index of the action executed in this state, or -1 if there is none. Defaults to -1. */
    actionIndex?: number;

    /** Whether to render the state as a box instead of a double circle. Defaults to false. */
    useBox?: boolean;
}

/** The parameters for rendering an edge. */
interface IEdgeRenderParameters {
    /** The name of the source state node. */
    src: string;

    /** The name of the target state node. */
    target: string;

    /** The label of the edge. */
    label: string;

    /** The arrowhead style of the edge. */
    arrowHead: string;

    /** The index of the transition in the source state, or -1 if the state has only one transition. */
    transitionIndex: number;
}

/** The parameters for rendering an epsilon edge. */
interface IEpsilonEdgeRenderParameters extends IEdgeRenderParameters {
    /** Whether the edge is a loopback edge. Defaults to false. */
    loopback?: boolean;
}

/** The DOT (part of graphviz) generation aspect. */
export class DOTGenerator {
    private arrowhead = "normal";
    private rankdir = "LR";
    private grammar: Grammar;

    public constructor(grammar: Grammar) {
        this.grammar = grammar;
    }

    /**
     * @returns A string containing a DOT description that, when displayed, will show the incoming state machine
     *          visually. All nodes reachable from startState will be included.
     */
    public getDOTFromState(parameters: IDOTFromStateParameters): string {
        const { startState, isLexer = false } = parameters;
        const ruleNames = parameters.ruleNames ?? Array.from(this.grammar.rules.keys());

        // The output DOT graph for visualization.
        const markedStates = new Set<ATNState>();

        const edges: string[] = [];

        const work: ATNState[] = [startState];
        while (true) {
            const s = work.shift();
            if (!s) {
                break;
            }

            if (markedStates.has(s)) {
                continue;
            }
            markedStates.add(s);

            // Don't go past end of rule node to the follow states.
            if (s instanceof RuleStopState) {
                continue;
            }

            // Make a DOT edge for each transition.
            for (let i = 0; i < s.transitions.length; ++i) {
                const edge = s.transitions[i];
                if (edge instanceof RuleTransition) {
                    // Don't jump to other rules, but display edge to follow node.
                    let label = "<" + ruleNames[edge.ruleIndex];
                    if ((edge.target as RuleStartState).isLeftRecursiveRule) {
                        label += `[${edge.precedence}]`;
                    }
                    label += ">";

                    edges.push(this.renderEdge({
                        src: `s${s.stateNumber}`,
                        transitionIndex: -1,
                        target: `s${edge.followState.stateNumber}`,
                        label,
                        arrowHead: this.arrowhead,
                    }));

                    work.push(edge.followState);

                    continue;
                }

                const src = `s${s.stateNumber}`;
                const target = `s${edge.target.stateNumber}`;
                const arrowHead = this.arrowhead;
                let transitionIndex = -1;
                if (s.transitions.length > 1) {
                    transitionIndex = i;
                }

                if (edge instanceof ActionTransition) {
                    edges.push(this.renderActionEdge({
                        src, target, label: this.getEdgeLabel(edge.toString()), arrowHead, transitionIndex,
                    }));
                } else if (edge instanceof AbstractPredicateTransition) {
                    edges.push(this.renderEdge({
                        src, transitionIndex, target, label: this.getEdgeLabel(edge.toString()), arrowHead,
                    }));
                } else if (edge.isEpsilon) {
                    let loopback = false;
                    if (edge.target instanceof PlusBlockStartState) {
                        loopback = s.equals((edge.target).loopBackState);
                    } else if (edge.target instanceof StarLoopEntryState) {
                        loopback = s.equals((edge.target).loopBackState);
                    }

                    edges.push(this.renderEpsilonEdge({
                        src,
                        label: this.getEdgeLabel(edge.toString()),
                        target,
                        arrowHead,
                        transitionIndex,
                        loopback,
                    }));
                } else if (edge instanceof AtomTransition) {
                    let label: string;
                    if (isLexer) {
                        if (edge.labelValue === Token.EOF) {
                            label = "EOF";
                        } else {
                            label = "'" + this.getEdgeLabel(String.fromCodePoint(edge.labelValue)) + "'";
                        }
                    } else {
                        label = this.grammar.getTokenDisplayName(edge.labelValue)!;
                    }

                    edges.push(this.renderEdge({ src, transitionIndex, target, label, arrowHead }));
                } else if (edge instanceof SetTransition) {
                    let label: string;
                    if (isLexer) {
                        label = edge.label.toString(true);
                    } else {
                        label = edge.label.toStringWithVocabulary(this.grammar.getVocabulary());
                    }

                    if (edge instanceof NotSetTransition) {
                        label = "~" + label;
                    }

                    edges.push(this.renderEdge({
                        src, transitionIndex, target, label: this.getEdgeLabel(label), arrowHead,
                    }));
                } else if (edge instanceof RangeTransition) {
                    let label: string;
                    if (isLexer) {
                        label = edge.toString();
                    } else {
                        label = edge.label.toStringWithVocabulary(this.grammar.getVocabulary());
                    }

                    edges.push(this.renderEdge({ src, transitionIndex, target, label, arrowHead }));
                } else {
                    edges.push(this.renderEdge({
                        src, transitionIndex, target, label: this.getEdgeLabel(edge.toString()), arrowHead,
                    }));
                }

                work.push(edge.target);
            }
        }

        const states: string[] = [];
        for (const s of markedStates) {
            if (!(s instanceof RuleStopState)) {
                continue;
            }

            states.push(this.renderStopState({ label: this.getStateLabel(s), name: `s${s.stateNumber}` }));
        }

        for (const s of markedStates) {
            if (s instanceof RuleStopState) {
                continue;
            }

            states.push(this.renderState({
                label: this.getStateLabel(s), name: `s${s.stateNumber}`, transitions: s.transitions,
            }));
        }

        return this.renderAtn(states, edges);
    }

    private getStateLabel(s: DFAState | ATNState): string {
        if (s instanceof DFAState) {
            let buf = `s${s.stateNumber}`;

            if (s.isAcceptState) {
                buf += `=>${s.prediction}`;
            }

            if (s.requiresFullContext) {
                buf += "^";
            }

            const alts = s.getAltSet();
            if (alts !== null) {
                buf += "\\n";
                // Separate alts.
                const altList = Array.from(alts);
                altList.sort();
                const configurations = s.configs;
                for (let altIndex = 0; altIndex < altList.length; altIndex++) {
                    const alt = altList[altIndex];
                    if (altIndex > 0) {
                        buf += "\\n";
                    }
                    buf += `alt${alt}:`;

                    // Get a list of configs for just this alt it will help us print better later.
                    const configsInAlt = new Array<ATNConfig>();
                    for (const c of configurations) {
                        if (c.alt !== alt) {
                            continue;
                        }

                        configsInAlt.push(c);
                    }

                    let n = 0;
                    for (let cIndex = 0; cIndex < configsInAlt.length; cIndex++) {
                        const c = configsInAlt[cIndex];
                        ++n;
                        buf += c.toString(null, false);
                        if ((cIndex + 1) < configsInAlt.length) {
                            buf += ", ";
                        }

                        if (n % 5 === 0 && (configsInAlt.length - cIndex) > 3) {
                            buf += "\\n";
                        }
                    }
                }
            }

            return buf;
        } else {
            let stateLabel = "";

            if (s instanceof BlockStartState) {
                stateLabel += "&rarr;\\n";
            } else if (s instanceof BlockEndState) {
                stateLabel += "&larr;\\n";
            }

            stateLabel += s.stateNumber.toString();
            if (s instanceof PlusBlockStartState || s instanceof PlusLoopbackState) {
                stateLabel += "+";
            } else if (s instanceof StarBlockStartState
                || s instanceof StarLoopEntryState
                || s instanceof StarLoopbackState) {
                stateLabel += "*";
            }

            if (s instanceof DecisionState && s.decision >= 0) {
                stateLabel += `\\nd=${s.decision}`;
            }

            return stateLabel;
        }
    }

    /**
     * Fixes edge strings so they print out in DOT properly.
     */
    private getEdgeLabel(label: string): string {
        label = label.replaceAll("\\", "\\\\");
        label = label.replaceAll('"', '\\"');
        label = label.replaceAll("\n", String.raw`\\\n`);
        label = label.replaceAll("\r", "");

        return label;
    }

    private renderAtn(states: string[], edges: string[]): string {
        const lines = [
            `digraph ATN {`,
            `rankdir=LR;`,
            ...states,
            ...edges,
            `}`,
        ];

        return lines.join("\n");
    }

    private renderDfa(parameters: IDfaRenderParameters): string {
        const { name, rankdir, states, edges } = parameters;
        const lines = [
            `digraph ${name} {`,
            `rankdir=${rankdir};`,
            ...states,
            ...edges,
            `}`,
        ];

        return lines.join("\n");
    }

    private renderState(parameters: IStateRenderParameters): string {
        const { label, name, transitions } = parameters;
        let result = `${name}[fontsize = 11, label="`;

        if (transitions.length > 1) {
            result += `{${label}|`;

            const transitionsWithIndex = transitions.map((t, i) => {
                return `<p${i}>`;
            });
            result += `{${transitionsWithIndex.join("|")}}}`;
        } else {
            result += label;
        }
        result += `"`;

        if (transitions.length > 1) {
            result += `, shape=record, fixedsize=false`;
        } else {
            result += `, shape=circle, fixedsize=true, width=.55`;
        }

        result += `, peripheries=1];`;

        return result;
    }

    private renderStopState(parameters: IStopStateRenderParameters): string {
        const { label, name, actionIndex = -1, useBox = false } = parameters;
        let result = `${name}[fontsize = 11, label="${label}`;

        if (actionIndex >= 0) {
            result += `\naction:${actionIndex}`;
        }
        result += `", `;

        if (useBox) {
            result += `shape=polygon,sides=4,peripheries=2,fixedsize=false`;
        } else {
            result += `shape=doublecircle, fixedsize=true, width=.6`;
        }
        result += `];`;

        return result;
    }

    private renderEdge(parameters: IEdgeRenderParameters): string {
        const { src, transitionIndex, target, label, arrowHead } = parameters;
        let result = src;

        if (transitionIndex >= 0) {
            result += `:p${transitionIndex}`;
        }

        result += ` -> ${target} [fontsize=11, fontname="Courier", arrowsize=.7, label = "${label}"`;

        if (arrowHead) {
            result += `, arrowhead = ${arrowHead}`;
        }

        result += "];";

        return result;
    }

    private renderActionEdge(parameters: IEdgeRenderParameters): string {
        const { src, target, label, arrowHead, transitionIndex } = parameters;
        let result = src;

        if (transitionIndex >= 0) {
            result += `:p${transitionIndex}`;
        }

        result += ` -> ${target} [fontsize=11, fontname="Courier", arrowsize=.7, label = "${label}"`;

        if (arrowHead) {
            result += `, arrowhead = ${arrowHead}`;
        }

        result += "];";

        return result;
    }

    private renderEpsilonEdge(parameters: IEpsilonEdgeRenderParameters): string {
        const { src, target, transitionIndex, loopback = false } = parameters;
        let result = src;

        if (transitionIndex >= 0) {
            result += `:p${transitionIndex}`;
        }

        result += ` -> ${target} [fontname="Times-Italic", label="&epsilon;"`;

        if (loopback) {
            result += ` -> , style="dashed"`;
        }

        result += "];";

        return result;
    }
};
