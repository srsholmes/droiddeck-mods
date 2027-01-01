import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { Game } from "./game.ts";
import { start } from "./start.tsx";

/** What only advice says. A title such as "Hades" or a boon's name can be a fact, so each test looks for its own names too. */
const ADVICE =
  /toward |can unlock|can offer|can now|best pick|most useful|unlocks|completes|look for|needs |closest|good start|suits|aim for|one boon away|after that|get this|avoid|fills your|levels? up|gains the most|weaker than|loses |(?:superb|strong|fair|weak|poor) blessing|for this run|next boss|you will see|changes|at \d+%|tips|bar \d/i;

/** Pages are left open, so their timers must not run by themselves: one that fires after the last test finds no window. */
function withStillClock(): void {
  beforeAll(() => void vi.useFakeTimers());
  afterAll(() => void vi.useRealTimers());
}

/** Every start is a new page as it is installed, also where the test has storage, unless `store` holds choices. The text leaves out the switch, which has to say what it adds. */
function open(game: Game, fixtures: string, name: string, store: Record<string, unknown> = {}) {
  // Not every version of Node and the test's document have a storage of their own.
  const kept = new Map(Object.entries(store).map(([key, value]) => [key, JSON.stringify(value)]));
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
  const sent: string[] = [];
  let say = (_: string) => {};
  let status = (_: BridgeStatus) => {};
  window.droiddeck = {
    info: { appId: null, id: "", version: "", gameFiles: false, commands: true },
    onMessage: (fn) => (say = fn),
    onStatus: (fn) => (status = fn),
    gameFileUrl: (p) => p,
    send: (text) => (sent.push(text), true),
  } as Partial<DroidDeckBridge> as DroidDeckBridge;
  document.body.innerHTML = '<div id="app"></div>';
  act(() => start(game));
  const lines = readFileSync(join(fixtures, `${name}.jsonl`), "utf8").split("\n");
  act(() => {
    status("connected");
    for (const line of lines) if (line.includes('"t":')) say(line);
  });
  const page = {
    tabs: () => [...document.querySelectorAll("nav button")].map((b) => b.textContent!.replace("Follow game", "")),
    tap: (text: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent!.replace("Follow game", "") === text)!.click()),
    read: () => {
      const copy = document.body.cloneNode(true) as HTMLElement;
      copy.querySelector("[aria-pressed]")?.parentElement?.remove();
      return copy.textContent!;
    },
  };
  return { ...page, sent, say: (line: object) => act(() => say(JSON.stringify(line))) };
}

