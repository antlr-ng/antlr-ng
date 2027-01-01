/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { normalizePath } from "./fs-helpers.js";

export interface IFileStats {
    isDirectory(): boolean;
    isFile(): boolean;
    isSymbolicLink(): boolean;
}

/** Minimal synchronous file system API required by the tool. */
export interface IFileSystem {
    existsSync(fileName: string): boolean;
    readFileSync(fileName: string, encoding?: string): string;
    writeFileSync(fileName: string, content: string, options?: { encoding?: string }): void;
    mkdirSync(fileName: string, options?: { recursive?: boolean }): void;
    readdirSync(directory: string, options?: string | { encoding?: string }): string[];
    statSync(fileName: string): IFileStats;
    rmSync(fileName: string, options?: { recursive?: boolean; force?: boolean }): void;
    realpathSync(fileName: string, options?: string | { encoding?: string }): string;
}

/** In-memory file system used where no physical file system is available (browser, tests, virtual runs). */
export class MemoryFileSystem implements IFileSystem {
    private readonly files = new Map<string, string>();
    private readonly directories = new Set<string>(["/"]);

    public existsSync(fileName: string): boolean {
        const path = normalizePath(fileName);

        return this.files.has(path) || this.directories.has(path);
    }

    public readFileSync(fileName: string): string {
        const path = normalizePath(fileName);
        const content = this.files.get(path);
        if (content === undefined) {
            throw new Error(`ENOENT: no such file or directory, open '${fileName}'`);
        }

        return content;
    }

    public writeFileSync(fileName: string, content: string): void {
        const path = normalizePath(fileName);
        if (this.directories.has(path)) {
            throw new Error(`EISDIR: illegal operation on a directory, open '${fileName}'`);
        }

        this.addParentDirectories(path);
        this.files.set(path, content);
    }

    public mkdirSync(fileName: string, options?: { recursive?: boolean }): void {
        const path = normalizePath(fileName);
        if (this.files.has(path)) {
            throw new Error(`EEXIST: file already exists, mkdir '${fileName}'`);
        }

        if (options?.recursive) {
            this.addParentDirectories(path);
        } else {
            const parent = path.substring(0, path.lastIndexOf("/")) || "/";
            if (this.files.has(parent)) {
                throw new Error(`ENOTDIR: not a directory, mkdir '${fileName}'`);
            }
        }

        this.directories.add(path);
    }

    public readdirSync(directory: string): string[] {
        const path = normalizePath(directory);
        if (!this.existsSync(path)) {
            throw new Error(`ENOENT: no such file or directory, scandir '${directory}'`);
        }

        if (this.files.has(path)) {
            throw new Error(`ENOTDIR: not a directory, scandir '${directory}'`);
        }

        const prefix = path === "/" ? "/" : `${path}/`;
        const entries = new Set<string>();
        for (const filePath of this.files.keys()) {
            if (filePath.startsWith(prefix)) {
                entries.add(filePath.substring(prefix.length).split("/")[0]);
            }
        }

        for (const directoryPath of this.directories) {
            if (directoryPath !== path && directoryPath.startsWith(prefix)) {
                entries.add(directoryPath.substring(prefix.length).split("/")[0]);
            }
        }

        return [...entries].sort();
    }

    public statSync(fileName: string): IFileStats {
        const path = normalizePath(fileName);
        const isFile = this.files.has(path);
        const isDirectory = this.directories.has(path);
        if (!isFile && !isDirectory) {
            throw new Error(`ENOENT: no such file or directory, stat '${fileName}'`);
        }

        return {
            isDirectory: () => {
                return isDirectory;
            },
            isFile: () => {
                return isFile;
            },
            isSymbolicLink: () => {
                return false;
            },
        };
    }

    public rmSync(fileName: string, options?: { recursive?: boolean; force?: boolean }): void {
        const path = normalizePath(fileName);
        if (options?.recursive) {
            const prefix = path === "/" ? "/" : `${path}/`;
            for (const filePath of [...this.files.keys()]) {
                if (filePath === path || filePath.startsWith(prefix)) {
                    this.files.delete(filePath);
                }
            }

            for (const directoryPath of [...this.directories]) {
                if (directoryPath === path || directoryPath.startsWith(prefix)) {
                    this.directories.delete(directoryPath);
                }
            }
        } else {
            this.files.delete(path);
            this.directories.delete(path);
        }
    }

    public realpathSync(fileName: string): string {
        const path = normalizePath(fileName);
        if (!this.existsSync(path)) {
            throw new Error(`ENOENT: no such file or directory, realpath '${fileName}'`);
        }

        return path;
    }

    private addParentDirectories(path: string): void {
        const segments = path.split("/");
        segments.pop();
        let current = "";
        for (const segment of segments) {
            if (segment.length === 0) {
                continue;
            }

            current += `/${segment}`;
            if (this.files.has(current)) {
                throw new Error(`ENOTDIR: not a directory, open '${path}'`);
            }

            this.directories.add(current);
        }
    }
}
