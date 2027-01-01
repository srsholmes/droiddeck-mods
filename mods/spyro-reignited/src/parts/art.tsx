import { useEffect, useState } from "react";
import type { Counted } from "../data/levels.ts";

/** Written out, so that the build finds the classes. The pictures are in main.css. */
const ART = {
  gems: "art art-gem",
  dragons: "art art-dragon",
  eggs: "art art-egg",
  orbs: "art art-orb",
  talismans: "art art-talisman",
  prizes: "art art-ring",
  seal: "art art-seal",
  heap: "art art-heap",
  skill: "art art-star",
} satisfies Record<Counted | string, string>;

export function Art({ name, className = "", ...rest }: { name: keyof typeof ART; className?: string; "data-over"?: boolean }) {
  return <span data-icon aria-hidden className={`${ART[name]} ${className}`} {...rest} />;
}

export const WORD: Record<Counted, readonly [one: string, many: string]> = {
  gems: ["Gems", "Gems"],
  dragons: ["Dragon", "Dragons"],
  eggs: ["Dragon egg", "Dragon eggs"],
  orbs: ["Orb", "Orbs"],
  talismans: ["Talisman", "Talismans"],
  prizes: ["Flight prize", "Flight prizes"],
};

/** From which number on things are new, for a moment after the count went up in the same level. Undefined: nothing is new. */
export function useNew(level: number, found: number): number | undefined {
  const [last, setLast] = useState<{
    level: number;
    found: number;
    from?: number;
  }>({ level, found });
  if (last.level !== level || last.found !== found)
    setLast({
      level,
      found,
      from: last.level === level && found > last.found ? last.found : undefined,
    });
  const { from } = last;
  useEffect(() => {
    if (from === undefined) return;
    const timer = setTimeout(() => setLast((l) => ({ ...l, from: undefined })), 1600);
    return () => clearTimeout(timer);
  }, [from, found]);
  return from;
}
