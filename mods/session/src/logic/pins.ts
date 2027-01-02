import { v } from "@mods/kit";
import type { Spot3 } from "./place.ts";

/** A place somebody marked. */
export const pin = v.object({
  id: v.pipe(v.number(), v.integer(), v.minValue(0)),
  at: v.tuple([v.number(), v.number(), v.number()]),
  name: v.pipe(v.string(), v.maxLength(24)),
});
export type Pin = v.InferOutput<typeof pin>;
/** By level. */
export type Pins = Readonly<Record<string, readonly Pin[]>>;
export const PINS_MOST = 40;
/** Names without typing. */
export const PIN_NAMES = ["Ledge", "Rail", "Stairs", "Gap", "Bank", "Manual", "Ramp", "Line"];

/** Every pin that is still good is kept. */
export const readPins = (value: unknown): Pins | undefined =>
  typeof value !== "object" || value === null || Array.isArray(value)
    ? undefined
    : Object.fromEntries(
        Object.entries(value).flatMap(([level, list]): [string, Pin[]][] => {
          const good = (Array.isArray(list) ? list : []).filter((p): p is Pin => v.is(pin, p)).slice(0, PINS_MOST);
          return good.length ? [[level, good]] : [];
        }),
      );

const round = (n: number) => Math.round(n * 10) / 10;
/** "Spot 3": the lowest number that no pin has. */
function pinAt(pins: readonly Pin[], [x, y, z]: Spot3): Pin {
  let n = 1;
  while (pins.some((p) => p.name === `Spot ${n}`)) n++;
  return { id: 1 + Math.max(0, ...pins.map((p) => p.id)), at: [round(x), round(y), round(z)], name: `Spot ${n}` };
}
export const addPin = (pins: readonly Pin[], at: Spot3): readonly Pin[] => (pins.length < PINS_MOST ? [...pins, pinAt(pins, at)] : pins);
export const namePin = (pins: readonly Pin[], id: number, name: string): readonly Pin[] => pins.map((p) => (p.id === id ? { ...p, name } : p));
export const removePin = (pins: readonly Pin[], id: number): readonly Pin[] => pins.filter((p) => p.id !== id);
