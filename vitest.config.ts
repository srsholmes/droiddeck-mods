import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["{packages,mods}/*/src/**/*.test.{ts,tsx}", "game-link/*/test/*.test.ts", "template/src/**/*.test.{ts,tsx}", "scripts/*.test.ts"] },
});
