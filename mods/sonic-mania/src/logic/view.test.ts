import { expect, test } from "vitest";
import { actNumber, nameOf, ofAct, pageOf, type Act } from "./view.ts";

const act = { active: true, visit: 3, key: "PMZ-1", zone: "Paper Mill", encore: false } as Act;
test("what belongs to the act before is not used", () => {
  expect(ofAct({ visit: 3 }, act)).toEqual({ visit: 3 });
  expect(ofAct({ visit: 2 }, act)).toBeUndefined();
  expect(ofAct(undefined, act)).toBeUndefined();
});
test("the page for each stage", () => {
  expect(pageOf("act", act)).toBe("act");
  expect(pageOf("act", { active: false })).toBe("menu");
  expect(pageOf("special", { active: false })).toBe("special");
  expect(pageOf("other", undefined)).toBe("menu");
  expect(pageOf(undefined, undefined)).toBe("menu");
  expect(pageOf("stopped", act)).toBe("stopped");
});
test("numbers and names", () => {
  expect([actNumber("2M"), actNumber("1K"), actNumber("3"), actNumber(undefined), actNumber("x")]).toEqual(["2", "1", "3", undefined, undefined]);
  expect([nameOf(4), nameOf(5)]).toEqual(["Knuckles", "Player"]);
});
