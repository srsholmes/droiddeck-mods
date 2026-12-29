/** The map areas in the order most players meet them, with the names used when the game has not sent its own. GAME DATA. */
export const AREAS: Readonly<Record<string, string>> = {
  TOWN: "Dirtmouth",
  CROSSROADS: "Forgotten Crossroads",
  GREEN_PATH: "Greenpath",
  FOG_CANYON: "Fog Canyon",
  WASTES: "Fungal Wastes",
  CITY: "City of Tears",
  CLIFFS: "Howling Cliffs",
  MINES: "Crystal Peak",
  RESTING_GROUNDS: "Resting Grounds",
  WATERWAYS: "Royal Waterways",
  DEEPNEST: "Deepnest",
  ABYSS: "Ancient Basin",
  OUTSKIRTS: "Kingdom’s Edge",
  ROYAL_GARDENS: "Queen’s Gardens",
};

/** A light in each area's own mood, as "r g b": our choice. */
export const GLOW: Readonly<Record<string, string>> = {
  TOWN: "92 120 168",
  CROSSROADS: "88 128 176",
  GREEN_PATH: "82 158 98",
  FOG_CANYON: "176 110 170",
  WASTES: "176 160 84",
  CITY: "74 116 190",
  CLIFFS: "120 128 146",
  MINES: "196 110 176",
  RESTING_GROUNDS: "120 116 170",
  WATERWAYS: "70 150 160",
  DEEPNEST: "96 104 140",
  ABYSS: "110 112 140",
  OUTSKIRTS: "170 150 126",
  ROYAL_GARDENS: "110 168 120",
};
