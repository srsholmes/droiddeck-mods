import { expect, test } from "vitest";
import { fit, isGood, keys, lettering, type Offer, remark, title, tooDear } from "./offer.ts";

const change = (now: number, after: number, less?: boolean) => ({ key: "k", name: "K", now, after, less });
const offer = (more: Partial<Offer>): Offer => ({ name: "Thing", changes: [], ...more });

test("more is better, except where less is", () => {
  expect([isGood(change(1, 2)), isGood(change(2, 1)), isGood(change(0, 6, true)), isGood(change(0, -5, true))]).toEqual([true, false, false, true]);
});

test("only a known price and a known purse say that it is too dear", () => {
  expect([tooDear(offer({ price: 5 }), 4), tooDear(offer({ price: 5 }), 5), tooDear(offer({ price: 5 }), undefined), tooDear(offer({}), 0)]).toEqual([
    true,
    false,
    false,
    false,
  ]);
});

test("a weapon has its number, an item has none", () => {
  expect([
    title({ name: "Whisk", tier: 2 }, true),
    title({ name: "Whisk", tier: 0 }, true),
    title({ name: "Clothes Peg", tier: 2 }, false),
    title({ name: "New", tier: 9 }, true),
  ]).toEqual(["Whisk III", "Whisk", "Clothes Peg", "New"]);
});

test("the remark that decides comes first", () => {
  expect(remark(offer({ room: "none", pair: true }))?.text).toBe("No free slot");
  expect(remark(offer({ room: "slot", pair: true }))?.text).toBe("Makes a pair");
  expect(remark(offer({ copies: 2 }))?.text).toBe("You get 2");
  expect(remark(offer({ owned: 2, most: 3 }))?.text).toBe("The last one");
  expect([remark(offer({ owned: 0, most: 1 })), remark(offer({ owned: 1 }))]).toEqual([undefined, undefined]);
});

test("a card shows what fits, and counts the rest", () => {
  const six = Array.from({ length: 6 }, (_, i) => change(i, i + 1));
  expect(fit(offer({ changes: six }), 6)).toMatchObject({ more: 0 });
  expect(fit(offer({ changes: six }), 4)).toMatchObject({ changes: six.slice(0, 3), more: 3 });
  expect(fit(offer({ changes: six.slice(0, 1), text: "one\ntwo" }), 5)).toMatchObject({ words: "one\ntwo", spare: 4, more: 0 });
  expect(fit(offer({ changes: six.slice(0, 4), text: "one\ntwo" }), 5)).toMatchObject({ words: "", more: 2 });
  expect(fit(offer({ stats: "Thump: 9" }), 5).words).toBe("Thump: 9");
  expect(fit(offer({ changes: six.slice(0, 1), stats: "Thump: 9" }), 2).words).toBe("");
});

test("many sets leave room for the changes, and are counted", () => {
  const sets = Array.from({ length: 6 }, (_, i) => ({ name: `Set ${i}`, now: 1, after: 2, most: 6 }));
  const card = fit(offer({ sets, changes: [change(1, 2), change(2, 3)] }), 5);
  expect([card.sets.length, card.changes.length, card.more]).toEqual([2, 2, 4]);
});

test("equal things are told apart, a cursed one from a plain one too, and keep their key when others come", () => {
  const peg = { name: "Clothes Peg", tier: 1 };
  const all = keys([peg, { ...peg, cursed: true }, peg]);
  expect(new Set(all).size).toBe(3);
  expect(keys([{ name: "New" }, peg])[1]).toBe(all[0]);
});

test("a long word and a long name get narrower lettering", () => {
  expect(new Set(["Clothes Peg", "Thunderclaps", "Maschinengewehr"].map(lettering)).size).toBe(3);
  expect(lettering("Hot Water Bottle")).toBe(lettering("Thunderclaps"));
});
