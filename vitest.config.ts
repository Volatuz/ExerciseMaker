import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/test/**/*.test.ts", "packs/*/test/**/*.test.ts"],
    testTimeout: 60_000,
    // The harness fuzzes each generator in a beforeAll hook.
    hookTimeout: 120_000,
  },
});
