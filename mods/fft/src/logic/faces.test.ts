import { expect, test } from "vitest";
import { faceOf } from "./faces.ts";

test("people of the story have their own portrait, whatever job they took", () => {
  expect(faceOf({ who: 1, job: 0x4c, gender: "male" })).toBe("001_08");
  expect(faceOf({ who: 0x1e, job: 0x1e, gender: "female" })).toBe("052_08");
  expect(faceOf({ who: 0x16, job: 0x4b, gender: "male" })).toBe("034_08");
});
test("soldiers go by job and gender", () => {
  expect(faceOf({ who: 0x80, job: 0x4a, gender: "male" })).toBe("096_08");
  expect(faceOf({ who: 0x81, job: 0x4b, gender: "female" })).toBe("099_08");
  expect(faceOf({ who: 0x80, job: 0x5b, gender: "male" })).toBe("130_08");
  expect(faceOf({ who: 0x81, job: 0x5c })).toBe("131_08");
  expect(faceOf({ who: 0x81, job: 0x5d, gender: "female" })).toBe("133_08");
  expect(faceOf({ who: 0x78, job: 0x4c, gender: "female" })).toBe("101_08");
});
test("monsters go by kind, in its colour", () => {
  expect(faceOf({ who: 0x82, job: 0x5e, gender: "monster" })).toBe("134_08");
  expect(faceOf({ who: 0x82, job: 0x8d, gender: "monster" })).toBe("149_10");
  expect(faceOf({ who: 0x82, job: 0x91 })).toBe("154_08");
});
test("no guess when the game says too little", () => {
  expect(faceOf({ who: 0x80, job: 0x4a })).toBeUndefined();
  expect(faceOf({ who: 0x80, job: 0xa0, gender: "male" })).toBeUndefined();
  expect(faceOf({ who: 0, job: 0 })).toBeUndefined();
});
