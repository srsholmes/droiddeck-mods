import type { Files, Hello, Stage } from "../protocol.ts";

export interface Check {
  name: string;
  /** yes: works. no: does not, `note` says why. wait: not known yet. */
  state: "yes" | "no" | "wait";
  note?: string;
}

/** Without these, things to collect are missing from the list or from the map. */
const COLLECT = ["pickups", "tags", "tag-count"];

/** What works, for the Setup screen. seen: what has arrived in this game; for collect, at least one group. */
export function checks(
  hello: Hello | undefined,
  stage: Stage | undefined,
  files: Files | undefined,
  seen: Record<"player" | "status" | "blips" | "collect", boolean>,
): Check[] {
  const playing = stage?.at === "playing";
  const missing = hello?.build ? hello.missing : [];
  const others = missing.filter((n) => !["players", "radar", ...COLLECT].includes(n));
  const topic = (name: string, there: boolean, needs: string[]): Check => {
    const gone = missing.filter((n) => needs.includes(n));
    if (gone.length) return { name, state: "no", note: there ? `some can't be read in this version: ${gone.join(", ")}` : "can't be read in this version" };
    if (there) return { name, state: "yes" };
    return playing ? { name, state: "no", note: "nothing came" } : { name, state: "wait" };
  };
  const file = (name: string, state?: Files["map"], why?: string): Check =>
    state === "ready" ? { name, state: "yes" } : state === "failed" ? { name, state: "no", note: why } : { name, state: "wait" };
  return [
    topic("Your place", seen.player, ["players"]),
    topic("Status", seen.status, ["players"]),
    topic("Markers", seen.blips && !hello?.missing.includes("radar"), ["radar"]), // given up: the list is empty, and radar is named
    topic("Collectibles", seen.collect, COLLECT),
    ...(others.length ? [{ name: "Other values", state: "no", note: `not found in this version: ${others.join(", ")}` } as const] : []),
    file("The game's map", files?.map, files?.mapWhy),
    file("The game's pictures", files?.art, files?.artWhy),
  ];
}
