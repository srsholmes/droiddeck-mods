import { expect, test } from "vitest";
import { brief } from "./names.ts";

test("only a long name is cut, never inside a letter", () => {
  expect(brief("Bramble", 12)).toBe("Bramble");
  expect(brief("Barnaby the Exceedingly Devout", 13)).toBe("Barnaby the…");
  expect(brief("🐑🐑🐑🐑", 3)).toBe("🐑🐑…");
});
