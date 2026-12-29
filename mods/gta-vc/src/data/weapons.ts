import { bullets, type Weapon } from "@mods/gta-de";

/** The game's weapon numbers (Sanny Builder Library), our words for them, and the game's drawing of each. */
const LIST: Record<number, [name: string, picture: string]> = {
  0: ["Fists", "fist_BC"],
  1: ["Brass knuckles", "Brass-Knuckles_BC"],
  2: ["Screwdriver", "screwdriver_BC"],
  3: ["Golf club", "golf_BC"],
  4: ["Nightstick", "baton_BC"],
  5: ["Knife", "knife_BC"],
  6: ["Bat", "bat_BC"],
  7: ["Hammer", "hammer_BC"],
  8: ["Cleaver", "cleaver_BC"],
  9: ["Machete", "machette_BC"],
  10: ["Katana", "katana_BC"],
  11: ["Chainsaw", "chainsaw_BC"],
  12: ["Grenades", "grenade_BC"],
  13: ["Remote grenades", "detonator_grenade_BC1"],
  14: ["Tear gas", "teargas_BC"],
  15: ["Molotovs", "molotov_BC"],
  17: ["Pistol", "pistol_BC"],
  18: ["Python", "python_BC"],
  19: ["Shotgun", "chromedshotgun_BC"],
  20: ["Spas 12", "spaz_BC"],
  21: ["Stubby", "stubbs_BC"],
  22: ["Tec 9", "tec9_BC"],
  23: ["Uzi", "uzi2_BC"],
  24: ["Mac", "uzi_BC"],
  25: ["MP5", "mp5_BC"],
  26: ["M4", "m4_BC"],
  27: ["Ruger", "rugger_BC"],
  28: ["Sniper", "sniper_BC"],
  29: ["Laser sniper", "sniper2_BC"],
  30: ["Rockets", "rocket_BC"],
  31: ["Flamethrower", "flame_BC"],
  32: ["M60", "m60_BC"],
  33: ["Minigun", "minigun_BC"],
  34: ["Detonator", "detonator_BC"],
  36: ["Camera", "camera_BC"],
};
const FLAMETHROWER = 31;
const DETONATOR = 34;
/** What holds one at a time (weapon.dat of the 2002 PC game): thrown things, two of the shotguns, the sniper rifle, rockets. */
const SINGLE = new Set([12, 13, 14, 15, 16, 19, 21, 28, 30]);
/** Fists and what you swing: the game may count 1 or more for them, which is no bullet. */
const hasBullets = (type: number) => type >= 12 && type !== DETONATOR;

/**
 * Bullets as the game's own display counts them: a tenth for the flamethrower, and no clip for a weapon that holds
 * one at a time. Undefined for a weapon without bullets.
 */
export function ammo(w: Weapon): { clip?: number; rest: number; total: number } | undefined {
  const b = hasBullets(w.type) ? bullets(w) : undefined;
  if (!b) return undefined;
  const shown = (n: number) => (w.type === FLAMETHROWER ? Math.floor(n / 10) : n);
  const total = shown(b.clip + b.rest);
  return SINGLE.has(w.type) ? { rest: total, total } : { clip: shown(b.clip), rest: shown(b.rest), total };
}
export const weapon = (type: number): { name: string; picture?: string } => {
  const [name, file] = LIST[type] ?? ["Weapon"];
  return { name, picture: file && `T_hud_${file}` };
};
