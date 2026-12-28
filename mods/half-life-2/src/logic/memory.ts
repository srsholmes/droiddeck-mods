import { useEffect, useState } from "react";

/** A small set of names the page remembers on this device. Without storage it still works, for this session. */
export function useRemembered(key: string) {
  const [names, setNames] = useState<ReadonlySet<string>>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      return new Set(Array.isArray(saved) ? saved.filter((x) => typeof x === "string") : []);
    } catch {
      return new Set();
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify([...names]));
    } catch {
      // Full or blocked storage: keep it in memory.
    }
  }, [key, names]);
  return {
    names,
    add: (more: readonly string[]) => setNames((old) => (more.every((m) => old.has(m)) ? old : new Set([...old, ...more]))),
    remove: (name: string) => setNames((old) => new Set([...old].filter((x) => x !== name))),
  };
}
