/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import * as nodeFs from "fs";
import { resolve } from "node:path";

import type { IFs } from "memfs";

import { Constants } from "../src/Constants.js";
import { CharSupport } from "../src/misc/CharSupport.js";
import { dirname, resolvePath } from "../src/support/fs-helpers.js";
import { findGrammarImports, type IGrammarImport } from "../src/support/grammar-imports.js";

/** A directory entry as returned by memfs' `readdirSync` with `withFileTypes`. */
type IDirent = InstanceType<IFs["Dirent"]>;

/**
 * Determines the status of a file in the physical file system, following symbolic links.
 *
 * @param path The path of the file.
 *
 * @returns The status of the file or `undefined` if it cannot be determined (e.g. a dangling link or a link cycle).
 */
const statOrUndefined = (path: string): nodeFs.Stats | undefined => {
    try {
        return nodeFs.statSync(path);
    } catch {
        return undefined;
    }
};

/**
 * Copies the entire folder from the physical file system to the virtual one.
 *
 * Symbolic links are followed: a link to a file is copied as a file, a link to a folder is handled like a folder.
 * Links that cannot be resolved are skipped. In recursive mode a folder that is already being copied (a link to
 * the folder itself or to one of its parents) is skipped, to avoid endless recursion.
 *
 * @param fs The target file system.
 * @param source The source folder in the physical file system.
 * @param target The target folder in the virtual file system.
 * @param recursive If true, the copy operation is done recursively.
 * @param filter An optional filter to apply to the file names to copy.
 */
export const copyFolderToMemFs = (fs: IFs, source: string, target: string, recursive: boolean, filter?: RegExp) => {
    copyFolder(fs, source, target, recursive, new Set<string>(), filter);
};

/**
 * Implements `copyFolderToMemFs`.
 *
 * @param fs The target file system.
 * @param source The source folder in the physical file system.
 * @param target The target folder in the virtual file system.
 * @param recursive If true, the copy operation is done recursively.
 * @param ancestors The real paths of the folders being copied, from the top level folder to the parent of `source`.
 * @param filter An optional filter to apply to the file names to copy.
 */
const copyFolder = (fs: IFs, source: string, target: string, recursive: boolean, ancestors: Set<string>,
    filter?: RegExp): void => {
    const realSource = nodeFs.realpathSync(source);
    ancestors.add(realSource);

    const dir = nodeFs.opendirSync(source);
    let entry: nodeFs.Dirent | null;
    while ((entry = dir.readSync()) !== null) {
        if (entry.name.startsWith(".")) {
            continue;
        }

        const sourcePath = source + "/" + entry.name;
        const targetPath = target + "/" + entry.name;
        let isDirectory = entry.isDirectory();
        if (entry.isSymbolicLink()) {
            const stats = statOrUndefined(sourcePath);
            if (!stats) {
                continue;
            }

            isDirectory = stats.isDirectory();
        }

        if (isDirectory) {
            if (!recursive || ancestors.has(nodeFs.realpathSync(sourcePath))) {
                continue;
            }

            fs.mkdirSync(targetPath);
            copyFolder(fs, sourcePath, targetPath, true, ancestors, filter);
        } else {
            if (filter && !filter.test(entry.name)) {
                continue;
            }

            fs.writeFileSync(targetPath, nodeFs.readFileSync(sourcePath));
        }
    }
    dir.closeSync();
    ancestors.delete(realSource);
};

/**
 * Copies the entire folder from the virtual filesystem to physical file one.
 *
 * @param fs The source file system.
 * @param source The source folder in the physical file system.
 * @param target The target folder in the virtual file system.
 * @param recursive If true, the copy operation is done recursively.
 * @param filter An optional filter to apply to the file names to copy.
 */
export const copyFolderFromMemFs = (fs: IFs, source: string, target: string, recursive: boolean, filter?: RegExp) => {
    const entries = fs.readdirSync(source, { withFileTypes: true, encoding: "utf-8" }) as IDirent[];
    for (const entry of entries) {
        const name = entry.name.toString();
        if (name.startsWith(".")) {
            continue;
        }

        const sourcePath = source + "/" + name;
        const targetPath = target + "/" + name;
        if (entry.isDirectory()) {
            if (!recursive) {
                continue;
            }

            nodeFs.mkdirSync(targetPath);
            copyFolderFromMemFs(fs, sourcePath, targetPath, recursive, filter);
        } else {
            if (filter && !filter.test(name)) {
                continue;
            }

            nodeFs.writeFileSync(targetPath, fs.readFileSync(sourcePath));
        }
    }
};

