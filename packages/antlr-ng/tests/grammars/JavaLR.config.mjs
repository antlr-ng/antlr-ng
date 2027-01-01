import { defineConfig } from "../../src/config/config.js";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

export default defineConfig({
    grammarFiles: ["./tests/grammars/JavaLR.g4"],
    generationOptions: {
        outputDirectory: "./tests/generated",
        generateListener: true,
        generateInterpreterData: true,
        // The grammar uses target-code predicates (recognizer state access), which have no expression form yet.
        predicateSyntax: "legacy",
    },
    generators: [new TypeScriptTargetGenerator()],
});
