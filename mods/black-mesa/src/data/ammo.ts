import type { Ammo } from "../protocol.ts";

interface AmmoInfo {
  /**
   * Its number in the game's ammo table, which m_iAmmo[..] and m_iPrimaryAmmoType use. Read from GetAmmoDef() in the
   * dedicated server of 15 November 2026; the list behind AmmoIDToAmmoName() there says the same. game-src/game.c has them too. Numbers 13 to 16 are
   * not the player's: 50cal, sentry and two sniper rounds.
   */
  index: number;
  /** The most you can carry: sk_ammo_..._max in the game's skill.cfg. A workshop campaign may change it. */
  max: number;
  /** Our words for the page. */
  name: string;
  /** The game's drawing, materials/vgui/hud/<icon>.vtf. It has none for the Hivehand's hornets. */
  icon?: string;
}

export const AMMO_INFO: Record<Ammo, AmmoInfo> = {
  "9mm": { index: 1, max: 150, name: "9 mm", icon: "ammo_9mm" },
  "357": { index: 2, max: 18, name: ".357", icon: "ammo_357" },
  bolt: { index: 3, max: 10, name: "Bolts", icon: "ammo_bolt" },
  buckshot: { index: 4, max: 64, name: "Shells", icon: "ammo_buckshot" },
  energy: { index: 5, max: 100, name: "Energy", icon: "ammo_energy" },
  mp5grenade: { index: 6, max: 3, name: "MP5 grenades", icon: "ammo_grenade_mp5" },
  rocket: { index: 7, max: 6, name: "Rockets", icon: "ammo_grenade_rpg" },
  frag: { index: 8, max: 10, name: "Grenades", icon: "ammo_grenade_frag" },
  satchel: { index: 9, max: 5, name: "Satchels", icon: "ammo_grenade_satchel" },
  tripmine: { index: 10, max: 6, name: "Tripmines", icon: "ammo_grenade_tripmine" },
  hornet: { index: 11, max: 8, name: "Hornets" },
  snark: { index: 12, max: 15, name: "Snarks", icon: "ammo_snark" },
};
