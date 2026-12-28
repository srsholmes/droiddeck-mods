import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { expect, test } from "vitest";
import type { Game } from "./game.ts";
import { start } from "./start.tsx";

/** What only advice says. A title such as "Hades" or a boon's name can be a fact, so each test looks for its own names too. */
const ADVICE =
  /toward |can finish|can offer|can now|best pick|most useful|unlocks|completes|goes well|look for|needs |closest|good start|suits|aim for|one boon away|after that|get this|part of|avoid|fills your|no duo|rare to be|levels? up|for this run|next boss|you will see|changes|at \d+%|tips|bar \d/i;

/** For a mod's own test: plays every fixture through the real page, once with hints off and once as it is installed. */
export function testHints(game: Game, fixtures: string): void {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const names = readdirSync(fixtures)
    .filter((f) => !f.startsWith("nohints-"))
    .map((f) => f.replace(".jsonl", ""));

  /** Every start is a new page as it is installed, also where the test has storage; hints are then turned off unless wanted. The text leaves out the switch, which has to say what it adds. */
  const play = (name: string, hints = false) => {
    globalThis.localStorage?.clear();
    let say = (_: string) => {};
    let status = (_: BridgeStatus) => {};
    window.droiddeck = {
      info: { appId: null, id: "", version: "", gameFiles: false, commands: false },
      onMessage: (fn) => (say = fn),
      onStatus: (fn) => (status = fn),
      gameFileUrl: (p) => p,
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
    if (!hints) {
      if (page.tabs().length) page.tap("Setup");
      if ([...document.querySelectorAll("button")].some((b) => b.textContent === "Hints: on")) page.tap("Hints: on");
      if (page.tabs().length) page.tap("Now");
    }
    return page;
  };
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
      expect(marks()).toBe(0);
    }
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
