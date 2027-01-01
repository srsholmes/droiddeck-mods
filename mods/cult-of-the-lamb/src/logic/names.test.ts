import { expect, test } from "vitest";
import { brief, initial } from "./names.ts";

test("only a long name is cut, never inside a letter", () => {
  expect(brief("Bramble", 12)).toBe("Bramble");
  expect(brief("Barnaby the Exceedingly Devout", 13)).toBe("Barnaby the…");
  expect(brief("🐑🐑🐑🐑", 3)).toBe("🐑🐑…");
});

test("the letter of a place skips the article", () => {
  expect(initial("A follower")).toBe("F");
  expect(initial("The bishop")).toBe("B");
  expect(initial("Tarot cards")).toBe("T");
  expect(initial("Ambush")).toBe("A");
});
