import type { Names } from "../art/battle.ts";

export interface Line {
  slot: number;
  on: boolean;
  when: number;
  act: number;
}
export interface Told {
  slot: number;
  on: boolean;
  when: string;
  act: string;
  /** How many of the item are left; undefined when it uses none. */
  left: number | undefined;
}
const NONE = 0xffff;
const ATTACK = 0x96;

/** The item a gambit uses up; the numbers in between are not used by the game. */
export const itemOf = (act: number): number | undefined => (act >= 0x52 && act <= 0x91 && !(act >= 0x6f && act <= 0x7b) ? act - 0x52 : undefined);

/** One line of a gambit list in words. What has no name is called so, never guessed. */
export function tell(line: Line, names: Names | undefined, items: readonly number[] | undefined): Told {
  const item = itemOf(line.act);
  const act =
    line.act === NONE
      ? "—"
      : (names?.actions.get(line.act) ??
        (item !== undefined ? names?.things.get(item) : undefined) ??
        (line.act === ATTACK ? "Attack" : item !== undefined ? "An item" : "An action"));
  return {
    slot: line.slot,
    on: line.on,
    when: line.when === NONE ? "No target" : (names?.conditions.get(line.when) ?? "A target"),
    act,
    left: item === undefined ? undefined : items?.[item],
  };
}
/** Turned on, but the item has run out: the game passes over it without a word. */
export const isIdle = (t: Told): boolean => t.on && t.left === 0;
