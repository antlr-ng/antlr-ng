/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

/**
 * Converts a file name into an absolute, normalized, slash-separated path. All file systems used by the tool work
 * with such paths internally.
 *
 * @param fileName The file name to normalize.
 *
 * @returns The normalized absolute path.
 */
export const normalizePath = (fileName: string): string => {
    let path = fileName.replaceAll("\\", "/");
    let prefix = "";
    if (path.startsWith("//") && !path.startsWith("///")) {
        prefix = "//";
        path = path.substring(2);
    }

    if (/^[a-zA-Z]:\//.test(path)) {
        path = `/${path}`;
    }

    if (!path.startsWith("/")) {
        path = `/${path}`;
    }

    const segments: string[] = [];
    for (const segment of path.split("/")) {
        if (segment.length === 0 || segment === ".") {
            continue;
        }

        if (segment === "..") {
            segments.pop();
            continue;
        }

        segments.push(segment);
    }

    return `${prefix}/${segments.join("/")}`;
};

export const basename = (path: string, ext?: string): string => {
    const parts = path.split(/[\\/]/);
    const base = parts[parts.length - 1];
    const index = ext ? base.lastIndexOf("." + ext) : -1;

    return index === -1 ? base : base.substring(0, index);
};

export const dirname = (path: string): string => {
    const parts = path.split(/[\\/]/);
    if (parts.length === 1) {
        return ".";
    }

    return parts.slice(0, parts.length - 1).join("/");
};

/**
 * Matches the root of an absolute path: a drive (`C:/`), a UNC share (`//server/share/`), a bare UNC prefix (`//`)
 * or a single slash.
 */
const rootPattern = /^(?:[a-zA-Z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+(?:[\\/]|$)|[\\/]{2}|[\\/])/;

/**
 * Joins a path to a base folder and removes `.` and `..` segments. The result uses `/` as separator, backslashes
 * are accepted in the input. Unlike `path.resolve` this does not depend on the current working directory or on
 * `node:path`, so it works the same with any file system, also in a browser.
 *
 * @param base The folder the path is relative to. Ignored if `path` is absolute.
 * @param path The path to resolve.
 *
 * @returns The normalized path. `..` segments that would go above the root of an absolute path are dropped.
 */
export const resolvePath = (base: string, path: string): string => {
    const full = rootPattern.test(path) ? path : `${base}/${path}`;
    const root = rootPattern.exec(full)?.[0] ?? "";

    const segments: string[] = [];
    for (const segment of full.substring(root.length).split(/[\\/]/)) {
        if (segment === "" || segment === ".") {
            continue;
        }

        if (segment === "..") {
            if (segments.length > 0 && segments[segments.length - 1] !== "..") {
                segments.pop();
            } else if (root === "") {
                segments.push(segment);
            }
        } else {
            segments.push(segment);
        }
    }

    let normalizedRoot = root.replaceAll("\\", "/");
    if (/^\/\/[^/]+\/[^/]+/.test(normalizedRoot)) {
        // A UNC share is separated from the following segments like a folder.
        normalizedRoot = normalizedRoot.replace(/\/$/, "");
        if (segments.length > 0) {
            normalizedRoot += "/";
        }
    }
    const result = normalizedRoot + segments.join("/");

    return result === "" ? "." : result;
};

/**
 * Generates a random file name with the given prefix and length.
 *
 * @param prefix A string to use as the prefix of the result file name.
 * @param length The length of the random part of the file name.
 *
 * @returns A random file name.
 */
export const generateRandomFilename = (prefix: string, length = 8): string => {
    // Characters allowed in file names across platforms.
    const validChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

    let randomChars = "";
    for (let i = 0; i < length; i++) {
        const randomIndex = Math.floor(Math.random() * validChars.length);
        randomChars += validChars[randomIndex];
    }

    return `${prefix}${randomChars}`;
};
