// bun scripts/make-fixtures.ts: writes fixtures/*.jsonl from made-up data. No game files are used.
import { join } from "node:path";
import { CHEST_BIT, madeUpField, madeUpTables } from "../src/testing/made-up.ts";

const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const field = madeUpField();
const all = Buffer.concat([...field.values()]);
const sections = [...field].map(([n, b]) => [n, b.length]);
const scene = (rev: number, id: number, data = all, parts = sections): object[] => {
  const cut = Math.ceil(data.length / 6) * 3;
  return [
    { t: "sceneA", rev, id, total: data.length, sections: parts, data: b64(data.subarray(0, cut)) },
    { t: "sceneB", rev, id, total: data.length, sections: parts, data: b64(data.subarray(cut)) },
  ];
};
const slim = [...madeUpField(224)];
/** As a widescreen mod leaves it: flat columns on both sides, and a margin nobody painted. */
const framed = [...madeUpField(320, { columns: 4, declared: 16 })];
const tables = madeUpTables();
const hello = { t: "hello", helper: "0.1.7", supported: true, exe: "ff7_en.exe", entry: "0040b6e0", checks: 10, checksOf: 10 };
const kernel = { t: "kernel", attacks: b64(tables.attacks), materia: b64(tables.materia) };
const window = [[0, 88, 176], [0, 0, 80], [0, 0, 128], [0, 0, 32]]; // prettier-ignore
const cloud = { slot: 0, id: 0, name: "Cloud", level: 9, hp: 301, maxHp: 357, mp: 54, maxMp: 62, weapon: 0, armour: 0, materia: [[0, 51, 300], [8, 57, 0]] }; // prettier-ignore
const barret = { slot: 1, id: 1, name: "Barret", level: 9, hp: 82, maxHp: 373, mp: 30, maxMp: 44, weapon: 32, armour: 0, materia: [[0, 49, 2600]] }; // prettier-ignore
const tifa = { slot: 2, id: 2, name: "Tifa", level: 8, hp: 177, maxHp: 329, mp: 40, maxMp: 50, weapon: 16, armour: 0, materia: [] };
const party = (members: object[], more: object = {}) => ({ t: "party", moment: 100, gil: 1250, place: "Quiet Valley", window, members, ...more });
const vars = (...bits: number[]) => {
  const v = new Uint8Array(1280);
  for (const b of bits) v[b >> 3]! |= 1 << (b & 7);
  return { t: "vars", bits: b64(v) };
};
const mode = (m: string, inGame = true) => ({ t: "mode", mode: m, inGame });
const onWorld = (m: string) => ({ ...mode(m), world: true });
const at = (rev: number | undefined, you: number[], shown = [0, 1, 2]) => ({
  t: "field",
  id: 150,
  ...(rev === undefined ? {} : { rev }),
  you,
  shown,
  linesOff: [],
});
const none = { t: "battle", party: [], enemies: [], types: [] };
const standing = (atb: number[]) => [cloud, barret, tifa].map((m, i) => ({ slot: i, hp: m.hp, maxHp: m.maxHp, mp: m.mp, atb: atb[i], limit: i === 2 }));
const walker = { type: 0, name: "Iron Walker", level: 14, elements: [[2, 2], [0, 4], [4, 5]], loot: [[63, 257]], back: 40 }; // prettier-ignore

