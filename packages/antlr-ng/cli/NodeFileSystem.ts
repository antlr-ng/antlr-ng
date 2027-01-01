/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import * as nodeFs from "fs";

import { normalizePath } from "../src/support/fs-helpers.js";
import type { IFileStats, IFileSystem } from "../src/support/MemoryFileSystem.js";

/** File system implementation which maps the tool's file operations to the physical file system. */
export class NodeFileSystem implements IFileSystem {
    public existsSync(fileName: string): boolean {
        return nodeFs.existsSync(NodeFileSystem.toHostPath(NodeFileSystem.toInternalPath(fileName)));
    }

    public readFileSync(fileName: string): string {
        return nodeFs.readFileSync(NodeFileSystem.toHostPath(NodeFileSystem.toInternalPath(fileName)), "utf8");
    }

    public writeFileSync(fileName: string, content: string): void {
        nodeFs.writeFileSync(NodeFileSystem.toHostPath(NodeFileSystem.toInternalPath(fileName)), content, "utf8");
    }

    public mkdirSync(fileName: string, options?: { recursive?: boolean }): void {
        nodeFs.mkdirSync(NodeFileSystem.toHostPath(NodeFileSystem.toInternalPath(fileName)),
            { recursive: options?.recursive ?? false });
    }

    public readdirSync(directory: string): string[] {
        return nodeFs.readdirSync(NodeFileSystem.toHostPath(NodeFileSystem.toInternalPath(directory)));
    }

    public statSync(fileName: string): IFileStats {
        return nodeFs.statSync(NodeFileSystem.toHostPath(NodeFileSystem.toInternalPath(fileName)));
    }

    public rmSync(fileName: string, options?: { recursive?: boolean; force?: boolean }): void {
        nodeFs.rmSync(NodeFileSystem.toHostPath(NodeFileSystem.toInternalPath(fileName)), options);
    }

    public realpathSync(fileName: string): string {
        return normalizePath(nodeFs.realpathSync(NodeFileSystem.toHostPath(NodeFileSystem.toInternalPath(fileName))));
    }

    /**
     * Maps the internal absolute path representation to a path of the host file system.
     *
     * @param fileName The internal file name.
     *
     * @returns The host file name.
     */
    private static toHostPath(fileName: string): string {
        return fileName.startsWith("/") && /^\/[a-zA-Z]:\//.test(fileName) ? fileName.substring(1) : fileName;
    }

    /**
     * Maps a file name to the internal absolute path representation. Relative paths are resolved against the real
     * working directory of the process.
     *
     * @param fileName The file name to map.
     *
     * @returns The internal absolute path.
     */
    private static toInternalPath(fileName: string): string {
        if (fileName.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(fileName) || fileName.startsWith("\\\\")) {
            return normalizePath(fileName);
        }

        return normalizePath(`${normalizePath(process.cwd())}/${fileName}`);
    }
}
