import type { Element } from "../protocol.ts";

export interface Tip {
  /** At most about 60 characters. Safe to read during the fight. */
  text: string;
  /** What only someone who has finished the fight knows. Shown when the player allows spoilers. */
  spoiler?: string;
  /** Elements that backfire although the game data calls them a weakness. */
  avoid?: Element[];
}

const beatrix: Tip = {
  text: "Just last. Heal early, steal while you wait.",
  spoiler: "You cannot beat her: after about ten turns she ends the fight herself.",
};

/**
 * Guide tips by fight, in our own words. Only for fights where two walkthroughs agree or the game's data shows it.
 * Read on 2026-12-27: jegged.com, gamerguides.com and game8.co. Not checked in play.
 */
export const TIPS: Record<string, Tip> = {
  BU_E015: beatrix,
  CY_E022: beatrix,
  AC_E077: beatrix,
  GZ_E014: { text: "Give your mages something against Silence." },
  CY_E018: { text: "Keep a group heal ready: Sandstorm leaves everyone near 1 HP.", spoiler: "Plain hits make it strike back. Use Blizzara instead." },
  AC_E031: { text: "Watch Zorn: his spell hits everyone, Thorn's hits one.", spoiler: "They can only attack after one hands power to the other." },
  IF_E034: { text: "No Fire: burning, it hits much harder. Ice puts it out.", avoid: ["Fire"], spoiler: "It is undead: a single Life spell ends it." },
};

/** "BSC_BU_E015" and "BU_E015" are the same fight. */
export const tipFor = (scene: string | undefined): Tip | undefined => (scene === undefined ? undefined : TIPS[scene.replace(/^BSC_/, "")]);
