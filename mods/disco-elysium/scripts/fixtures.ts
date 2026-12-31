/** Writes fixtures/*.jsonl: bun scripts/fixtures.ts. Every task, thought and piece of clothing is made up; none of it is the game's text. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = join(import.meta.dirname, "../fixtures");
mkdirSync(out, { recursive: true });
type Line = Record<string, unknown>;
function write(name: string, ...lines: Line[]) {
  let seq = 0;
  writeFileSync(
    join(out, `${name}.jsonl`),
    lines.map((l) => `${JSON.stringify("t" in l ? { t: l.t, v: 1, session: "made-up", seq: ++seq, ...l } : l)}\n`).join(""),
  );
}

const hello = { t: "hello", exporter: "0.1.0", stage: 4, off: [] as string[], game: "made-up build", stamp: "00000001", slowUs: 310, slowWhat: "sheet" };
const now = { t: "now", doing: "play", save: 1, day: 3, minutes: 1307, money: 1240, health: [3, 4], morale: [2, 5], level: 6, points: 1 };

const item = (amount: number, name: string) => ({ amount, kind: "item", name });
const base = [3, 5, 2, 4];
const changes: Record<number, { rank?: number; because?: Line[]; signature?: boolean }> = {
  0: { rank: 1 },
  3: { because: [item(1, "Theatre scarf")] },
  5: { rank: 2 },
  7: { rank: 1, signature: true, because: [item(1, "Moth-eaten jacket"), { amount: 1, kind: "thought", name: "A Town Is a Kind of Weather" }] },
  8: { because: [{ amount: -1, kind: "thought", name: "Everyone Is Furniture" }] },
  12: { rank: 1, because: [{ amount: 1, kind: "drug" }] },
  15: { because: [item(2, "Jacket with somebody else's name sewn into the collar")] },
  21: { because: [item(-1, "Rubber boots"), item(1, "Racing gloves")] },
};
const sheet = {
  t: "sheet",
  save: 1,
  attributes: base,
  skills: Array.from({ length: 24 }, (_, i) => {
    const { rank = 0, because = [], signature } = changes[i] ?? {};
    const from = base[Math.floor(i / 6)]!;
    return { value: from + rank + because.reduce((all, b) => all + (b.amount as number), 0), base: from, rank, ...(signature && { signature }), because };
  }),
};
const tasks = {
  t: "tasks",
  save: 1,
  list: [
    { id: "a", name: "Return the borrowed umbrella", text: "It was raining when you left. It still is.", state: "done", day: 1, minutes: 560 },
    {
      id: "b",
      name: "Find out who rings the bell at night",
      text: "Nobody admits to hearing it. You did.",
      state: "open",
      day: 1,
      minutes: 640,
      steps: [
        { name: "Ask the night porter", done: true },
        { name: "Climb the tower", done: false },
      ],
    },
    { id: "c", name: "Pay for the broken window", text: "The bill is on the counter, under a glass.", state: "open", timed: true, day: 2, minutes: 485 },
    { id: "d", name: "Learn to whistle", state: "open", day: 2, minutes: 900 },
    {
      id: "e",
      name: "Bring the fisherman's dog home before the tide takes the path away again",
      text: "She answers to three names.",
      state: "open",
      day: 3,
      minutes: 1020,
      steps: [{ name: "Look under the pier", done: false }],
    },
    { id: "f", name: "Apologise to the chef", state: "cancelled", day: 2, minutes: 1100 },
  ],
};
const thoughts = {
  t: "thoughts",
  save: 1,
  list: [
    { id: "1", name: "A Town Is a Kind of Weather", state: "fixed", effects: ["+1 Inland Empire: You bring a coat"] },
    { id: "2", name: "Everyone Is Furniture", state: "cooking", left: 135, total: 380, effects: ["−1 Empathy: Mind the lamp"] },
    { id: "3", name: "The Long Division of Friends", state: "cooking", left: 12, total: 240, effects: ["−1 Logic: Carry the one"] },
    { id: "4", name: "Museum of Small Regrets", state: "known", total: 300 },
  ],
};
const clothes = {
  t: "clothes",
  save: 1,
  list: [
    { slot: "SHOES", id: "boots", name: "Rubber boots", effects: ["−1 Savoir Faire: Squelch"] },
    { slot: "JACKET", id: "jacket", name: "Moth-eaten jacket", effects: ["+1 Inland Empire: The moths talk"] },
    { slot: "GLOVES", id: "gloves", name: "Racing gloves", effects: ["+1 Savoir Faire: Vroom"] },
    { slot: "NECK", id: "scarf", name: "Theatre scarf", effects: ["+1 Drama: Exit, stage left"] },
    { slot: "HELDLEFT", id: "torch", name: "Bicycle lamp" },
  ],
};
const all = [hello, now, sheet, tasks, thoughts, clothes];
const tap = (name: string) => ({ tap: name });

write("case", ...all);
write("case-finished", ...all, tap("Show finished"));
write("case-first-morning", hello, { ...now, day: 1, minutes: 490, money: undefined, points: 0, health: [1, 1], morale: [1, 1] }, { ...tasks, list: [] });
write("case-reading", hello, now);
write("case-kept-failing", { ...hello, off: ["tasks: it kept failing"] }, now, tasks);
write("case-not-in-this-version", { ...hello, off: ["tasks: GainedTasks"] }, now);
write("case-next-area-loads", ...all, tap("Case"), { t: "now", doing: "loading", save: now.save });
write("skills", ...all, tap("Skills"));
write("skills-why", ...all, tap("Skills"), tap("Inland Empire"));
write("skills-why-long-name", ...all, tap("Skills"), tap("Electrochemistry"));
// One sense of Perception has a bonus of its own, which is not in the number.
write(
  "skills-why-one-sense",
  hello,
  now,
  {
    ...sheet,
    skills: sheet.skills.map((s, i) =>
      i === 19 ? { ...s, because: [{ amount: 3, kind: "thought", name: "The Lighthouse Keeper's Nephew", part: "sight" }] } : s,
    ),
  },
  tap("Skills"),
  tap("Perception"),
);
// A bonus for empty hands is in the number, but not among its parts.
write(
  "skills-why-empty-hands",
  hello,
  now,
  { ...sheet, skills: sheet.skills.map((s, i) => (i === 20 ? { ...s, value: s.value + 2 } : s)) },
  tap("Skills"),
  tap("Reaction Speed"),
);
write(
  "skills-partly-read",
  { ...hello, off: ["sheet: modifiers"] },
  now,
  { ...sheet, attributes: [3, null, 2, 4], skills: sheet.skills.map(({ because: _, ...s }, i) => (i === 9 ? {} : s)) },
  tap("Skills"),
  tap("Logic"),
);
write(
  "skills-high-numbers",
  hello,
  { ...now, points: 12, money: 104250, health: [9, 13], morale: [12, 12] },
  { ...sheet, skills: sheet.skills.map((s) => ({ ...s, value: 14 })) },
  tap("Skills"),
);
write("effects", ...all, tap("Effects"));
write("effects-nothing", hello, now, { ...thoughts, list: [] }, { ...clothes, list: [] }, tap("Effects"));
write(
  "effects-ready",
  hello,
  now,
  {
    ...thoughts,
    list: [
      { ...thoughts.list[1], state: "ready", left: 0 },
      { id: "9", name: "Without a Time", state: "cooking" },
    ],
  },
  { ...clothes, list: [{ slot: "MONOCLE", id: "x", name: "Something from a slot nobody has heard of" }] },
  tap("Effects"),
);
write("effects-half-failed", { ...hello, off: ["thoughts: it kept failing"] }, now, thoughts, clothes, tap("Effects"));
write("other-save-loaded", hello, tasks, { ...now, save: 2 });
write("setup", ...all, tap("Setup"));
write("setup-unknown-version", { ...hello, game: undefined, stamp: "62875a11", off: ["tasks: JournalManager", "clothes: equipment"] }, now, tap("Setup"));
write("start-1-no-window-yet", { ...hello, stage: 1, game: undefined, stamp: undefined, slowUs: undefined, slowWhat: undefined });
write("start-2-title-screen", { ...hello, stage: 3 }, { t: "now", doing: "menu", save: 0 });
write("start-3-loading", { ...hello, stage: 3 }, { t: "now", doing: "loading", save: 1 });
write("start-switched-off", { ...hello, stage: 1, brake: true });
