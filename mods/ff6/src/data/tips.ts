/**
 * Fights with several parts, by monster.csv id, where most HP is not the one to hit. Which is which was read in the game's own pictures and monster scripts.
 * HOLD: not to be hit while another part lives: the shells of Ymir and of Angler Whelk, which strike back, and the lady of Chadarnook.
 */
export const HOLD = new Set([257, 258, 287]);
/** Shown before (above 0) or after (below 0) the other parts, as the tips say: Air Force's Laser Gun, and its main body. */
export const PART_ORDER: Record<number, number> = { 326: 1, 276: -1 };

/**
 * Short boss advice by monster.csv id. Opinion, not game data: written for this companion in our own words from general
 * knowledge of FINAL FANTASY VI. Names, HP and weaknesses on the screen never come from here. Not re-tested in the Pixel Remaster.
 */
export const BOSS_TIPS: Record<number, string> = {
  257: "Hit the head only. When it hides in the shell, stop attacking: hitting the shell brings a strong counter.",
  309: "Hit the head only. When it hides in the shell, stop attacking: hitting the shell brings a strong counter.",
  260: "Once Sabin joins, use his Blitz Raging Fist. It ends the fight quickly.",
  261: "Keep Celes on Runic. She swallows its spells and gets MP back.",
  263: "It is undead. A Phoenix Down can end it at once.",
  264: "Steal before you deal big damage. When his helpers come, stay on him.",
  265: "Ice for Ifrit, Fire for Shiva. They swap places, so check who is in front.",
  266: "Ice for Ifrit, Fire for Shiva. They swap places, so check who is in front.",
  276: "Destroy the Laser Gun first and leave the main body for last.",
  280: "It dies when its MP runs out. Rasp and Osmose work on it.",
  286: "The damage stays when it flees. Heal up and find it again in the sky.",
  287: "Hold back while the lady is showing. Hit the demon.",
  329: "Hold back while the lady is showing. Hit the demon.",
  301: "Fire hurts it most. Heal early: its tentacles hit hard when it is angry.",
  302: "Fire and Lightning work best. Watch the clock.",
  303: "Fire and Lightning work best.",
  361: "Fire works best, and Poison hurts it too.",
  359: "It casts Ultima when it dies. Have Reraise on someone before the last hit.",
};
