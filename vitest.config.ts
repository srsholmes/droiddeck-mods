import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["{packages,mods}/*/src/**/*.test.{ts,tsx}", "template/src/**/*.test.{ts,tsx}", "scripts/*.test.ts"] },
});
