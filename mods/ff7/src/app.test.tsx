// @vitest-environment happy-dom
// The whole page, fed line by line as DroidDeck does.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./app.tsx";
import { mount } from "./companion.ts";
import { change } from "./settings.ts";
import { madeUpTables, toFf7 } from "./testing/made-up.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => {
  vi.useFakeTimers();
  // happy-dom lays nothing out, so give every element the panel's size
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(538);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.tagName === "MAIN" ? 405 : 48;
  });
  // Node's own localStorage hides the one of happy-dom
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
  change({ hints: true }); // most tests are about what they add
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Fields = Record<string, unknown>;
function open() {
  const sent: string[] = [];
  let onMessage = (_: string) => {};
  let onStatus = (_: BridgeStatus) => {};
  const bridge: Partial<DroidDeckBridge> = {
    onMessage: (fn) => (onMessage = fn),
    onStatus: (fn) => (onStatus = fn),
    gameFileUrl: (p) => `/game/${p}`,
    send: (line) => sent.push(line) > 0,
  };
  window.droiddeck = bridge as DroidDeckBridge;
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  let seq = 0;
  const say = (t: string, fields: Fields = {}, session = "one") => act(() => onMessage(JSON.stringify({ t, v: 1, session, seq: ++seq, ...fields })));
  return {
    say,
    sent: () => sent.splice(0).map((l) => (({ c, args }) => `${c} ${JSON.stringify(args)}`)(JSON.parse(l) as { c: string; args: object })),
    raw: (line: object) => act(() => onMessage(JSON.stringify(line))),
    status: (s: BridgeStatus) => act(() => onStatus(s)),
    wait: (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms)),
    text: () => document.body.textContent!,
    tab: () => document.querySelector("[aria-current=page]")?.textContent,
    tap: (label: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent!.includes(label))!.click()),
  };
}
const HELLO = { helper: "0.1.7", supported: true, exe: "ff7_en.exe", entry: "0040b6e0", checks: 10, checksOf: 10 };
const window_ = [[0, 0, 128], [0, 0, 80], [0, 0, 128], [0, 0, 32]]; // prettier-ignore
const cloud = { slot: 0, id: 0, name: "Cloud", level: 9, hp: 301, maxHp: 357, mp: 54, maxMp: 62, weapon: 0, armour: 0, materia: [] };
const party = (more: Fields = {}) => ({ moment: 100, gil: 5, place: "Platform", window: window_, members: [cloud], ...more });
const enemy = (slot: number, type: number, hp: number) => ({ slot, type, hp, maxHp: 100 });
const kind = (type: number, name: string, weak: number) => ({ type, name, level: 5, elements: [[weak, 2]], loot: [] });
const fight = (...enemies: object[]) => ({
  party: [{ slot: 0, hp: 300, maxHp: 357, mp: 54, atb: 0, limit: false }],
  enemies,
  types: [kind(0, "Guard", 0), kind(1, "Hound", 1)],
});

/** A page with a game under way on a field. */
function playing() {
  const page = open();
  page.status("connected");
  page.say("hello", HELLO);
  page.say("mode", { mode: "field", inGame: true });
  page.say("party", party());
  return page;
}

test("from nothing to a game: waiting, connected, ready, playing", () => {
  const page = open();
  expect(page.text()).toContain("Waiting for FINAL FANTASY VII");
  page.status("port_busy");
  expect(page.text()).toContain("Another companion is in the way");
  page.status("connected");
  expect(page.text()).toContain("Waiting for FINAL FANTASY VII"); // no hello yet
  page.say("hello", HELLO);
  page.say("mode", { mode: "title", inGame: false });
  expect(page.text()).toContain("Load a save or start a new game");
  page.say("mode", { mode: "field", inGame: true });
  page.say("party", party());
  expect(page.text()).toContain("Platform");
});

test("another build of the game gets an explanation and nothing else", () => {
  const page = open();
  page.status("connected");
  page.say("hello", { ...HELLO, supported: false, checks: 3 });
  expect(page.text()).toContain("isn't supported yet");
  expect(page.text()).toContain("3 of 10 checks");
  expect(page.tab()).toBeUndefined();
});

