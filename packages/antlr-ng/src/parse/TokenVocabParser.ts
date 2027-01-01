/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { Token } from "antlr4ng";

import { Constants } from "../Constants.js";
import { basename, dirname } from "../support/fs-helpers.js";
import type { IFileSystem } from "../support/MemoryFileSystem.js";
import { IssueCode } from "../tool/Issues.js";
import type { IGrammar } from "../types.js";

/** The parameters of the {@link TokenVocabParser} constructor. */
export interface ITokenVocabParserParameters {
    /** The grammar that imports the token vocabulary. */
    g: IGrammar;

    /** The output directory, which is searched for the vocab file if it is not found in the lib directory. */
    outputDirectory: string;

    /** The lib directory, which is searched first for the vocab file. Defaults to the current directory. */
    libDirectory?: string;
}

const linePattern = /\s*(?<tokenID>\w+|'(\\'|[^'])*')\s*=\s*(?<tokenTypeS>\d*)/;

export class TokenVocabParser {
    /**
     * The path of the vocab file, if it was found in the grammar's folder. Code generation copies it to the output
     * directory.
     */
    public sourceVocabFile?: string;

    protected readonly g: IGrammar;

    private readonly fileSystem: IFileSystem;
    private readonly outputDirectory: string;
    private readonly libDirectory?: string;

    public constructor({ g, outputDirectory, libDirectory }: ITokenVocabParserParameters) {
        this.g = g;
        this.outputDirectory = outputDirectory;
        this.libDirectory = libDirectory;
        this.fileSystem = g.tool.fileSystem;
    }

    /**
     * Loads a vocab file `<vocabName>.tokens` and return mapping.
     *
     * @returns A map of token names to token types.
     */
    public load(): Map<string, number> {
        const tokens = new Map<string, number>();
        let maxTokenType = -1;
        const tool = this.g.tool;
        const vocabName = this.g.getOptionString("tokenVocab");

        const content = this.getImportedVocabFile();
        const lines = content.split("\n");

        let lineNum = 1;
        for (const tokenDef of lines) {
            ++lineNum;
            if (tokenDef.length === 0) {
                // Ignore blank lines.
                continue;
            }

            const match = linePattern.exec(tokenDef);
            if (match) {
                const { tokenID, tokenTypeS } = match.groups!;

                let tokenType: number;
                try {
                    tokenType = Number.parseInt(tokenTypeS);
                } catch {
                    this.g.tool.errorManager.toolError(IssueCode.TokensFileSyntaxError, undefined,
                        vocabName + Constants.VocabFileExtension, " bad token type: " + tokenTypeS,
                        lineNum);
                    tokenType = Token.INVALID_TYPE;
                }

                tool.logInfo({ component: "grammar", msg: "import " + tokenID + "=" + tokenType });
                tokens.set(tokenID, tokenType);
                maxTokenType = Math.max(maxTokenType, tokenType);
            } else if (tokenDef.length > 0) {
                this.g.tool.errorManager.toolError(IssueCode.TokensFileSyntaxError, undefined,
                    vocabName + Constants.VocabFileExtension, " bad token def: " + tokenDef, lineNum);
            }
        }

        return tokens;
    }

    /**
     * Return the content of the vocab file. Look in library or in -o output path.  antlr -o foo T.g4 U.g4 where U
     * needs T.tokens won't work unless we look in foo too. If we do not find the file in the lib directory then must
     * assume that the .tokens file is going to be generated as part of this build and we have defined .tokens files
     * so that they ALWAYS are generated in the base output directory, which means the current directory for the
     * command line tool if there was no output directory specified.
     *
     * A vocab file found only in the grammar's folder is copied to the output directory by the code generation (see
     * `sourceVocabFile`). The tool therefore uses a vocab file from the lib directory or from the output directory, and
     * build tools can depend on that file.
     *
     * @returns The content of the vocab file.
     */
    public getImportedVocabFile(): string {
        const vocabName = this.g.getOptionString("tokenVocab");
        if (!vocabName) {
            return "";
        }

        try {
            // Grammars processed in the same analysis run register their token vocabulary in memory, so no
            // .tokens file is needed for them.
            const inMemoryVocab = this.g.tool.getAnalyzedTokenVocab(basename(vocabName));
            if (inMemoryVocab !== undefined) {
                return inMemoryVocab;
            }

            let name = (this.libDirectory ?? ".") + "/" + vocabName + Constants.VocabFileExtension;
            if (this.fileSystem.existsSync(name)) {
                // The lib directory can be the output directory (both are "." by default), so this can be a copy too.
                this.checkCopiedVocabFile(name, vocabName);

                return this.fileSystem.readFileSync(name, "utf8");
            }

            // We did not find the vocab file in the lib directory, so we need to look for it in the output directory
            // which is where .tokens files are generated (in the base, not relative to the input location.) The
            // folder of a path-qualified vocabulary is not used there, as for generated and copied vocabularies.
            if (this.outputDirectory) {
                name = this.outputDirectory + "/" + basename(vocabName) + Constants.VocabFileExtension;
                if (this.fileSystem.existsSync(name)) {
                    this.checkCopiedVocabFile(name, vocabName);

                    return this.fileSystem.readFileSync(name, "utf8");
                }
            }

            // Still not found? Use the grammar's source folder then.
            name = dirname(this.g.fileName);
            if (name) {
                name = name + "/" + vocabName + Constants.VocabFileExtension;
                if (this.fileSystem.existsSync(name)) {
                    this.sourceVocabFile = name;

                    return this.fileSystem.readFileSync(name, "utf8");
                }
            }

            // File not found.
            const inTree = this.g.ast.getOptionAST("tokenVocab");
            const inTreeValue = inTree?.token?.text;
            if (vocabName === inTreeValue) {
                this.g.tool.errorManager.grammarError(IssueCode.CannotFindTokensFileRefdInGrammar,
                    this.g.fileName, inTree?.token ?? null, inTreeValue);
            } else {
                // Must be from -D option on cmd-line not token in tree.
                this.g.tool.errorManager.toolError(IssueCode.CannotFindTokensFile, undefined, vocabName,
                    this.g.name);
            }
        } catch (error) {
            const e = error instanceof Error ? error : new Error(String(error));
            this.g.tool.errorManager.toolError(IssueCode.ErrorReadingTokensFile, e, vocabName, e.message);
        }

        return "";
    }

    /**
     * Reports a vocabulary in the output directory which another grammar of this build copied there from its folder,
     * if this grammar's folder contains a different vocabulary with the same name. The grammar would use the wrong
     * vocabulary. Paths are compared by their canonical form, so different spellings of the same file are no conflict.
     *
     * @param fileName The path of the vocabulary that was found in the lib or the output directory.
     * @param vocabName The value of the tokenVocab option.
     */
    private checkCopiedVocabFile(fileName: string, vocabName: string): void {
        const tool = this.g.tool;
        const copiedFrom = tool.copiedVocabFiles.get(tool.getCanonicalPath(fileName));
        const grammarDir = dirname(this.g.fileName);
        if (copiedFrom === undefined || !grammarDir) {
            return;
        }

        const ownFile = grammarDir + "/" + vocabName + Constants.VocabFileExtension;
        if (this.fileSystem.existsSync(ownFile)
            && tool.getCanonicalPath(ownFile) !== tool.getCanonicalPath(copiedFrom)) {
            const option = this.g.ast.getOptionAST("tokenVocab");
            tool.errorManager.grammarError(IssueCode.ConflictingVocabFiles, this.g.fileName,
                option?.token ?? null, fileName, copiedFrom, ownFile);
        }
    }
}
