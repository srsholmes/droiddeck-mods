import type { Game } from "@mods/hades-shared";
import { art } from "./art.ts";
import { bosses } from "./data/bosses.ts";
import combos from "./data/combos.json";

export const game: Game = {
  id: "hades2",
  name: "Hades II",
  home: "the Crossroads",
  slots: { Melee: "Attack", Secondary: "Special", Ranged: "Cast", Rush: "Sprint", Mana: "Magick", Spell: "Hex" },
  healthWords: "Health and Magick",
  bosses,
  combos,
  art,
  noLog: "If another mod brought its own Ship/d3d12.dll, remove that file, then set this companion to Off and on again",
  log: "Ship/ReturnOfModding/HadesDS-log.txt",
};