test("a fight takes the page over and gives it back; a tapped page holds until the game moves on", () => {
  const page = playing();
  expect(page.tab()).toBe("Map");
  page.say("mode", { mode: "battle", inGame: true });
  expect(page.tab()).toBe("Fight");
  expect(page.text()).toContain("No fight now"); // the swirl: nobody to show yet
  page.say("battle", fight(enemy(4, 0, 50)));
  expect(page.text()).toContain("Guard");
  page.tap("Setup");
  page.say("battle", fight(enemy(4, 0, 40)));
  expect(page.tab()).toBe("Setup");
  page.say("battle", { party: [], enemies: [], types: [] });
  page.say("mode", { mode: "field", inGame: true });
  expect(page.tab()).toBe("Map");
  expect(page.text()).not.toContain("Guard");
  page.say("mode", { mode: "battle", inGame: true });
  expect(page.tab()).toBe("Fight"); // what was tapped in the last fight does not count for this one
});

test("a tapped enemy stays in front until it falls, and one that is down is not offered", () => {
  const page = playing();
  page.say("mode", { mode: "battle", inGame: true });
  page.say("battle", fight(enemy(4, 0, 100), enemy(5, 1, 90)));
  const front = () => document.querySelector("h1")!.textContent;
  expect(front()).toBe("Guard");
  page.tap("Hound");
  expect(front()).toBe("Hound");
  expect(page.text()).toContain("Ice"); // its weak point, not the other's
  page.say("battle", fight(enemy(4, 0, 100), enemy(5, 1, 0)));
  expect(front()).toBe("Guard");
  expect(page.text()).not.toContain("Hound");
});

test("every living enemy can be brought to the front, also the second of a kind", () => {
  const page = playing();
  page.say("mode", { mode: "battle", inGame: true });
  page.say("battle", fight(enemy(4, 0, 100), enemy(5, 1, 90), enemy(6, 1, 80), enemy(7, 1, 70)));
  const front = () => document.querySelector("h1")!.textContent;
  const buttons = () => [...document.querySelectorAll("main button")].map((b) => b.getAttribute("aria-label") ?? b.textContent);
  expect([front(), buttons()]).toEqual(["Guard", ["Hound x3"]]);
  page.tap("Hound");
  expect([front(), buttons()]).toEqual(["Hound A", ["Hound B", "Hound C", "Guard"]]);
  page.tap("C");
  expect([front(), buttons()]).toEqual(["Hound C", ["Hound A", "Hound B", "Guard"]]);
  expect(page.text()).toContain("70");
  page.say("battle", fight(enemy(4, 0, 100), enemy(5, 1, 0), enemy(6, 1, 80), enemy(7, 1, 70)));
  expect(buttons()).toEqual(["Hound B", "Guard"]); // A is down
  page.tap("Guard");
  page.say("battle", fight(enemy(4, 0, 100), enemy(5, 1, 0), enemy(6, 1, 0), enemy(7, 1, 70)));
  expect(buttons()).toEqual(["Hound C"]); // the last one standing by its own name
});

test("the party strip: the bar is HP, the turn is called Time and then Ready, and Limit shows while it can be used", () => {
  const page = playing();
  page.say("mode", { mode: "battle", inGame: true });
  const cloudIs = (now: Fields) => {
    page.say("battle", { ...fight(enemy(4, 0, 50)), party: [{ slot: 0, hp: 119, maxHp: 357, mp: 54, atb: 102, limit: false, ...now }] });
    const footer = document.querySelector("footer")!;
    const bar = (name: string) => footer.querySelector<HTMLElement>(`[aria-label=${name}] > i`)?.style.width;
    return { hp: bar("HP"), time: bar("Time"), words: ["Ready", "Limit"].filter((w) => footer.textContent!.includes(w)) };
  };
  expect(cloudIs({})).toEqual({ hp: `${(119 / 357) * 100}%`, time: "40%", words: [] });
  expect(cloudIs({ atb: 255, limit: true })).toEqual({ hp: `${(119 / 357) * 100}%`, time: undefined, words: ["Ready", "Limit"] });
  expect(cloudIs({ hp: 0, atb: 255, limit: true })).toEqual({ hp: "0%", time: "0%", words: [] }); // down
});

test("an undead: healing hurts it, and a summon as the only answer can be used up", () => {
  const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
  const { attacks, materia } = madeUpTables();
  const page = playing();
  page.say("kernel", { attacks: b64(attacks), materia: b64(materia) });
  page.say("party", party({ members: [{ ...cloud, materia: [[0, 77, 0]] }] }));
  page.say("mode", { mode: "battle", inGame: true });
  page.say("battle", { ...fight(enemy(4, 0, 50)), types: [{ ...kind(0, "Guard", 2), elements: [[9, 6], [2, 2]] }] }); // prettier-ignore
  expect(page.text()).toContain("Cloud has it, if not used up");
  expect(page.text()).toContain("Healing hurts it");
});

