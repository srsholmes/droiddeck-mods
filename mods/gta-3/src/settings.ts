import { readStored, writeStored } from "@mods/kit";
import { useState } from "react";

/** A switch the page remembers, off until the player turns it on. Pages before 0.1.1 kept it under `was`, as the word on or off. */
export function useRemembered(key: string, was: string): [boolean, () => void] {
  const [on, set] = useState(() => readStored(key, onOff, { was }) ?? false);
  return [
    on,
    () => {
      set(!on);
      writeStored(key, !on);
    },
  ];
}

export const onOff = (v: unknown): boolean | undefined => (v === true || v === "on" ? true : v === false || v === "off" ? false : undefined);
