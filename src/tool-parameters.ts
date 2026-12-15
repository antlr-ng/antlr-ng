/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

export { fileSystem, useFileSystem } from "./support/fs-helpers.js";

/**
 * @deprecated Use config files instead.
 *
 * This is the legacy interface for the tool parameters. It is still supported for backward compatibility.
 */
export interface IToolParameters {
    /** The path to a config file. When given, none of the other values is used. */
    config?: string;

    grammarFiles: string[];

    define?: Record<string, string>,

    outputDirectory: string,
    lib?: string,
    atn?: boolean,
    encoding?: string,
    longMessages?: boolean;
    generateListener?: boolean,
    generateVisitor?: boolean,
    package?: string,
    generateDependencies?: boolean,
    warningsAreErrors?: boolean,
    forceAtn?: boolean,
    log?: boolean,
    exactOutputDir?: boolean,
}
