import { expect, test, vi } from "vitest";

test("hints start off, also for who had the older switches on", async () => {
  vi.stubGlobal("localStorage", { getItem: () => '{"health":true,"ahead":true}', setItem: () => {} });
  const { get } = await import("./settings.ts");
  expect(get()).toEqual({ hints: false, health: true, ahead: true });
});
