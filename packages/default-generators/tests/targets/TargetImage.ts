/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The registry repository, which holds the container images of the target tests. */
export const targetImageRepository = "ghcr.io/antlr-ng/antlr-ng-target-tests";

/**
 * Computes the image name of a target. The tag consists of the target folder and a hash of the files in the folder,
 * so a changed container definition results in a new image.
 *
 * @param folder The folder of the target (a sub folder of tests/targets).
 * @param folderPath The full path of the target folder.
 *
 * @returns The full image name, including the tag.
 */
export const getTargetImageName = (folder: string, folderPath: string): string => {
    const hash = createHash("sha256");
    for (const file of readdirSync(folderPath).sort()) {
        hash.update(file);
        hash.update(readFileSync(join(folderPath, file)));
    }

    return `${targetImageRepository}:${folder}-${hash.digest("hex").substring(0, 12)}`;
};
