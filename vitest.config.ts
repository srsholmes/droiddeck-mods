import { defineConfig } from "vitest/config";

export default defineConfig({
  // Tests of the game sides wait for a program several times, each with a limit of its own; on a busy machine that adds up.
  test: {
    testTimeout: 20_000,
    include: ["{packages,mods}/*/src/**/*.test.{ts,tsx}", "game-link/*/test/*.test.ts", "template/src/**/*.test.{ts,tsx}", "scripts/*.test.ts"],
  },
});
