import { road } from "@mods/gta-de";
import type { LinkState } from "@mods/kit";
import { expect, test } from "vitest";
import { worded } from "./words.ts";

const say = (link: LinkState, at: "playing" | "unsupported", otherVersion = false) => {
  const stage = { at, why: at === "unsupported" ? "another build" : undefined };
  return worded(road(link, stage, "the game"), link, stage, otherVersion);
};

test("a taken port, another version and an unknown game have the words of every companion", () => {
  expect(say("port_busy", "playing")).toMatchObject({ title: "Another companion is in the way", live: false });
  expect(say("connected", "playing", true)).toMatchObject({ title: "The companion was updated", live: false });
  expect(say("connected", "unsupported")).toMatchObject({ title: "This game version isn't supported yet", live: false });
  expect(say("connected", "unsupported").text).toContain("another build");
});
test("everything else keeps the road's own words", () => {
  expect(say("connected", "playing")).toEqual(road("connected", { at: "playing" }, "the game"));
  expect(say("stale", "playing").title).toBe("The line went quiet");
});
