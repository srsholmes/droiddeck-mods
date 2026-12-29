import { describe, expect, test } from "vitest";
import { number } from "./number.ts";
import { amounts, lines } from "./steps.ts";
import { caution, verdict } from "./verdict.ts";

test("numbers read as in the game", () => {
  expect(number(12480)).toBe("12,480");
  expect(number(1.5)).toBe("1.5");
  expect(number(99999999999)).toBe("99,999,999,999");
  expect(number(1.2344e12)).toBe("1.234e12");
  expect(number(9.99999e13)).toBe("1.000e14");
  expect(number(12345678901, 1e9)).toBe("1.235e10");
  expect(number(Infinity)).toBe("naneinf");
});

describe("what a hand means for the blind", () => {
  const table = { have: 200, need: 1000 };
  test("won for certain, also when it is exact", () => {
    expect(verdict({ low: 800, high: 800 }, table)).toMatchObject({ kind: "beats", text: "Beats the blind, 0 over", low: 1 });
  });
  test("only with luck", () => {
    expect(verdict({ low: 300, high: 900 }, table)).toMatchObject({ kind: "chance", text: "Wins with luck, or 500 short", now: 0.2 });
  });
  test("short counts from the best case", () => {
    expect(verdict({ low: 100, high: 300 }, table)).toMatchObject({ kind: "short", text: "500 short of the blind", high: 0.5 });
  });
  test("stays put while the game adds the hand to what you have", () => {
    expect(verdict({ have: 60, low: 284, high: 284 }, { have: 257, need: 300 })?.text).toBe("Beats the blind, 44 over");
  });
  test("no promise while The Hook may take cards", () => {
    expect(verdict({ low: 900, high: 900, hook: true }, table)?.kind).toBe("chance");
    expect(verdict({ low: 300, high: 300, hook: true }, table)?.text).toBe("500 short as counted");
  });
  test("more than the game can count", () => {
    expect(verdict({ endless: true }, table)).toMatchObject({ kind: "beats", text: "Beats the blind", low: 1 });
    expect(verdict({ low: 10, endless: true }, table)).toMatchObject({ kind: "chance", text: "Wins with luck, or 790 short" });
  });
  test("nothing without a blind or a score", () => {
    expect(verdict({ low: 1, high: 1 }, {})).toBeUndefined();
    expect(verdict({}, table)).toBeUndefined();
  });
  test("one caution at a time, the worst first", () => {
    expect(caution({ hook: true, unseen: true })).toContain("The Hook");
    expect(caution({ low: 1, high: 2 })).toContain("luck");
    expect(caution({ low: 1, high: 1 })).toBeUndefined();
  });
});

test("the same step again and again is one line", () => {
  const king = { card: { rank: 13, suit: "S" }, times: 1.5 } as const;
  expect(lines([king, king, { who: "Joker", mult: 4 }, king]).map((l) => l.times)).toEqual([2, 1, 1]);
});

test("a step names all it adds", () => {
  expect(amounts({ who: "x", chips: 30, mult: 4 }).map((a) => a.text)).toEqual(["+30", "+4"]);
  expect(amounts({ times: 1.5 })[0]).toEqual({ text: "X1.5", kind: "times" });
  expect(amounts({ money: -1 })[0]!.text).toBe("-$1");
});
