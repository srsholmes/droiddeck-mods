/**
 * Everything that is lying around to be found.
 * Rooms, counts and map positions: GAME DATA, read from the 495 room files and the map of version 1.5.12620.
 * Hints: GENERAL KNOWLEDGE of the game in our own words, not checked in this version.
 */
export interface Thing {
  /** The room's name in the game; Ruins2_11 holds three grubs, numbered. Or who gives it: sly:n, seer. */
  id: string;
  /** Map area. Missing for things a person gives. */
  zone?: string;
  /** Middle of its room on the map. Missing when the game's map does not draw the room. */
  x?: number;
  y?: number;
  hint?: string;
}

export const GRUBS: readonly Thing[] = [
  { id: "Crossroads_03", zone: "CROSSROADS", x: 2.02, y: 4.95 },
  { id: "Crossroads_05", zone: "CROSSROADS", x: -1.26, y: 5.88 },
  { id: "Crossroads_31", zone: "CROSSROADS", x: 2.83, y: 4.44 },
  { id: "Crossroads_35", zone: "CROSSROADS", x: -4.33, y: 3.94 },
  { id: "Crossroads_48", zone: "CROSSROADS", x: 3.33, y: 6.53 },
  { id: "Ruins_House_01", zone: "CITY", hint: "Inside a house, behind a door." },
  { id: "Ruins1_05", zone: "CITY", x: 5.05, y: -2.31 },
  { id: "Ruins1_32", zone: "CITY", x: 3.45, y: 0.77 },
  { id: "Ruins2_03", zone: "CITY", x: 7.97, y: -0.76 },
  { id: "Ruins2_07", zone: "CITY", x: 13.52, y: -3.75 },
  { id: "Ruins2_11:1", zone: "CITY", x: 13.86, y: -2.28 },
  { id: "Ruins2_11:2", zone: "CITY", x: 13.86, y: -2.28 },
  { id: "Ruins2_11:3", zone: "CITY", x: 13.86, y: -2.28 },
  { id: "Fungus1_06", zone: "GREEN_PATH", x: -6.81, y: 4.7 },
  { id: "Fungus1_07", zone: "GREEN_PATH", x: -6.52, y: 4.04 },
  { id: "Fungus1_13", zone: "GREEN_PATH", x: -11.5, y: 2.73 },
  { id: "Fungus1_21", zone: "GREEN_PATH", x: -12.26, y: 6.41 },
  { id: "Fungus1_28", zone: "CLIFFS", x: -9.05, y: 7.26 },
  { id: "Fungus2_18", zone: "WASTES", x: -4.34, y: -1.14 },
  { id: "Fungus2_20", zone: "WASTES", x: -6.86, y: -1.77 },
  { id: "Fungus3_10", zone: "ROYAL_GARDENS", x: -12.96, y: -0.63 },
  { id: "Fungus3_22", zone: "ROYAL_GARDENS", x: -13.58, y: 2.46 },
  { id: "Fungus3_47", zone: "FOG_CANYON", x: -6.19, y: 1.4 },
  { id: "Fungus3_48", zone: "ROYAL_GARDENS", x: -16.46, y: 1.34 },
  { id: "RestingGrounds_10", zone: "RESTING_GROUNDS", x: 12.79, y: 3.67 },
  { id: "Mines_03", zone: "MINES", x: 5.88, y: 6.04 },
  { id: "Mines_04", zone: "MINES", x: 7.46, y: 5.62 },
  { id: "Mines_16", zone: "MINES", x: 0.71, y: 7.26 },
  { id: "Mines_19", zone: "MINES", x: 6.59, y: 7.44 },
  { id: "Mines_24", zone: "MINES", x: 11.57, y: 9.19 },
  { id: "Mines_31", zone: "MINES", x: 10.22, y: 7.44 },
  { id: "Mines_35", zone: "MINES", hint: "In a dark side room." },
  { id: "Deepnest_03", zone: "DEEPNEST", x: -8.88, y: -6.25 },
  { id: "Deepnest_31", zone: "DEEPNEST", x: -10.43, y: -7.43 },
  { id: "Deepnest_36", zone: "DEEPNEST", x: -6.3, y: -2.81 },
  { id: "Deepnest_39", zone: "DEEPNEST", x: -13.82, y: -6.14 },
  { id: "Deepnest_Spider_Town", zone: "DEEPNEST", hint: "Inside the Beast’s Den." },
  { id: "Deepnest_East_11", zone: "OUTSKIRTS", x: 17.7, y: -3.58 },
  { id: "Deepnest_East_14", zone: "OUTSKIRTS", x: 20.56, y: -5.69 },
  { id: "Abyss_17", zone: "ABYSS", x: 2.92, y: -7.56 },
  { id: "Abyss_19", zone: "ABYSS", x: -0.19, y: -8.64 },
  { id: "Waterways_04", zone: "WATERWAYS", x: 2.69, y: -4.48 },
  { id: "Waterways_13", zone: "WATERWAYS", x: 11.29, y: -5.48 },
  { id: "Waterways_14", zone: "WATERWAYS", x: 10.87, y: -4.45 },
  { id: "Hive_03", zone: "OUTSKIRTS", x: 14.36, y: -6.04 },
  { id: "Hive_04", zone: "OUTSKIRTS", x: 16.56, y: -5.84 },
];

