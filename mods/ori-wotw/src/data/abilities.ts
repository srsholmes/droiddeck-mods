/**
 * What can lie on X, Y and B. Numbers: the game's own list of equipment (build 5845748). Names: as the game shows them.
 * `texture` is the game's picture in art.bin.
 */
export const abilities: Record<number, { name: string; texture: string }> = {
  1000: { name: "Spirit Smash", texture: "abilityIconHammer" },
  1001: { name: "Spirit Arc", texture: "abilityIconBow" },
  1002: { name: "Spirit Edge", texture: "abilityIconSword" },
  1003: { name: "Torch", texture: "abilityIconTorch" },
  2001: { name: "Homing missiles", texture: "abilityIconHomingMissile" },
  2004: { name: "Flash", texture: "abilityIconFlash" },
  2010: { name: "Light Burst", texture: "abilityIconLightBurst" },
  2011: { name: "Sentry", texture: "abilityIconSpiritSentry" },
  2012: { name: "Spike", texture: "abilityIconSpiritSpear" },
  2013: { name: "Regenerate", texture: "abilityIconRegenerate" },
  2015: { name: "Spirit Star", texture: "abilityIconChakram" },
  2016: { name: "Blaze", texture: "abilityIconBlaze" },
  2017: { name: "Sentry", texture: "abilityIconSpiritSentry" },
};
