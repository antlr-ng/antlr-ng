/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { MemoryFileSystem } from "../../src/support/MemoryFileSystem.js";

/** Shared in-memory file system for tests which write grammar and output files. */
export const fileSystem = new MemoryFileSystem();