const fixtures: Record<string, object[]> = {
  "field-things-left": [hello, mode("field"), kernel, party([cloud, barret, tifa]), vars(), ...scene(1, 150), at(1, [10, -80, 0]), none],
  // the pictures show only the second scene; `bun run dev` shows the change
  "field-wide-then-narrow": [
    hello, mode("field"), kernel, party([cloud, barret, tifa]), vars(), ...scene(1, 150), at(1, [10, -80, 0]), none,
    { wait: 1500 },
    party([cloud, barret, tifa], { place: "Narrow Pass" }),
    { ...at(2, [40, -85, 0]), id: 151 },
    ...scene(2, 151, Buffer.concat(slim.map(([, b]) => b)), slim.map(([n, b]) => [n, b.length])),
  ], // prettier-ignore
  "field-widescreen-mod": [
    hello, mode("field"), kernel, party([cloud, barret, tifa]), vars(),
    ...scene(1, 150, Buffer.concat(framed.map(([, b]) => b)), framed.map(([n, b]) => [n, b.length])), at(1, [10, -80, 0]), none,
  ], // prettier-ignore
  "field-standing-at-the-bottom": [
    hello, mode("field"), kernel, party([cloud, barret, tifa], { moment: 300 }), vars(), ...scene(1, 150), at(1, [30, -170, 0]), none,
  ], // prettier-ignore
  "field-chest-open-closing-soon": [
    hello,
    mode("field"),
    kernel,
    party([cloud], { moment: 300, place: "A Tower With a Rather Long Name" }),
    vars(CHEST_BIT),
    ...scene(1, 150),
    at(1, [60, -70, 0], [0, 2]),
    none,
  ],
  "field-loading": [hello, mode("field"), kernel, party([cloud, barret, tifa]), vars(), { t: "field", id: 151 }, none],
  "field-painting-broken": [
    hello,
    mode("field"),
    party([cloud, barret, tifa], { place: undefined }),
    vars(),
    ...scene(1, 150, Buffer.from(all).fill(0, all.indexOf("BACK"), all.indexOf("BACK") + 4)),
    at(1, [10, -80, 0]),
    none,
  ],
  "fight-boss": [
    hello, mode("battle"), kernel, party([cloud, barret, tifa]), vars(), ...scene(1, 150), at(1, [10, -80, 0]),
    { t: "battle", party: standing([255, 160, 255]), enemies: [{ slot: 4, type: 0, hp: 860, maxHp: 1200 }], types: [walker] },
  ], // prettier-ignore
  "fight-six-enemies-no-tables": [
    hello, mode("battle"), party([cloud, barret, tifa]), vars(),
    {
      t: "battle",
      party: [{ slot: 0, hp: 0, maxHp: 357, mp: 0, atb: 0, limit: false }, { slot: 1, hp: 60, maxHp: 373, mp: 3, atb: 90, limit: false }],
      enemies: [4, 5, 6, 7, 8, 9].map((slot) => ({ slot, type: slot > 7 ? 1 : 0, hp: 40 + slot, maxHp: 60 })),
      types: [{ type: 0, name: "Valley Hound", level: 5, elements: [[1, 2], [0, 6]], loot: [[160, 1], [8, 0]], morph: 0 }, { type: 1, level: 7, elements: [], loot: [] }],
    },
  ], // prettier-ignore
  "fight-no-weakness-party-of-one": [
    hello,
    mode("battle"),
    kernel,
    party([cloud]),
    {
      t: "battle",
      party: [{ slot: 0, hp: 20, maxHp: 357, mp: 2, atb: 255, limit: false }],
      enemies: [{ slot: 4, type: 0, hp: 88000, maxHp: 88000 }],
      types: [{ type: 0, name: "Stone Guard", level: 40, elements: [[5, 5]], loot: [] }],
    },
  ],
  "fight-flashback-party": [
    hello, mode("battle"), kernel,
    party([{ ...cloud, id: 9 }, { ...barret, id: 10, name: "Sephiroth", level: 50, hp: 1200, maxHp: 1200, materia: [[0, 51, 0xffffff]] }]),
    { t: "battle", party: [{ slot: 0, hp: 301, maxHp: 357, mp: 54, atb: 90, limit: false }, { slot: 1, hp: 1200, maxHp: 1200, mp: 200, atb: 255, limit: false }],
      enemies: [{ slot: 4, type: 0, hp: 860, maxHp: 1200 }], types: [walker] },
  ], // prettier-ignore
  "fight-party-unknown": [
    hello, mode("battle"), kernel, party([]),
    { t: "battle", party: [], enemies: [{ slot: 4, type: 0, hp: 860, maxHp: 1200 }], types: [walker] },
  ], // prettier-ignore
  // the party's only answer is a summon, and healing hurts this one
  "fight-undead-only-a-summon": [
    hello, mode("battle"), kernel, party([{ ...cloud, materia: [[0, 77, 0]] }, tifa]), vars(), ...scene(1, 150), at(1, [10, -80, 0]),
    { t: "battle", party: standing([90, 0, 255]).filter((m) => m.slot !== 1), enemies: [{ slot: 4, type: 0, hp: 700, maxHp: 900 }],
      types: [{ type: 0, name: "Pale Miner", level: 20, elements: [[9, 6], [2, 2], [3, 5]], loot: [] }] },
  ], // prettier-ignore
  "world-map": [hello, onWorld("world"), kernel, party([cloud, barret, tifa], { place: "Eastern Continent" }), vars(), none],
  // the last place's scene is still there, and must not show
  "world-map-menu": [
    hello, onWorld("menu"), kernel, party([cloud, barret, tifa], { place: "Eastern Continent", window: undefined }), vars(), ...scene(1, 150), at(1, [10, -80, 0]), none,
  ], // prettier-ignore
  "title-no-save-loaded": [hello, mode("title", false)],
  "wrong-game-version": [{ ...hello, supported: false, entry: "00d1c2f0", checks: 1 }],
};

// Both looks: as it opens, and with everything the page can tell.
const plain = [
  "field-things-left",
  "field-standing-at-the-bottom",
  "field-painting-broken",
  "fight-boss",
  "fight-six-enemies-no-tables",
  "fight-party-unknown",
];
for (const name of plain) fixtures[`${name}-hints-off`] = fixtures[name]!;
fixtures["setup"] = [...fixtures["title-no-save-loaded"]!.slice(0, 1), mode("field"), party([cloud]), { tap: "Setup" }];
for (const [name, lines] of Object.entries(fixtures))
  if (/^fi(eld|ght)/.test(name) && !name.endsWith("-hints-off")) fixtures[name] = [...lines, { tap: "Hints are off" }];

for (const [name, lines] of Object.entries(fixtures)) {
  const text = lines
    .map((l, i) => ("wait" in l || "tap" in l ? l : { t: (l as { t: string }).t, v: 1, session: "made-up", seq: i + 1, ...l }))
    .map((l) => JSON.stringify(l));
  await Bun.write(join(import.meta.dir, "../fixtures", `${name}.jsonl`), text.join("\n") + "\n");
}
console.log(`${Object.keys(fixtures).length} fixtures written`);
