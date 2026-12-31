import { attributes } from "../data/skills.ts";
import { paint, type Ground } from "./paint.ts";

/** Night over a wet street: ink blue, rust and a little lamp light. */
const STREET: Ground = {
  colours: [
    [13, 15, 20],
    [24, 31, 40],
    [52, 34, 30],
    [98, 50, 33],
  ],
  angle: 0.5,
  seed: 41,
};
const PAPER: Ground = {
  colours: [
    [214, 203, 178],
    [217, 206, 181],
    [221, 210, 186],
    [224, 214, 191],
  ],
  angle: 0.1,
  seed: 7,
};
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const times = (c: readonly number[], n: number) => c.map((x) => Math.min(255, Math.round(x * n))) as [number, number, number];

const made = new Map<string, string>();
const once = (name: string, make: () => string) => {
  const known = made.get(name) ?? make();
  made.set(name, known);
  return known;
};

export const street = () => once("street", () => paint(538, 468, STREET));
export const paper = () => once("paper", () => paint(400, 300, PAPER));
/** The wall behind the six portraits of an attribute, in its colour. */
export const wall = (attribute: number) =>
  once(`wall${attribute}`, () => {
    const colour = rgb(attributes[attribute]!.colour);
    return paint(540, 90, {
      colours: [times(colour, 0.2), times(colour, 0.34), times(colour, 0.5), times(colour, 0.85)],
      angle: 1.1 + attribute * 0.4,
      seed: 90 + attribute,
    });
  });
