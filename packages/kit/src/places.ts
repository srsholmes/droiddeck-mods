import { createSettings } from "./settings.ts";

/** Where the player wants to see a part of the game's screen: on the game's own screen, on this page, or on both. */
export type Place = "both" | "top" | "bottom";

/** What can be chosen for a part. The first is the one it starts with. A part that the game cannot hide offers no "bottom". */
export type Choices = readonly [Place, ...Place[]];

/**
 * The parts shown on both screens, and where the player wants each. Call once per mod, in src/settings.ts:
 *   export const places = createPlaces("my-game.places", { health: ["both", "top", "bottom"], map: ["both", "top"] });
 *
 * On the page `places.useOnPage("health")` says whether to draw it. For the game side, `useHiddenAbove` lists what to
 * hide there; send that with `useTellGame`. A stored choice that is no longer offered counts as the first one.
 */
export function createPlaces<P extends string>(key: string, parts: Readonly<Record<P, Choices>>) {
  const names = Object.keys(parts) as P[];
  const settings = createSettings<Record<P, Place>>(
    key,
    Object.fromEntries(names.map((p) => [p, parts[p][0]])) as Record<P, Place>,
    (stored) => Object.fromEntries(names.filter((p) => parts[p].includes(stored[p] as Place)).map((p) => [p, stored[p]])) as Partial<Record<P, Place>>,
  );
  const hidden = (now: Record<P, Place>) => names.filter((p) => now[p] === "bottom");
  return {
    parts,
    names,
    get: settings.get,
    usePlaces: settings.useSettings,
    useOnPage: (part: P): boolean => settings.useSettings()[part] !== "top",
    useHiddenAbove: (): P[] => hidden(settings.useSettings()),
    move(part: P, place: Place): void {
      if (parts[part].includes(place)) settings.change({ [part]: place } as unknown as Partial<Record<P, Place>>);
    },
  };
}
export type Places<P extends string = string> = ReturnType<typeof createPlaces<P>>;
