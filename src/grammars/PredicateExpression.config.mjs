import { defineConfig } from "../config/config.js";
import { TypeScriptTargetGenerator } from "@antlr-ng/antlr-ng-default-generators";

export default defineConfig({
    grammarFiles: ["./src/grammars/PredicateExpression.g4"],
    generationOptions: {
        outputDirectory: "./src/generated",
        generateListener: true,
        generateInterpreterData: true,
    },
    generators: [new TypeScriptTargetGenerator()],
});
