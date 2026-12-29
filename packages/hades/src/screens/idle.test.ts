import { expect, test } from "vitest";
import type { Hello } from "../protocol.ts";
import { linkWords } from "@mods/ui";
import { checks, headline, nothingToSay } from "./idle.tsx";

const game = { name: "Hades II", home: "the Crossroads" };
const hello: Hello = { game: "hades2", exporter: "0.1.0", state: "ok", build: "1", tested: "1" };
const done = (...args: Parameters<typeof checks>) => checks(...args).map((c) => c.done);

test("the list shows which link of the chain is missing", () => {
  expect(done({ link: "waiting" }, "Reading game art")).toEqual([false, false, false, false, false]);
  expect(done({ link: "connected", hello }, "Game art ready")).toEqual([true, true, false, false, true]);
  expect(checks({ link: "connected", hello: { ...hello, build: "2" } }, "")[1]!.text).toContain("game build 2 (tested with 1)");
  expect(checks({ link: "connected", problem: "run: hp" }, "").at(-1)!.text).toBe("Not understood: run: hp");
});

test("between runs the list goes away when all is well, but not on a build of the game the mod was not tested with", () => {
  const quiet = (more: Partial<Hello>, art = "Game art ready") => {
    const known = {
      link: "connected" as const,
      hello: { ...hello, ...more },
      rules: { traits: { A: {} }, req: {}, gods: {} },
      context: { where: "house" as const, paused: false },
      run: { active: false, traits: [], gods: [], pins: [], eligible: {} },
    };
    return nothingToSay(known, checks(known, art));
  };
  expect(quiet({})).toBe(true);
  expect(quiet({ build: "2" })).toBe(false);
  expect(quiet({ build: undefined })).toBe(true); // unknown is not another one
  expect(quiet({}, "Reading game art")).toBe(false);
});

test("one sentence for every state without a run", () => {
  const title = (k: Parameters<typeof headline>[1], otherVersion = false) => headline(game, k, linkWords(k.link, game.name, { otherVersion })).title;
  expect(title({ link: "waiting" })).toBe("Waiting for Hades II");
  expect(title({ link: "connected" })).toBe("The mod does not answer");
  expect(title({ link: "port_busy", hello })).toBe("Another companion is in the way");
  expect(title({ link: "connected" }, true)).toBe("The companion was updated");
  expect(title({ link: "connected", hello: { ...hello, state: "unsupported" } })).toBe("This game version isn't supported yet");
  expect(title({ link: "connected", hello: { ...hello, state: "stopped" } })).toBe("Live data stopped");
  expect(title({ link: "connected", hello, context: { where: "house", paused: false } })).toBe("Back at the Crossroads");
});
