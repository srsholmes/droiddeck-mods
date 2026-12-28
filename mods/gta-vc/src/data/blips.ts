/**
 * The game's icon numbers and its pictures of them. Numbers: Sanny Builder Library, command 0570; 40 is the number the
 * map screen's "set waypoint" routine uses (docs/plan.md). The names of the pictures are in the game's pak.
 */
const HUD = {
  4: "radar_avery",
  5: "radar_biker",
  6: "radar_cortez",
  7: "radar_diaz",
  8: "radar_kent",
  9: "radar_lawyer",
  10: "radar_phil",
  11: "bikers",
  12: "boatyard",
  13: "club",
  14: "cubans",
  15: "filmstudio",
  16: "gun",
  17: "haitians",
  18: "hardware",
  19: "radar_save",
  20: "radar_strip",
  21: "icecream",
  22: "kcabs",
  23: "lovefist",
  24: "printworks",
  25: "property",
  26: "SunYard",
  27: "spray",
  28: "tshirt",
  29: "tommy",
  30: "phone",
} as const;
export const SPRAY = 27;
export const picture = (icon: number): string | undefined => {
  if (icon === 40) return "T_radar_waypoint_BC";
  const name = (HUD as Record<number, string>)[icon];
  return name && `T_hud_${name}_BC`;
};