/**
 * Determines the file of an imported grammar in the physical file system, the same way the tool does: a path is
 * relative to the importing grammar, a name is searched for in the current directory, the folder of the importing
 * grammar and the lib folder.
 *
 * @param grammarFile The path of the importing grammar.
 * @param grammarImport The import.
 * @param lib The lib folder, if any.
 *
 * @returns The path of the imported grammar file, or undefined if there is no such file.
 */
const findImportedFile = (grammarFile: string, grammarImport: IGrammarImport, lib?: string): string | undefined => {
    const isFile = (fileName: string): boolean => {
        return nodeFs.statSync(fileName, { throwIfNoEntry: false })?.isFile() ?? false;
    };

    if (grammarImport.isPath) {
        // Invalid or empty literals are left to the tool, which reports them.
        const path = CharSupport.getStringFromGrammarStringLiteral(grammarImport.text);
        if (!path) {
            return undefined;
        }

        const fileName = resolvePath(dirname(grammarFile), path);

        return isFile(fileName) ? fileName : undefined;
    }

    for (const extension of Constants.AllGrammarExtensions) {
        const name = grammarImport.text + extension;
        for (const candidate of [name, dirname(grammarFile) + "/" + name, lib ? lib + "/" + name : undefined]) {
            if (candidate && isFile(candidate)) {
                return candidate;
            }
        }
    }

    return undefined;
};

/**
 * Copies the grammar files that a grammar imports from the physical file system to the virtual one, and recursively
 * the files these import. Imports by path can be anywhere, and grammars imported by name can import other grammars
 * by path, so the files can be outside the folders that are copied for the grammar itself.
 *
 * Each file is copied once, to its real path (without symbolic links), and its imports are resolved from there, as the
 * tool does. An import through a symbolic link becomes a symbolic link to that copy, so the tool sees the same file
 * under both paths.
 *
 * Imports that cannot be found are skipped. The tool reports them when it processes the grammar.
 *
 * @param fs The target file system.
 * @param grammarFile The path of the grammar file in the physical file system (the same path is used in the virtual
 *                    file system).
 * @param lib The lib folder, if any.
 * @param visited The real paths of the files handled so far.
 */
export const copyImportedGrammarsToMemFs = (fs: IFs, grammarFile: string, lib?: string,
    visited = new Set<string>()): void => {
    if (!nodeFs.existsSync(grammarFile)) {
        return;
    }

    visited.add(nodeFs.realpathSync(grammarFile));
    for (const grammarImport of findGrammarImports(nodeFs.readFileSync(grammarFile, "utf-8"))) {
        const fileName = findImportedFile(grammarFile, grammarImport, lib);
        if (!fileName) {
            continue;
        }

        const realPath = nodeFs.realpathSync(fileName);

        // Compare the paths in native form: `realpathSync` returns native separators, while `resolvePath` normalizes
        // them to `/`. Without this, no import equals its real path on Windows, so every import looked like an alias
        // and got a symbolic link to itself, which failed with ELOOP when the file was written.
        const isAlias = resolve(fileName) !== realPath;
        if (isAlias) {
            // The folder copies of the CLI may already contain the alias as a separate file.
            fs.mkdirSync(dirname(fileName), { recursive: true });
            if (fs.lstatSync(fileName, { throwIfNoEntry: false })?.isSymbolicLink() !== true) {
                fs.rmSync(fileName, { force: true });
                fs.symlinkSync(realPath, fileName);
            }
        }

        if (!visited.has(realPath)) {
            fs.mkdirSync(dirname(realPath), { recursive: true });
            fs.writeFileSync(realPath, nodeFs.readFileSync(realPath));
            copyImportedGrammarsToMemFs(fs, realPath, lib, visited);
        }
    }
};
