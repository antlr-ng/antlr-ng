/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

import { describe, expect, it } from "vitest";

import { copyFolderToMemFs } from "../../cli/node-fs-helpers.js";
import { MemoryFileSystem } from "../../src/support/MemoryFileSystem.js";

/**
 * Recursively lists the files in a folder of a file system.
 *
 * @param fs The file system to read.
 * @param directory The folder to list.
 * @param prefix The path prefix for the returned keys.
 *
 * @returns The file content per path relative to the folder.
 */
const listFiles = (fs: MemoryFileSystem, directory: string,
    prefix = ""): Record<string, string> => {
    const result: Record<string, string> = {};
    for (const name of fs.readdirSync(directory)) {
        const path = `${directory}/${name}`;
        const key = prefix ? `${prefix}/${name}` : name;
        if (fs.statSync(path).isDirectory()) {
            Object.assign(result, listFiles(fs, path, key));
        } else {
            result[key] = fs.readFileSync(path);
        }
    }

    return result;
};

/**
 * Creates a source folder `src` (with `L.g4` and `sub/S.g4`) and a folder `other` (with `O.g4`) in a new temporary
 * folder, lets the test add links and removes the folder afterwards.
 *
 * @param test The test to run. It gets the temporary folder and a function that copies `src` to the same path in a
 *             fresh virtual file system and returns the copied files relative to `src`.
 */
const withFolder = (test: (dir: string, copy: (recursive: boolean, filter?: RegExp) => Record<string, string>) => void):
    void => {
    const dir = realpathSync(mkdtempSync(tmpdir() + "/AntlrCopyFolder-"));
    try {
        mkdirSync(dir + "/src/sub", { recursive: true });
        mkdirSync(dir + "/other");
        writeFileSync(dir + "/src/L.g4", "lexer grammar L;\n");
        writeFileSync(dir + "/src/sub/S.g4", "lexer grammar S;\n");
        writeFileSync(dir + "/other/O.g4", "lexer grammar O;\n");

        test(dir, (recursive: boolean, filter?: RegExp) => {
            const target = new MemoryFileSystem();
            target.mkdirSync(dir + "/src", { recursive: true });
            copyFolderToMemFs(target, dir + "/src", dir + "/src", recursive, filter);

            return listFiles(target, dir + "/src");
        });
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
};

describe("MemoryFileSystem", () => {
    it("normalizes absolute paths and creates parent directories implicitly", () => {
        const fs = new MemoryFileSystem();
        fs.writeFileSync("/a/b/../b/./c.txt", "content");

        expect(fs.readFileSync("/a/./b/c.txt")).toBe("content");
        expect(fs.existsSync("/a/b")).toBe(true);
        expect(fs.readdirSync("/a")).toEqual(["b"]);
        expect(fs.statSync("/a/b").isDirectory()).toBe(true);
        expect(fs.statSync("/a/b/c.txt").isFile()).toBe(true);
    });

    it("reports missing files and rejects paths below a file", () => {
        const fs = new MemoryFileSystem();
        expect(() => { return fs.readFileSync("/missing.txt"); }).toThrow("ENOENT");

        fs.writeFileSync("/file", "content");
        expect(() => { fs.writeFileSync("/file/out.txt", "x"); }).toThrow("ENOTDIR");
        expect(() => { fs.mkdirSync("/file/out", { recursive: true }); }).toThrow("ENOTDIR");
    });

    it("removes files and folders recursively", () => {
        const fs = new MemoryFileSystem();
        fs.writeFileSync("/a/b/c.txt", "content");
        fs.writeFileSync("/a/d.txt", "other");

        fs.rmSync("/a/b", { recursive: true });
        expect(fs.existsSync("/a/b/c.txt")).toBe(false);
        expect(fs.existsSync("/a/d.txt")).toBe(true);

        fs.rmSync("/a", { recursive: true, force: true });
        expect(fs.existsSync("/a")).toBe(false);
        expect(fs.readdirSync("/")).toEqual([]);
    });
});

describe("copyFolderToMemFs", () => {
    it("skips folders and links to folders when not recursive", () => {
        withFolder((dir, copy) => {
            symlinkSync(dir + "/other", dir + "/src/linked");

            expect(copy(false)).toEqual({ "L.g4": "lexer grammar L;\n" });
        });
    });

    it("follows links to folders when recursive", () => {
        withFolder((dir, copy) => {
            symlinkSync(dir + "/other", dir + "/src/linked");

            expect(copy(true)).toEqual({
                "L.g4": "lexer grammar L;\n",
                "sub/S.g4": "lexer grammar S;\n",
                "linked/O.g4": "lexer grammar O;\n",
            });
        });
    });

    it("copies links to files as files", () => {
        withFolder((dir, copy) => {
            symlinkSync(dir + "/other/O.g4", dir + "/src/O.g4");
            symlinkSync("L.g4", dir + "/src/Alias.g4");

            expect(copy(false, /\.g4$/)).toEqual({
                "L.g4": "lexer grammar L;\n",
                "O.g4": "lexer grammar O;\n",
                "Alias.g4": "lexer grammar L;\n",
            });
        });
    });

    it("skips links that cannot be resolved", () => {
        withFolder((dir, copy) => {
            symlinkSync(dir + "/missing", dir + "/src/dangling.g4");
            symlinkSync("loop.g4", dir + "/src/loop.g4");

            expect(copy(false)).toEqual({ "L.g4": "lexer grammar L;\n" });
            expect(copy(true)).toEqual({ "L.g4": "lexer grammar L;\n", "sub/S.g4": "lexer grammar S;\n" });
        });
    });

    it("does not follow links to the folder itself or its parents", () => {
        withFolder((dir, copy) => {
            symlinkSync(".", dir + "/src/self");
            symlinkSync("..", dir + "/src/sub/parent");
            symlinkSync(dir, dir + "/src/sub/root");

            // The link to the temporary folder is followed, but not its folder `src`, which is being copied already.
            expect(copy(true)).toEqual({
                "L.g4": "lexer grammar L;\n",
                "sub/S.g4": "lexer grammar S;\n",
                "sub/root/other/O.g4": "lexer grammar O;\n",
            });
        });
    });
});
