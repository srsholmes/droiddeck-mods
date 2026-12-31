import { readStored, writeStored } from "@mods/kit";
import { useEffect, useState } from "react";
import { knownNow, type Weapon } from "../logic/arms.ts";

const KEY = "bioshock-2.ammo";
const texts = (value: unknown) => (Array.isArray(value) && value.every((id) => typeof id === "string") ? (value as string[]) : undefined);

/** The kinds of ammunition the player has had by now, also those used up since. For App: they are learned on every tab. */
export function useKnownAmmo(weapons: readonly Weapon[] | undefined, level: string | undefined): readonly string[] {
  const [stored, setStored] = useState<readonly string[]>(() => readStored(KEY, texts) ?? []);
  const known = knownNow(stored, weapons ?? [], level);
  useEffect(() => {
    if (known === stored) return;
    writeStored(KEY, known);
    setStored(known);
  }, [known, stored]);
  return known;
}
