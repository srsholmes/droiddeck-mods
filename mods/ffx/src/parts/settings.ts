import { useSyncExternalStore } from "react";

export interface Settings {
  /** When the page may tell an enemy's weakness and health. */
  weakness: "always" | "scan";
  /** Whether it may name what lies ahead in the story. */
  ahead: boolean;
}

const KEY = "ffx.settings";
const listeners = new Set<() => void>();
let now: Settings = { weakness: "always", ahead: false, ...read() };

function read(): Partial<Settings> {
  try {
    const { weakness, ahead } = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { ...(weakness === "scan" && { weakness }), ...(ahead === true && { ahead }) };
  } catch {
    return {}; // no storage, or something odd in it: the defaults
  }
}

export function change(next: Partial<Settings>) {
  now = { ...now, ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {
    /* it holds until the page closes */
  }
  for (const fn of listeners) fn();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const useSettings = () => useSyncExternalStore(subscribe, () => now);
