import type { Colour } from "../logic/colours.ts";

/** The crew in the order the game keeps them, with their names and colours as its CREW page has them (Graphics.cpp). */
export const CREW: readonly { name: string; colour: Colour }[] = [
  { name: "Viridian", colour: [16, 240, 240] },
  { name: "Violet", colour: [240, 16, 240] },
  { name: "Vitellary", colour: [240, 240, 16] },
  { name: "Vermilion", colour: [240, 16, 16] },
  { name: "Verdigris", colour: [16, 240, 16] },
  { name: "Victoria", colour: [72, 88, 255] }, // the game's (16, 16, 240) is too dark to read as text
];
