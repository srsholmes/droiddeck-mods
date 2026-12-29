import { EVENTS } from "../data/words.ts";
import type { World } from "../protocol.ts";

const INVASIONS = ["goblins", "frost-legion", "pirates", "martians"];

/** "Goblin army: 62% left". */
export function eventText(event: string, world: World): string {
  const name = EVENTS[event]?.name ?? event;
  return world.invasionLeft !== undefined && INVASIONS.includes(event) ? `${name}: ${Math.round(world.invasionLeft)}% left` : name;
}
