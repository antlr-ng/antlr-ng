/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { type ErrorManager, type Issue, ToolListener } from "@antlr-ng/antlr-ng";

export class ErrorQueue extends ToolListener {
    public readonly infos: string[] = [];
    public readonly errors: Issue[] = [];
    public readonly warnings: Issue[] = [];
    public readonly all: Issue[] = [];

    public constructor(errorManager: ErrorManager) {
        super(errorManager);
    }

    public info(msg: string): void {
        this.infos.push(msg);
    }

    public error(msg: Issue): void {
        this.errors.push(msg);
        this.all.push(msg);
    }

    public warning(msg: Issue): void {
        this.warnings.push(msg);
        this.all.push(msg);
    }

    public errorToolMessage(msg: Issue): void {
        this.errors.push(msg);
        this.all.push(msg);
    }

    public size(): number {
        return this.all.length + this.infos.length;
    }

    public toString(rendered = false): string {
        if (!rendered) {
            return this.all.join("\n");
        }

        let buf = "";
        for (const m of this.all) {
            buf += m.toString() + "\n";
        }

        return buf;
    }
}
