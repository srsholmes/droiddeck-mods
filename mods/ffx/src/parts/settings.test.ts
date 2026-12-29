import { expect, test, vi } from "vitest";

test("hints start off, also for who had weaknesses and later story on before the switch came", async () => {
  vi.stubGlobal("localStorage", { getItem: () => '{"weakness":"always","ahead":true}', setItem: () => {} });
  const { get } = await import("./settings.ts");
  expect(get()).toEqual({ hints: false, weakness: "always", ahead: true });
});