/** Four make a mask. */
export const SHARDS: readonly Thing[] = [
  { id: "Room_Mansion", zone: "RESTING_GROUNDS", hint: "The Grey Mourner gives it for delivering a flower unharmed." },
  { id: "Room_Bretta", zone: "TOWN", hint: "In Bretta’s house in Dirtmouth, once Bretta is rescued." },
  { id: "Crossroads_09", zone: "CROSSROADS", x: -3.13, y: 4.81, hint: "Guarded by the Brooding Mawlek." },
  { id: "Crossroads_13", zone: "CROSSROADS", x: -0.36, y: 4.06, hint: "Past the burrowing goams." },
  { id: "Crossroads_38", zone: "CROSSROADS", x: -3.1, y: 6.49, hint: "The Grubfather’s reward for five grubs." },
  { id: "Fungus1_36", zone: "GREEN_PATH", hint: "In a dark side room: bring the Lumafly Lantern." },
  { id: "Fungus2_01", zone: "WASTES", x: -6.33, y: -0.65, hint: "In Queen’s Station." },
  { id: "Fungus2_25", zone: "DEEPNEST", x: -5.2, y: -4.91, hint: "At the edge of Deepnest, near the Mantis Village." },
  { id: "Mines_32", zone: "MINES", x: 6.58, y: 8.68, hint: "Behind the second fight with the Crystal Guardian." },
  { id: "Waterways_04b", zone: "WATERWAYS", x: 0.39, y: -4.44, hint: "High up in a side room of the waterways." },
  { id: "Hive_04", zone: "OUTSKIRTS", x: 16.56, y: -5.84, hint: "Behind walls the guardians can break." },
  { id: "sly:1", hint: "Sold by Sly." },
  { id: "sly:2", hint: "Sold by Sly." },
  { id: "sly:3", hint: "Sold by Sly. Bring the Shopkeeper’s Key." },
  { id: "sly:4", hint: "Sold by Sly. Bring the Shopkeeper’s Key." },
  { id: "seer", hint: "The Seer gives it for enough Essence." },
];

/** Three make a soul vessel. */
export const VESSELS: readonly Thing[] = [
  { id: "Crossroads_37", zone: "CROSSROADS", x: -0.75, y: 3.7, hint: "In a side room off a long lift shaft." },
  { id: "Ruins2_09", zone: "CITY", x: 12.18, y: -1.24, hint: "In King’s Station, after a fight." },
  { id: "Fungus1_13", zone: "GREEN_PATH", x: -11.5, y: 2.73, hint: "Across a stretch of thorns." },
  { id: "Cliffs_03", zone: "CLIFFS", hint: "In the Stag Nest." },
  { id: "Deepnest_38", zone: "DEEPNEST", x: -4.58, y: -6.45, hint: "In a side tunnel." },
  { id: "Abyss_04", zone: "ABYSS", x: 5.4, y: -8.24, hint: "The fountain gives it for a lot of Geo." },
  { id: "sly:1", hint: "Sold by Sly." },
  { id: "sly:2", hint: "Sold by Sly. Bring the Shopkeeper’s Key." },
  { id: "seer", hint: "The Seer gives it for enough Essence." },
];
