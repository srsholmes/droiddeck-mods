import { expect, test } from "vitest";
import { journal } from "./hunts.ts";

const hunt = (quest: number, title: string) => ({
  quest,
  title,
  phases: Uint8Array.from([0x21, 0x43]),
  pages: ["posted", "accepted", "beaten", "paid"],
});
const hunts = [hunt(8, "Moth"), hunt(9, "Boar"), hunt(10, "Eel")];
const at = (...stages: number[]) => ({
  listed: "0007",
  first: 8,
  stages: Buffer.from(stages).toString("hex"),
});

test("a hunt is told from its second page on, the ones under way first", () => {
  expect(journal(hunts, at(17, 4, 6)).map((e) => [e.title, e.page, e.last])).toEqual([
    ["Eel", "accepted", false],
    ["Moth", "paid", true],
  ]);
});
test("the game's line breaks are not kept", () => {
  const long = { ...hunt(8, "Moth"), pages: ["posted", "Seen near\nthe old mill. \nBring a lamp."] };
  expect(journal([long], at(6))[0]?.page).toBe("Seen near the old mill. Bring a lamp.");
});
test("only what the journal lists, and nothing without it", () => {
  expect(journal(hunts, { ...at(6, 6, 6), listed: "0001" }).map((e) => e.title)).toEqual(["Moth"]);
  expect(journal(hunts, at(6)).map((e) => e.title)).toEqual(["Moth"]);
  expect(journal(hunts, undefined)).toEqual([]);
});
