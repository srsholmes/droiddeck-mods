import type { Advice } from "@mods/hades-shared";
import data from "./advice.json";

/** `basis`: "consensus" when several sources agree, "guide" for one, "mechanics" when it is our own reading of the game's rules. The lines are our own words, so no source is listed for each. */
export const advice = data as unknown as Advice;
