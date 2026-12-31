import { useState } from "react";

const kept = new Map<string, unknown>();

/** As useState, for what the player chose: it is still there after another tab or a loading screen. */
export function useKept<T>(name: string, first: T): [T, (value: T) => void] {
  const [value, set] = useState(() => (kept.has(name) ? (kept.get(name) as T) : first));
  return [
    value,
    (next) => {
      kept.set(name, next);
      set(next);
    },
  ];
}
