import type { Game } from "@mods/hades-shared";
import { art } from "./art.ts";
import { bosses } from "./data/bosses.ts";
import { advice } from "./data/advice.ts";

export const game: Game = {
  id: "hades",
  name: "Hades",
  home: "the House",
  slots: { Melee: "Attack", Secondary: "Special", Ranged: "Cast", Rush: "Dash", Shout: "Call" },
  healthWords: "Health and Call",
  bosses,
  advice,
  art,
  log: "HadesDS.log",
};
