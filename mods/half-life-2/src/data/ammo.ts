import type { Ammo } from "../protocol.ts";

/**
 * index: place in the game's ammo table, read from client.dll 9912070.
 * max: the most you can carry, from hl2/cfg/skill.cfg. clip: from hl2/scripts/weapon_*.txt.
 * glyphs: letters of the game's own HUD font (halflife2.ttf), from the same scripts. Names are ours.
 */
export interface AmmoInfo {
  index: number;
  max: number;
  /** Magazine of its weapon; missing when it has none. */
  clip?: number;
  /** The weapon that holds it in hand; missing for second-trigger ammo. */
  weapon?: { name: string; glyph: string };
  name: string;
  glyph: string;
}

export const AMMO_INFO: Record<Ammo, AmmoInfo> = {
  Pistol: { index: 3, max: 150, clip: 18, weapon: { name: "Pistol", glyph: "d" }, name: "Pistol", glyph: "p" },
  "357": { index: 5, max: 12, clip: 6, weapon: { name: ".357 Magnum", glyph: "e" }, name: "Magnum", glyph: "q" },
  SMG1: { index: 4, max: 225, clip: 45, weapon: { name: "SMG", glyph: "a" }, name: "SMG", glyph: "r" },
  SMG1_Grenade: { index: 9, max: 3, name: "SMG grenades", glyph: "t" },
  AR2: { index: 1, max: 60, clip: 30, weapon: { name: "Pulse rifle", glyph: "l" }, name: "Pulse", glyph: "u" },
  AR2AltFire: { index: 22, max: 3, name: "Pulse balls", glyph: "z" },
  Buckshot: { index: 7, max: 30, clip: 6, weapon: { name: "Shotgun", glyph: "b" }, name: "Shells", glyph: "s" },
  XBowBolt: { index: 6, max: 10, clip: 1, weapon: { name: "Crossbow", glyph: "g" }, name: "Bolts", glyph: "w" },
  RPG_Round: { index: 8, max: 3, weapon: { name: "RPG", glyph: "i" }, name: "Rockets", glyph: "x" },
  Grenade: { index: 12, max: 5, weapon: { name: "Grenades", glyph: "k" }, name: "Grenades", glyph: "v" },
};
