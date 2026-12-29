import type { MapLabel, MapStyle, Sketch } from "@mods/gta-de/react";

const INK = "#1b1812";
/** The game's map in the colours of its loading paintings. */
const PAPER: Record<string, string> = {
  MI_Black_01: "#fffdf0", // streets
  MI_White_01: "#f0ddb0", // houses
  MI_Grey_01: "#dfe0bd", // city ground
  MI_Grey_02: "#cfd0ad",
  MI_Grey_03: "#c3c4a2",
  MI_Grey_04: "#e8e9c8",
  MI_Green_01: "#a3bd86",
  MI_Green_02: "#bdd09c",
  MI_Green_03: "#a3bd86",
  MI_Brown_01: "#ecd6a2", // desert
  MI_Brown_02: "#d9bd84",
  MI_Brown_03: "#c9ae78",
  MI_Brown_04: "#b99a66",
  MI_Yellow_01: "#f7e8b8", // beaches
  MI_Blue_01: "#7fa3a6",
  MI_Maroon_01: "#a33a2a", // railway
};
export const STYLE: MapStyle = {
  water: "#7fa3a6",
  shore: "#a9c2bd",
  ink: INK,
  shade: "#8f7d5a",
  colour: (m) => PAPER[m],
  houses: new Set(["MI_White_01"]),
  streets: new Set(["MI_Maroon_01", "MI_Black_01"]),
};

/** Cities and counties, as on the paper map. */
export const LABELS: MapLabel[] = [
  { text: "Los Santos", x: 1700, y: -1450 },
  { text: "San Fierro", x: -2250, y: 550 },
  { text: "Las Venturas", x: 1950, y: 1850 },
  { text: "Red County", x: 1300, y: 150 },
  { text: "Flint County", x: -700, y: -1250 },
  { text: "Whetstone", x: -2000, y: -2050 },
  { text: "Bone County", x: 200, y: 1700 },
  { text: "Tierra Robada", x: -1500, y: 2250 },
];

/** Drawn by hand from memory, only for when the game's own map can't be read. */
export const SKETCH: Sketch = {
  land: [
    {
      colour: "#bdd09c",
      points: [
        [-2850, 1450],
        [-2950, 2300],
        [-2500, 2900],
        [-1300, 2850],
        [-700, 2300],
        [-900, 1500],
        [-500, 900],
        [-700, 650],
        [-1050, 1000],
        [-1500, 1900],
        [-2300, 2350],
        [-2650, 2200],
        [-2600, 1500],
      ],
    },
    {
      colour: "#ecd6a2",
      points: [
        [-1300, 2850],
        [2850, 2900],
        [2900, 700],
        [900, 620],
        [400, 650],
        [-500, 480],
        [-700, 650],
        [-500, 900],
        [-900, 1500],
      ],
    },
    {
      colour: "#dfe0bd",
      points: [
        [-2850, 1300],
        [-1650, 1350],
        [-1450, 900],
        [-1700, 500],
        [-1200, 500],
        [-1050, -100],
        [-1250, -750],
        [-1900, -850],
        [-2850, -800],
      ],
    },
    {
      colour: "#a3bd86",
      points: [
        [-2850, -800],
        [-1900, -850],
        [-1250, -750],
        [-900, 100],
        [-300, 330],
        [500, 200],
        [1100, 550],
        [2700, 300],
        [2850, -900],
        [600, -1000],
        [100, -900],
        [0, -1700],
        [0, -2700],
        [-1500, -2900],
        [-2700, -2700],
        [-2900, -1400],
      ],
    },
    {
      colour: "#dfe0bd",
      points: [
        [100, -1500],
        [600, -950],
        [2850, -900],
        [2900, -2000],
        [2700, -2650],
        [1400, -2650],
        [1050, -2100],
        [850, -1850],
        [150, -1850],
      ],
    },
    {
      colour: "#dfe0bd",
      points: [
        [950, 2750],
        [2800, 2750],
        [2800, 750],
        [1050, 750],
      ],
    },
  ],
  roads: [
    [
      [1200, 2600],
      [2500, 2600],
      [2650, 1000],
      [1250, 850],
      [1200, 2600],
    ],
    [
      [2050, 900],
      [1800, 300],
      [1650, -500],
      [1650, -1500],
      [1050, -1800],
      [200, -1550],
      [-200, -1100],
      [-900, -1050],
      [-1800, -600],
      [-2000, 300],
      [-2700, 1200],
      [-2700, 2150],
      [-1500, 2650],
      [-300, 2650],
      [1200, 2350],
    ],
    [
      [2850, -1100],
      [2800, -2350],
      [1650, -2300],
      [1650, -1500],
    ],
    [
      [-1900, 400],
      [-300, 1300],
      [600, 1200],
      [1250, 900],
    ],
  ],
};
