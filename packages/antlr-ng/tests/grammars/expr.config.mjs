import { defineConfig } from "../../src/config/config.js";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

export default defineConfig({
    grammarFiles: ["./tests/grammars/expr.g4"],
    generationOptions: {
        outputDirectory: "./tests/generated",
        generateListener: true,
        generateInterpreterData: true,
    },
    generators: [new TypeScriptTargetGenerator()],
});
