/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { IGenerationOptions, ITargetGenerator } from "@antlr-ng/antlr-ng";

import { generate } from "../support/CodeGenerationHelper.js";
import type { ICompileTestCase } from "./CompileTestCases.js";
import { getTargetImageName } from "./TargetImage.js";
import { renderTestDriver, type ITargetTestCase } from "./TargetTestCases.js";

/** Describes a target, whose generated code runs in a container. */
export interface ITargetDescriptor {
    /** The name of the target, as used in test titles. */
    name: string;

    /** The folder (next to this file), which contains the container definition of the target. */
    folder: string;

    generator: ITargetGenerator;

    /** The file name of the rendered test driver. */
    driverFileName: string;

    /** Generation options, which this target needs in addition to the defaults. */
    generationOptions?: Partial<IGenerationOptions>;
}

/** The outcome of a single test case in the container. */
export interface ITargetTestResult {
    /** The exit code of the test driver or "compile-error", if the generated code could not be compiled. */
    exitCode: string;

    /** The output of the compiler. */
    compileOutput: string;

    output: string;
    errors: string;
}

const targetsFolder = fileURLToPath(new URL(".", import.meta.url));

// The generated files are kept after a run, to allow examining failures.
const workRoot = fileURLToPath(new URL("../../../../temp/target-tests/", import.meta.url));

/**
 * Generates the code for test cases with a target and runs it in a container. All test cases of a target are written
 * to one folder, which is mounted into the container. The container (see `run.sh` of the target) compiles and runs
 * each case and writes the files `exit-code`, `compile.txt`, `output.txt` and `errors.txt` into its folder.
 * Compile test cases get a `compile-only` marker file instead of a driver and are not run.
 */
export class TargetRunner {
    /**
     * @returns True if the Docker CLI is installed and the Docker daemon is running.
     */
    public static isDockerAvailable(): boolean {
        return spawnSync("docker", ["info"], { stdio: "ignore" }).status === 0;
    }

    /**
     * Runs the given test cases with a target.
     *
     * @param target The target to use.
     * @param testCases The test cases to run.
     *
     * @returns The results of the test cases, keyed by the test case name.
     */
    public static run(target: ITargetDescriptor,
        testCases: Array<ITargetTestCase | ICompileTestCase>): Map<string, ITargetTestResult> {
        const image = this.ensureImage(target);

        const workDir = join(workRoot, target.folder);
        rmSync(workDir, { recursive: true, force: true });
        for (const testCase of testCases) {
            this.writeTestCase(target, testCase, join(workDir, testCase.name));
        }

        const args = ["run", "--rm", "--volume", `${workDir}:/work`];
        if (process.getuid && process.getgid) {
            // Files written by the container must be owned by the current user, so they can be removed later.
            args.push("--user", `${process.getuid()}:${process.getgid()}`);
        }
        args.push(image);
        this.docker(args);

        const results = new Map<string, ITargetTestResult>();
        for (const testCase of testCases) {
            const caseDir = join(workDir, testCase.name);
            results.set(testCase.name, {
                exitCode: this.readResultFile(caseDir, "exit-code").trim(),
                compileOutput: this.readResultFile(caseDir, "compile.txt"),
                output: this.readResultFile(caseDir, "output.txt"),
                errors: this.readResultFile(caseDir, "errors.txt"),
            });
        }

        return results;
    }

    /**
     * Returns the container image of a target. If the image isn't available locally, it is pulled from the registry.
     * When the pull fails (e.g. for a changed container definition, without network access or without credentials for
     * the registry), the image is built locally instead.
     *
     * @param target The target to get the image for.
     *
     * @returns The name of the image.
     */
    private static ensureImage(target: ITargetDescriptor): string {
        const folder = join(targetsFolder, target.folder);
        const image = getTargetImageName(target.folder, folder);
        if (spawnSync("docker", ["image", "inspect", image], { stdio: "ignore" }).status === 0) {
            return image;
        }

        if (spawnSync("docker", ["pull", image], { stdio: "ignore" }).status !== 0) {
            this.docker(["build", "--tag", image, folder]);
        }

        return image;
    }

    private static writeTestCase(target: ITargetDescriptor, testCase: ITargetTestCase | ICompileTestCase,
        caseDir: string): void {
        const predicateSyntax = "predicateSyntax" in testCase ? testCase.predicateSyntax : undefined;
        const options: Partial<IGenerationOptions> = {
            generateDeclarationFile: target.generator.needsDeclarationFile ?? false,
            ...target.generationOptions,
            predicateSyntax,
        };
        const result = generate(testCase.grammars, options, (config) => {
            config.generators = [target.generator];
        });

        if (result.errorCount > 0) {
            throw new Error(`Generating the code of ${testCase.name} for ${target.name} failed:\n` +
                result.queue.toString(true));
        }

        mkdirSync(caseDir, { recursive: true });
        for (const [name, content] of result.files) {
            if (!name.endsWith(".g4")) {
                writeFileSync(join(caseDir, name), content);
            }
        }

        if (!("input" in testCase)) {
            writeFileSync(join(caseDir, "compile-only"), "");

            return;
        }

        writeFileSync(join(caseDir, target.driverFileName), renderTestDriver(target.generator, testCase));
        writeFileSync(join(caseDir, "input"), testCase.input);
    }

    private static readResultFile(caseDir: string, name: string): string {
        const file = join(caseDir, name);

        return existsSync(file) ? readFileSync(file, "utf8") : "";
    }

    private static docker(args: string[]): void {
        const result = spawnSync("docker", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
        if (result.status !== 0) {
            throw new Error(`"docker ${args.join(" ")}" failed:\n${result.stderr}${result.error?.message ?? ""}`);
        }
    }
}
