import { expect, test } from "vitest";
import { levelOf, newest, next } from "./versions.ts";

test("levelOf reads the commit messages", () => {
  expect(levelOf([])).toBe("patch");
  expect(levelOf(["hades2: the boss screen", "fix(hades2): a door"])).toBe("patch");
  expect(levelOf(["fix: a", "feat(hades2): boons"])).toBe("minor");
  expect(levelOf(["Hades II: boons (#30)\n\n* feat: boons\n\n* fix: a door"])).toBe("minor");
  expect(levelOf(["feat: a", "fix!: old saves are ignored"])).toBe("major");
  expect(levelOf(["feat: a\n\nBREAKING CHANGE: old saves are ignored"])).toBe("major");
  expect(levelOf(["this feat: is only talk", "not a BREAKING CHANGE: here"])).toBe("patch");
});

test("next follows semver", () => {
  expect(next("1.2.3", "patch")).toBe("1.2.4");
  expect(next("1.2.3", "minor")).toBe("1.3.0");
  expect(next("1.2.3", "major")).toBe("2.0.0");
  expect(next("0.2.3", "major")).toBe("0.3.0");
  expect(next("0.1.9", "patch")).toBe("0.1.10");
});

test("newest compares numbers, not text", () => {
  expect(newest(["0.1.9", "0.1.10", "0.1.2"])).toBe("0.1.10");
  expect(newest([])).toBeUndefined();
});
