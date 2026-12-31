import type { Direction, Gates } from "../art/story.ts";
import { isOpen, signed, type Story } from "./gates.ts";

/** The game's own line about where to go: the last one whose time has come and whose gate is open. */
export function direction(all: readonly Direction[], story: Story | undefined, gates: Gates): string | undefined {
  if (story?.scenario === undefined) return undefined;
  const now = signed(story.scenario);
  return all.filter((d) => now >= d.from && isOpen(d.gate, story, gates)).at(-1)?.text;
}
