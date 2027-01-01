/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

// Prints the image name of the given target, e.g. for the workflow which publishes the images.

import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { getTargetImageName } from "./TargetImage.js";

const targetsFolder = fileURLToPath(new URL(".", import.meta.url));
if (process.argv.length < 3) {
    throw new Error("Usage: printImageName.ts <target folder>");
}

const folder = process.argv[2];
process.stdout.write(getTargetImageName(folder, join(targetsFolder, folder)) + "\n");