test("a menu leaves the map as it was", () => {
  const page = playing();
  page.say("mode", { mode: "menu", inGame: true });
  expect(page.tab()).toBe("Map");
  expect(page.text()).toContain("Platform");
});

test("a menu or a fight on the world map does not bring back the last place's map", () => {
  const page = playing();
  const title = () => document.querySelector("h1")!.textContent;
  expect(title()).toBe("Platform");
  page.say("mode", { mode: "world", inGame: true, world: true });
  expect(title()).toBe("World map");
  page.say("mode", { mode: "menu", inGame: true, world: true });
  expect(title()).toBe("World map");
  page.say("mode", { mode: "battle", inGame: true, world: true });
  page.tap("Map");
  expect(title()).toBe("World map");
  page.say("mode", { mode: "field", inGame: true });
  expect(title()).toBe("Platform");
});

test("says so when the game goes quiet, and recovers with the next heartbeat", async () => {
  const page = playing();
  await page.wait(9000);
  expect(page.text()).toContain("No signal for 0:0");
  expect(page.text()).toContain("Platform");
  page.say("beat");
  expect(page.text()).not.toContain("No signal");
  page.status("waiting"); // the game closed
  expect(page.text()).toContain("Waiting for FINAL FANTASY VII");
});

test("a game started again shows nothing of the last one", () => {
  const page = playing();
  page.say("hello", HELLO, "two");
  expect(page.text()).toContain("Load a save");
  expect(page.text()).not.toContain("Platform");
});

test("a DLL of another version of the package: says to start the game again", () => {
  const page = open();
  page.status("connected");
  page.raw({ t: "hello", v: 2, session: "one", seq: 1, helper: "9.0.0" });
  expect(page.text()).toContain("The companion was updated");
});

test("places kept by an older version still name the exits", () => {
  localStorage.setItem("ff7-places", JSON.stringify([{ id: 200, name: "2F,Store", moment: 5 }]));
  localStorage.setItem("ff7-last-painting", "data:image/jpeg;base64,AAAA");
  const page = open();
  expect(document.body.innerHTML).toContain("data:image/jpeg;base64,AAAA");
  expect(JSON.parse(localStorage.getItem("ff7.places")!)).toEqual([{ id: 200, name: "2F, Store", moment: 5 }]);
  expect(localStorage.getItem("ff7-places")).toBeNull();
  page.status("connected");
});

