#!/usr/bin/env node

/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { NodeFileSystem } from "./NodeFileSystem.js";
import { parseToolParameters } from "./legacy-parameters.js";
import { Tool } from "../src/Tool.js";
import { type IToolConfiguration } from "../src/config/config.js";
import { createLegacyConfiguration } from "./legacy-configuration.js";

/** Load arguments and perpare the tool configuration. */
const parameters = parseToolParameters(process.argv.slice(2));
let configuration: IToolConfiguration;

if (parameters.config) {
    // import() takes a URL and resolves a relative specifier against this module, not the working directory.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const { default: config } = await import(pathToFileURL(resolve(parameters.config)).href);
    configuration = config as IToolConfiguration;
} else {
    try {
        configuration = await createLegacyConfiguration(parameters);
    } catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
    }
}

// The tool uses absolute paths internally. Resolve all configuration paths against the real working directory.
configuration.grammarFiles = configuration.grammarFiles.map((grammarFile) => {
    return resolve(grammarFile);
});
configuration.lib = resolve(configuration.lib);
configuration.generationOptions.outputDirectory = resolve(configuration.generationOptions.outputDirectory);

const tool = new Tool(new NodeFileSystem());
const success = tool.generate(configuration);

if (!success) {
    process.exit(1);
}

process.exit(0);
