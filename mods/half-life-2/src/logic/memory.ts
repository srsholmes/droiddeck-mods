import { readStored, writeStored } from "@mods/kit";
import { useEffect, useState } from "react";

const names = (value: unknown) => (Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : undefined);

/** A small set of names the page remembers on this device. `was`: the key's earlier name. Without storage it still works, for this session. */
export function useRemembered(key: string, was: string) {
  const [kept, keep] = useState<ReadonlySet<string>>(() => new Set(readStored(key, names, { was })));
  useEffect(() => writeStored(key, [...kept]), [key, kept]);
  return {
    names: kept,
    add: (more: readonly string[]) => keep((old) => (more.every((m) => old.has(m)) ? old : new Set([...old, ...more]))),
    remove: (name: string) => keep((old) => new Set([...old].filter((x) => x !== name))),
  };
}
