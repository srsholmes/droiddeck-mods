import type { MapStyle, Sketch } from "@mods/gta-de/react";

/** The game's flat map in evening light. Names not listed keep the game's own colour. */
const COLOURS: Record<string, string> = {
  MI_Blue_01: "transparent", // the sea, one sheet under everything
  MI_Blue1: "transparent",
  MI_Black_01: "#fff1cf", // streets
  MI_Blk1: "#fff1cf",
  MI_Grey_01: "#fbc79f", // the ground of the city
  MI_Green_01: "#7fb56d", // gardens, golf, trees
  MI_Green_02: "#a9cb7d",
  MI_Yellow_01: "#fde6a8", // beach
  MI_White_01: "#ee8a74", // buildings
  MI_Grey_03: "#dd8f78",
  MI_Grey_04: "#ffdcb2",
  MI_Brown_03: "#d99a6c",
  MI_Brown_04: "#d99a6c",
};
export const STYLE: MapStyle = {
  water: "#279aa8",
  shore: "#b9efe0",
  ink: "#7c3345",
  streets: new Set(["MI_Black_01", "MI_Blk1"]),
  shade: "#a9505a",
  colour: (name) => COLOURS[name],
  houses: new Set(["MI_White_01"]),
};

/** Rough outlines of the two halves of the city, drawn by us, for when the game's map can't be read. */
export const SKETCH: Sketch = {
  land: [
    {
      colour: "#fbc79f",
      points: [
        [-1650, 1500],
        [-900, 1650],
        [-450, 1300],
        [-420, 700],
        [-640, 200],
        [-820, -500],
        [-700, -1000],
        [-300, -1250],
        [-420, -1600],
        [-1100, -1700],
        [-1800, -1500],
        [-1850, -500],
        [-1400, 100],
        [-1550, 900],
      ],
    },
    {
      colour: "#fbc79f",
      points: [
        [300, 1500],
        [850, 1350],
        [780, 300],
        [620, -700],
        [480, -1650],
        [150, -1750],
        [-120, -1550],
        [80, -800],
        [120, 0],
        [160, 800],
      ],
    },
    {
      colour: "#fbc79f",
      points: [
        [-620, -420],
        [-260, -390],
        [-130, -560],
        [-300, -720],
        [-600, -700],
      ],
    },
  ],
  roads: [
    [
      [-1000, 1300],
      [-900, 400],
      [-1050, -400],
      [-950, -1300],
    ],
    [
      [450, 1250],
      [420, 200],
      [300, -700],
      [180, -1500],
    ],
    [
      [-1000, -550],
      [-450, -550],
      [280, -600],
    ],
  ],
};
