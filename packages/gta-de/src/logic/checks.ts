import type { Files, Hello, Stage } from "../protocol.ts";

export interface Check {
  name: string;
  /** yes: works. no: does not, `note` says why. wait: not known yet. */
  state: "yes" | "no" | "wait";
  note?: string;
}

/** What works, for the Setup screen. seen: what has arrived in this game; for collect, at least one group. */
export function checks(
  hello: Hello | undefined,
  stage: Stage | undefined,
  files: Files | undefined,
  seen: Record<"player" | "status" | "blips" | "collect", boolean>,
): Check[] {
  const playing = stage?.at === "playing";
  const topic = (name: string, there: boolean, needs: string[]): Check => {
    if (there) return { name, state: "yes" };
    if (hello?.build && needs.some((n) => hello.missing.includes(n))) return { name, state: "no", note: "can't be read in this version" };
    return playing ? { name, state: "no", note: "nothing came" } : { name, state: "wait" };
  };
  const file = (name: string, state?: Files["map"], why?: string): Check =>
    state === "ready" ? { name, state: "yes" } : state === "failed" ? { name, state: "no", note: why } : { name, state: "wait" };
  return [
    topic("Your place", seen.player, ["players"]),
    topic("Status", seen.status, ["players"]),
    topic("Markers", seen.blips && !hello?.missing.includes("radar"), ["radar"]), // given up: the list is empty, and radar is named
    topic("Collectibles", seen.collect, ["pickups", "tags"]),
    file("The game's map", files?.map, files?.mapWhy),
    file("The game's pictures", files?.art, files?.artWhy),
  ];
}
