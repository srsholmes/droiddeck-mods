import type { Gates } from "../art/story.ts";
import { bit } from "./bits.ts";

/** What the story has reached. After Cybranfox's Flags.java (MIT), which follows the game's own tests. */
export interface Story {
  flags: Uint8Array;
  /** Unknown for a moment while an area loads. */
  scenario: number | undefined;
  /** The exit the story points to, -1 for none. */
  exit: number | undefined;
}

export const ALWAYS = 0xffff;

/** Whether a gate is open: one of 512 switches, or a point in the story. */
export function isOpen(gate: number, story: Story | undefined, gates: Gates): boolean {
  if (gate === ALWAYS || gate === 0) return true;
  if (!story) return false;
  const id = gate & 0x3fff;
  if (gate & 0x4000) return passed(gates[id], story.scenario);
  if (id === 0) return true;
  return id !== 1 && id < 512 && bit(story.flags, id);
}

/** Each number of the row that the story has passed turns the answer over; the last one is marked. */
export function passed(row: readonly number[] | undefined, scenario: number | undefined): boolean {
  if (!row || scenario === undefined) return false;
  const now = signed(scenario);
  let open = false;
  for (const word of row) {
    if (now < (word & 0x7fff)) break;
    open = !open;
    if (word & 0x8000) break;
  }
  return open;
}

export const signed = (word: number): number => (word & 0x8000 ? word - 0x10000 : word);
