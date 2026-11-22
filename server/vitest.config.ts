import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        environment: "node",
        setupFiles: ["./src/test/setupEnv.ts"],
        exclude: ["dist/**", "node_modules/**"],
        restoreMocks: true,
        clearMocks: true,
    },
});