test("an exit has its name once you have been there, and loses it in a new game", async () => {
  const lines = readFileSync(join(import.meta.dirname, "../fixtures/field-things-left.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l) as Fields & { t: string }); // prettier-ignore
  const scene = lines.filter((l) => l.t?.startsWith("scene"));
  const page = playing();
  const go = async (id: number, rev: number, place: string, moment: number) => {
    page.say("field", { id, rev, you: [10, -80, 0] });
    page.say("party", party({ place, moment }));
    for (const { t, ...s } of scene) page.say(t, { ...s, id, rev, session: "one" });
    await page.wait(3100);
    page.say("beat");
  };
  await go(150, 1, "Quiet Valley", 100);
  expect(page.text()).toContain("Exit");
  await go(200, 2, "2F,Store", 100); // the hut's door leads here
  await go(150, 3, "Quiet Valley", 120);
  expect(page.text()).toContain("2F, Store");
  await go(150, 4, "Quiet Valley", 0);
  expect(page.text()).not.toContain("2F, Store");
  expect(page.text()).toContain("Exit");
});

test("a file that did not come at first is read a little later", async () => {
  const answers = [404, 200];
  const asked = vi.fn(async () => new Response(new Uint8Array(4), { status: answers.shift() ?? 200 }));
  vi.stubGlobal("fetch", asked);
  const page = playing();
  page.say("hello", { ...HELLO, files: { names: "ff7/kernel2.bin" } });
  await page.wait(10);
  page.tap("Setup");
  expect(page.text()).toContain("was not found");
  await page.wait(5100);
  expect(page.text()).not.toContain("was not found");
  expect(page.text()).toContain("not the one we know"); // it was read, and is not a names file
  await page.wait(20_000);
  expect(asked).toHaveBeenCalledTimes(2); // reading the same file again would not help
});

test("Setup names a file that could not be read", async () => {
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
  const page = playing();
  page.say("hello", { ...HELLO, files: { names: "ff7/kernel2.bin" } });
  await page.wait(10);
  page.tap("Setup");
  expect(page.text()).toContain("ff7/kernel2.bin was not found");
});

test("names come from the game's memory, where a mod's own are, before the file", async () => {
  const page = playing();
  page.say("mode", { mode: "battle", inGame: true });
  const guard = { ...kind(0, "Guard", 0), elements: [[4, 5], [5, 5], [1, 4], [0, 6], [2, 6]], loot: [[160, 0]] }; // prettier-ignore
  page.say("battle", { ...fight(enemy(4, 0, 50)), types: [guard] });
  expect(page.text()).toContain("Has something to steal"); // not known yet
  const text = (word: string) => btoa(String.fromCharCode(2, 0, ...toFf7(word)));
  page.say("names", { attacks: text("Thundaga"), items: text("Tonic"), weapons: text("-"), armour: text("-"), accessories: text("-"), materia: text("-") });
  expect(page.text()).toContain("Steal Tonic");
  expect(page.text()).toContain("Fire and Lightning heal it");
  expect(page.text()).toContain("Poison and Gravity do nothing");
  page.tap("Setup");
  expect(page.text()).not.toContain("was not found");
});

/** Every message of a fixture, without the taps. */
const recorded = (name: string) =>
  readFileSync(join(import.meta.dirname, `../fixtures/${name}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l) as Fields & { t?: string }).filter((l) => l.t); // prettier-ignore

test("as it opens the page tells nothing the game has not shown; Hints brings it all, and is remembered", () => {
  localStorage.removeItem("ff7.settings");
  change({ hints: false });
  const page = open();
  page.status("connected");
  const words = () => [page.text(), ...[...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label"))].join(" ");

  for (const line of recorded("field-standing-at-the-bottom")) page.raw(line);
  expect(words()).toContain("Quiet Valley");
  expect(words()).toContain("1,250 gil");
  expect(words()).not.toMatch(/Item|Materia|Exit|World map|Save point|left to take|closes? for good|Nothing left/);

  for (const line of recorded("fight-boss")) page.raw({ ...line, session: "two" });
  expect(words()).toContain("Iron Walker");
  expect(words()).toContain("301");
  expect(words()).not.toMatch(/860|1,200|Weak|weak|Tip|Lightning|Poison|steal|drop|From behind/);

  page.tap("Hints are off");
  expect(words()).toMatch(/860.*Tip: use.*Weak to Lightning.*From behind/s);
  expect(JSON.parse(localStorage.getItem("ff7.settings")!)).toEqual({ hints: true });
  page.tap("Map");
  expect(words()).toMatch(/left to take/);
  page.tap("Setup");
  page.tap("On");
  page.tap("Map");
  expect(words()).not.toMatch(/left to take/);
});

test("boosters: nothing is sent before a tap, the game says what is on, and a reset wants two taps", async () => {
  const page = playing();
  page.tap("Boost");
  expect(page.text()).toContain("One moment");
  page.say("boosters", { state: "ok", speed: 1, on: ["voice"], can: ["speed", "calm", "attack", "voice", "reset"] });
  expect(page.sent()).toEqual([]);
  page.tap("x1.5");
  page.tap("No fights");
  page.tap("Voices go on");
  page.tap("Skip film"); // not possible now
  expect(page.sent()).toEqual(['speed {"times":1.5}', 'boost {"name":"calm","on":true}', 'boost {"name":"voice","on":false}']);
  page.tap("Title screen");
  await page.wait(4100);
  page.tap("Title screen");
  page.tap("Tap again"); // a double tap
  expect(page.sent()).toEqual([]);
  await page.wait(600);
  page.tap("Tap again");
  expect(page.sent()).toEqual(['press {"what":"reset"}']);
  expect(page.text()).not.toContain("Boost on");
  page.say("boosters", { state: "ok", speed: 1.5, on: [], can: ["speed"] });
  page.tap("Map");
  expect(page.text()).toContain("Boost on");
  page.say("boosters", { state: "off", on: [], can: [] });
  page.tap("Boost");
  expect(page.text()).toContain("No boosters");
});
