import { useSyncExternalStore } from "react";

export interface Settings {
  /** Always show an enemy's health, not only when the game does. */
  health: boolean;
  /** Say where the story goes next without being asked. */
  ahead: boolean;
}

const KEY = "chrono-trigger.settings";
const listeners = new Set<() => void>();
let now: Settings = read();

function read(): Settings {
  try {
    const { health, ahead } = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { health: health === true, ahead: ahead === true };
  } catch {
    return { health: false, ahead: false }; // no storage, or something odd in it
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
