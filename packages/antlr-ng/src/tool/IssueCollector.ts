/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { Issue } from "./Issue.js";
import { ToolListener } from "./ToolListener.js";

/** Collects all issues of an analysis run. */
export class IssueCollector extends ToolListener {
    public readonly issues: Issue[] = [];
    public errors = 0;

    public override info(_msg: string): void {
        // Analysis callers consume the returned issues and don't need informational messages.
    }

    public override error(issue: Issue): void {
        this.errors++;
        this.issues.push(issue);
    }

    public override warning(issue: Issue): void {
        this.issues.push(issue);
    }
}
