import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    setupFiles: ["./test/setup.ts"],
    // Print every test name (the readable, matcher-driven specs), not just a
    // per-file summary.
    reporters: ["verbose"],
  },
});
