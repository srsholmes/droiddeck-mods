import { useSyncExternalStore } from "react";
import { readStored, writeStored } from "./stored.ts";

/**
 * The player's choices, kept on the device. Call once per mod, in src/settings.ts:
 *   export const { useSettings, change } = createSettings("my-game.settings", { ahead: false });
 *
 * `check` picks the usable part of what was stored; what it leaves out keeps its default. Without it a stored field
 * counts when it has the same type as its default, so pass one when a text field allows only certain words.
 */
export function createSettings<T extends object>(
  key: string,
  defaults: T,
  check: (value: Partial<Record<keyof T, unknown>>) => Partial<T> = sameTypes(defaults),
) {
  const stored = readStored(key, (v) => (typeof v === "object" && v !== null && !Array.isArray(v) ? check(v) : undefined));
  let now: T = { ...defaults, ...known(stored ?? {}) };
  const listeners = new Set<() => void>();
  const get = () => now;
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  };
  return {
    get,
    /** All settings; the component draws again when one changes. */
    useSettings: (): T => useSyncExternalStore(subscribe, get),
    change(part: Partial<T>): void {
      now = { ...now, ...part };
      writeStored(key, now);
      for (const fn of listeners) fn();
    },
  };
}

const known = <T extends object>(part: Partial<T>) => Object.fromEntries(Object.entries(part).filter(([, v]) => v !== undefined)) as Partial<T>;

function sameTypes<T extends object>(defaults: T) {
  return (value: Partial<Record<keyof T, unknown>>) =>
    Object.fromEntries((Object.keys(defaults) as (keyof T)[]).filter((k) => typeof value[k] === typeof defaults[k]).map((k) => [k, value[k]])) as Partial<T>;
}
