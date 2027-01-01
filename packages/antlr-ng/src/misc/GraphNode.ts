/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/** A node in a {@link Graph}. */
export class GraphNode {
    public payload: string;

    public edges: GraphNode[] = []; // points at which nodes?

    public constructor(payload: string) {
        this.payload = payload;
    }

    public addEdge(n: GraphNode): void {
        if (!this.edges.includes(n)) {
            this.edges.push(n);
        }
    }

    public toString(): string {
        return this.payload;
    }
}
