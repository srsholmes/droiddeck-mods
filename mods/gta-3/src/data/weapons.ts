/** The game's weapon numbers 0 to 12. The picture is T_<file>_BC. Source: Sanny Builder library, GTA III.
 * ammo: what the game writes beside the weapon. tenths: clip and rest, each a tenth of the number in memory. */
export const WEAPONS: Record<number, { file: string; name: string; ammo?: "clip" | "count" | "tenths" }> = {
  0: { file: "fist", name: "Fists" },
  1: { file: "bat", name: "Bat" },
  2: { file: "pistol", name: "Pistol", ammo: "clip" },
  3: { file: "uzi", name: "Uzi", ammo: "clip" },
  4: { file: "shotgun", name: "Shotgun", ammo: "count" },
  5: { file: "ak47", name: "AK-47", ammo: "clip" },
  6: { file: "m16", name: "M16", ammo: "clip" },
  7: { file: "sniper", name: "Sniper", ammo: "count" },
  8: { file: "rocket", name: "Rockets", ammo: "count" },
  9: { file: "flame", name: "Flames", ammo: "tenths" },
  10: { file: "molotov", name: "Molotovs", ammo: "count" },
  11: { file: "grenade", name: "Grenades", ammo: "count" },
  12: { file: "detonator", name: "Detonator" },
};
