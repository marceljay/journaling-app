import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { svelteTesting } from "@testing-library/svelte/vite";

export default defineConfig({
  // The Svelte plugin lets tests import and render .svelte components;
  // svelteTesting wires the browser resolve conditions and auto-cleanup.
  plugins: [svelte(), svelteTesting()],
  test: {
    // Logic tests run in node; component tests opt into jsdom per-file with a
    // `// @vitest-environment jsdom` docblock at the top of the file.
    environment: "node",
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    setupFiles: ["./test/setup.ts"],
    // Print every test name (the readable, matcher-driven specs), not just a
    // per-file summary.
    reporters: ["verbose"],
  },
});