/** For a mod's own test: plays every fixture through the real page, once with hints off and once as it is installed. */
export function testHints(game: Game, fixtures: string): void {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  withStillClock();
  const names = readdirSync(fixtures)
    .filter((f) => f.endsWith(".jsonl") && !f.startsWith("nohints-"))
    .map((f) => f.replace(".jsonl", ""));

  /** Hints are turned off unless wanted. */
  const play = (name: string, hints = false) => {
    const page = open(game, fixtures, name);
    if (!hints) {
      if (page.tabs().length) page.tap("Setup");
      if ([...document.querySelectorAll("button")].some((b) => b.textContent === "Hints: on")) page.tap("Hints: on");
      if (page.tabs().length) page.tap("Now");
    }
    return page;
  };
  /** The lines of the ratings. The shortest could be a fact, such as a boon's name. */
  const reasons = Object.values(game.advice.ratings).flatMap((r) => (r.why.length > 12 ? [r.why] : []));
  const marks = () => document.querySelectorAll(".best, .next-glow, .bar > i, [data-over], .bg-accent").length;

  test.each(names)("%s: no advice with hints off", (name) => {
    const page = play(name);
    const tabs = page.tabs();
    if (tabs.length) expect(tabs).toEqual(["Now", "Boons", "Setup"]);
    for (const tab of [undefined, ...tabs]) {
      if (tab) page.tap(tab);
      expect(page.read()).not.toMatch(/hit a problem/);
      expect(page.read().length).toBeGreaterThan("NowBoonsSetup".length);
      expect(page.read()).not.toMatch(ADVICE);
      expect(reasons.filter((why) => page.read().includes(why))).toEqual([]);
      expect(marks()).toBe(0);
    }
  });

  test("before the harder version of a boss nothing is said that only holds for the usual one", () => {
    const run = JSON.parse(
      readFileSync(join(fixtures, "next-boss.jsonl"), "utf8")
        .split("\n")
        .find((l) => l.includes("nextBoss"))!,
    ) as { nextBoss: string; seq: number };
    const { name, phases } = game.bosses.find((b) => b.id === run.nextBoss)!;
    const page = play("next-boss", true);
    for (const { title } of phases) expect(page.read()).toContain(title);
    page.say({ ...run, seq: run.seq + 100, nextBossHarder: true });
    expect(page.read()).toContain(name);
    expect(page.read()).toContain("The harder version");
    expect(page.read()).not.toContain("The fight changes at");
    for (const { title } of phases) expect(page.read()).not.toContain(title);
  });

  test("with hints off a boss is not named before the fight, and in it there is only the bar", () => {
    const { nextBoss } = JSON.parse(
      readFileSync(join(fixtures, "next-boss.jsonl"), "utf8")
        .split("\n")
        .find((l) => l.includes("nextBoss"))!,
    ) as { nextBoss: string };
    const name = game.bosses.find((b) => b.id === nextBoss)!.name;
    const before = play("next-boss");
    expect(before.read()).not.toContain(name);
    before.tap("Setup");
    before.tap("Hints: off");
    before.tap("Now");
    expect(before.read()).toContain(name);

    const fight = play("fight");
    const all = game.bosses.flatMap((b) => b.phases.flatMap((p) => [p.title, p.advice, ...p.moves.flatMap((m) => [m.name, m.advice])]));
    expect(all.filter((words) => fight.read().includes(words))).toEqual([]);
    expect(document.querySelector('[role="meter"]')).not.toBeNull();
    expect(fight.read()).not.toContain("%");
    fight.tap("Setup");
    fight.tap("Hints: off");
    fight.tap("Now");
    expect(all.some((words) => fight.read().includes(words))).toBe(true);
  });

  test("as installed: the goal, reasons and picks", () => {
    const seen = names.map((name) => {
      const page = play(name, true);
      if (!page.tabs().length) return "";
      expect(page.tabs()).toEqual(["Now", "Build", "Boss", "Setup"]);
      page.tap("Now");
      const now = page.read();
      page.tap("Build");
      return now + page.read();
    });
    const wanted = ["Best pick", "Unlocks ", "Look for ", "Next boss", "Have it"];
    expect(wanted.filter((words) => !seen.some((text) => text.includes(words)))).toEqual([]);
  });
}

