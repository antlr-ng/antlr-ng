import { defineConfig } from "../../src/config/config.js";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

export default defineConfig({
    grammarFiles: ["./tests/grammars/Psl.g4"],
    generationOptions: {
        outputDirectory: "./tests/generated",
        generateListener: true,
        generateInterpreterData: true,
        // The grammar uses target-code predicates with arguments and fail options, which have no expression form yet.
        predicateSyntax: "legacy",
    },
    generators: [new TypeScriptTargetGenerator()],
});
