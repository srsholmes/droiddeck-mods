import { useSyncExternalStore } from "react";

export interface Settings {
  /** "all": game data and guide tips. "facts": game data only. */
  advice: "all" | "facts";
  /** "safe": nothing beyond where the player is. "all": tips may say how a fight ends. */
  story: "safe" | "all";
}

const KEY = "ff9.settings";
const defaults: Settings = { advice: "all", story: "safe" };

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { advice: saved.advice === "facts" ? "facts" : "all", story: saved.story === "all" ? "all" : "safe" };
  } catch {
    return defaults;
  }
}

let current = load();
const listeners = new Set<() => void>();

export function change(next: Partial<Settings>) {
  current = { ...current, ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Not kept for next time; still used now.
  }
  for (const fn of listeners) fn();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export const useSettings = (): Settings => useSyncExternalStore(subscribe, () => current);
