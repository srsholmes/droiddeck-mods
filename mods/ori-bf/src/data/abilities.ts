/**
 * The game's pictures for its abilities, by the number the game gives an ability (build 1096284). Names come from the
 * game, in the player's language; `name` is only for the three that the skill tree asks for before Ori may have them.
 */
export const moves: Record<number, { texture: string; name?: string }> = {
  15: { texture: "inventorySpiritFlameIcon" },
  3: { texture: "inventoryWallJumpIcon" },
  2: { texture: "inventoryChargeFlameIcon", name: "Charge Flame" },
  5: { texture: "inventoryDoubleJumpIcon", name: "Double Jump" },
  0: { texture: "inventoryBashIcon" },
  4: { texture: "inventoryStompIcon", name: "Stomp" },
  14: { texture: "inventoryGlideIcon" },
  12: { texture: "inventoryClimbIcon" },
  8: { texture: "inventoryChargeJumpIcon" },
  50: { texture: "inventoryDashIcon" },
  51: { texture: "inventoryGrenadeIcon" },
};

export const skillTextures: Record<number, string> = {
  45: "utilityIconC",
  38: "collectionIconB",
  47: "utilityIconG",
  27: "speedIconCLarge",
  23: "utilityIconD",
  37: "speedIconA",
  39: "collectionIconC",
  10: "collectionIconA",
  52: "speedIconGrenadeUpgrade",
  34: "speedIconJ",
  46: "utilityIconE",
  18: "speedIconB",
  11: "collectionIconF",
  32: "collectionIconE",
  22: "collectionIconD",
  36: "speedIconD",
  48: "speedIconK",
  28: "speedIconH",
  44: "utilityIconB",
  17: "speedIconG",
  43: "utilityIconA",
  41: "collectionIconJ",
  40: "collectionIconH",
  33: "collectionIconG",
  49: "speedIconF",
  42: "collectionIconK",
  53: "utilityIconChargeDash",
  29: "utilityIconH",
  54: "utilityIconAirDash",
  31: "utilityIconF",
};

/** The three branches, in the game's colours. */
export const lanes = {
  utility: { name: "Utility", light: { "--lane": "#35c6cf", "--lane-deep": "#12556b", "--lane-pale": "#c4f6fa" } },
  energy: { name: "Efficiency", light: { "--lane": "#a07ae6", "--lane-deep": "#46307e", "--lane-pale": "#e4d6ff" } },
  combat: { name: "Combat", light: { "--lane": "#ff5f6b", "--lane-deep": "#7a2036", "--lane-pale": "#ffd3d6" } },
} as const;

/** Things found on the way, in the order of the story. Only those Ori has are ever named. */
export const story: Record<string, { name: string; texture?: string }> = {
  waterVein: { name: "Water Vein" },
  gumonSeal: { name: "Gumon Seal" },
  sunstone: { name: "Sunstone", texture: "sunStoneA" },
  waterPurified: { name: "Waters cleansed", texture: "inventoryWaterCleansedIcon" },
  windRestored: { name: "Winds restored", texture: "inventoryWindRestoredIcon" },
  warmthReturned: { name: "Warmth returned" },
};