/** For a mod's own test: what the page draws and what it asks the game to hide, for each choice in Setup. */
export function testDisplay(game: Game, fixtures: string): void {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  withStillClock();
  const at = (choice: object) => ({ [`${game.id}.places`]: choice });
  const asked = (page: ReturnType<typeof open>) => (JSON.parse(page.sent.at(-1)!) as { c: string; args: { parts: string[] } }).args.parts;
  const health = () => document.querySelector('[aria-label="Health"]');
  const strip = () => document.querySelector('[aria-label="How you are doing"]');
  const withoutHints = { [`${game.id}.settings`]: { hints: false } };

  test("as installed the game hides nothing and no screen has the strip", () => {
    for (const name of ["run", "doors", "offer", "fight", "next-boss", "build"]) {
      expect(asked(open(game, fixtures, name))).toEqual([]);
      expect(strip()).toBeNull();
    }
  });

  test("what is on top only is gone from this page, and what stays still works", () => {
    open(game, fixtures, "run", at({ health: "top" }));
    expect(health()).toBeNull();
    expect(document.querySelectorAll("ul li").length).toBe(Object.keys(game.slots).length);
    open(game, fixtures, "run", at({ boons: "top" }));
    expect(health()).not.toBeNull();
    expect(document.querySelectorAll("ul li").length).toBe(0);
    const none = at({ health: "top", boons: "top", money: "top" });
    for (const name of ["run", "fight"]) {
      const page = open(game, fixtures, name, { ...none, ...withoutHints });
      expect(health()).toBeNull();
      expect(asked(page)).toEqual([]);
      expect(page.read()).not.toMatch(/hit a problem/);
    }
  });

  test("health taken off the game's screen is on every screen of a run", () => {
    for (const name of ["run", "doors", "offer", "fight", "next-boss", "build"]) {
      for (const hints of [true, false]) {
        const page = open(game, fixtures, name, { ...at({ health: "bottom" }), ...(!hints && withoutHints) });
        expect(asked(page)).toEqual(["health"]);
        for (const tab of page.tabs()) {
          page.tap(tab);
          expect(document.querySelectorAll('[aria-label="Health"]').length, `${name}, ${tab}`).toBe(1);
        }
      }
    }
    expect(open(game, fixtures, "between-runs", at({ health: "bottom" })).sent.map((l) => JSON.parse(l).args.parts)).toEqual([[]]);
  });

  test("Setup changes it, and says so when the game did not do it", () => {
    const page = open(game, fixtures, "run");
    page.tap("Setup");
    const press = (label: string) => act(() => document.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click());
    press("Money: Bottom");
    expect(asked(page)).toEqual(["money"]);
    expect(page.read()).not.toContain("could not hide");
    act(() => void vi.advanceTimersByTime(5000));
    expect(page.read()).toContain("could not hide this, so it still shows it: Money");
    const session = readFileSync(join(fixtures, "run.jsonl"), "utf8").match(/"session":\s*"([^"]+)"/)![1];
    page.say({ t: "context", v: 1, session, seq: 999, where: "run", hidden: ["money"] });
    act(() => void vi.advanceTimersByTime(100));
    expect(page.read()).not.toContain("could not hide");
    press("Money: Both");
    expect(asked(page)).toEqual([]);
  });

  test("health that the game hides itself has no number here", () => {
    const page = open(game, fixtures, "run");
    const run = readFileSync(join(fixtures, "run.jsonl"), "utf8")
      .split("\n")
      .filter((l) => l.includes('"t":"run"') || l.includes('"t": "run"'))
      .map((l) => JSON.parse(l) as Record<string, unknown>)
      .at(-1)!;
    const { hp, maxHp, ...rest } = run;
    expect(health()!.textContent).toContain(`${hp}`);
    page.say({ ...rest, seq: 999, hpHidden: true });
    expect(health()!.textContent).toContain("hidden by a boon");
    expect(health()!.textContent).not.toContain(`${maxHp}`);
    expect(health()!.getAttribute("aria-valuenow")).toBeNull();
  });
}

/** For a mod's own test: the ratings and guides hang together. That every id is the game's was checked against its scripts when they were written. */
export function testAdvice({ advice }: Game): void {
  const { ratings, guides } = advice;
  test("every rating has a tier and a line that fits", () => {
    expect(Object.entries(ratings).filter(([, r]) => !"SABCD".includes(r.tier) || r.why.length < 3 || r.why.length > 42)).toEqual([]);
  });
  test("each of the 24 Aspects has one guide, made of rated choices", () => {
    expect(new Set(guides.map((g) => g.aspectId)).size).toBe(24);
    expect(guides).toHaveLength(24);
    expect(new Set(guides.filter((g) => g.base).map((g) => g.weaponId)).size).toBe(6);
    for (const g of guides) {
      const good = [...g.want, ...g.goals, ...g.hammers];
      expect(new Set(good).size, g.aspectId).toBe(good.length);
      expect(
        good.filter((id) => !ratings[id] || g.avoid.includes(id)),
        g.aspectId,
      ).toEqual([]);
      expect(g.goals.length, g.aspectId).toBeGreaterThan(0);
      expect(
        g.goals.filter((id) => "CD".includes(ratings[id]!.tier)),
        g.aspectId,
      ).toEqual([]);
    }
  });
}
