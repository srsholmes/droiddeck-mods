import type { Ammo } from "../protocol.ts";

export interface Weapon {
  name: string;
  /** The game's drawing, materials/vgui/hud/<icon>.vtf. */
  icon: string;
}

/** Ammo and guns belong together as in the game's scripts/gameplay/weapons. */
const BY_AMMO: Record<Exclude<Ammo, "mp5grenade">, Weapon> = {
  "9mm": { name: "Glock", icon: "weapon_glock" },
  "357": { name: ".357 Magnum", icon: "weapon_357" },
  buckshot: { name: "Shotgun", icon: "weapon_shotgun" },
  bolt: { name: "Crossbow", icon: "weapon_crossbow" },
  rocket: { name: "RPG", icon: "weapon_rpg" },
  // Both take energy and neither has a magazine, so the numbers cannot tell them apart. The drawing is that of the ammo.
  energy: { name: "Tau or Gluon", icon: "ammo_energy" },
  hornet: { name: "Hivehand", icon: "weapon_hivehand" },
  frag: { name: "Grenades", icon: "weapon_frag" },
  satchel: { name: "Satchels", icon: "weapon_satchel" },
  tripmine: { name: "Tripmines", icon: "weapon_tripmine" },
  snark: { name: "Snarks", icon: "weapon_snark" },
};

/** The helper tells no name for what is in hand, but what it is loaded with says it. Undefined when it does not. */
export function weaponInHand(ammo: { type?: Ammo; altType?: Ammo; noAmmo?: true }): Weapon | undefined {
  if (ammo.noAmmo) return { name: "Crowbar", icon: "weapon_crowbar" };
  if (ammo.altType === "mp5grenade") return { name: "MP5", icon: "weapon_mp5" };
  return ammo.type && ammo.type !== "mp5grenade" ? BY_AMMO[ammo.type] : undefined;
}
