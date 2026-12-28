export interface RoomMark {
  label: string;
  /** Picture in ui.png that says the same. */
  sprite?: string;
}

/** Room types worth a mark; ids from the "roomType" sheet of the game's data.cdb. The rest are plain rooms. */
const MARKS: Record<string, RoomMark> = {
  Entrance: { label: "Start" },
  EntranceTeleport: { label: "Start" },
  Exit: { label: "Exit" },
  Teleport: { label: "Warp", sprite: "mapCircleTeleport" },
  Treasure: { label: "Chest" },
  MultiTreasure: { label: "Pick 1" },
  TimedTreasure: { label: "Timed" },
  CellTreasure: { label: "Cells" },
  BuyableTreasure: { label: "Chest" },
  CursedTreasure: { label: "Cursed", sprite: "chestCurse" },
  Shop: { label: "Shop" },
  ShopMimic: { label: "Shop" }, // telling them apart would be a spoiler
  Healing: { label: "Heal" },
  HealPotion: { label: "Heal" },
  FlaskRoom: { label: "Flask" },
  Boss: { label: "Boss" },
  Blacksmith: { label: "Forge" },
  SmallBlacksmith: { label: "Forge" },
  Collector: { label: "Collector" },
  TimedDoor: { label: "Timed" },
  ScoreDoor: { label: "No-hit" },
};

const PLAIN = new Set(["Start", "Exit", "Warp"]);

/** `seen`: false while the player may not have seen yet what is in the room, only that it is one. */
export function roomMark(type: string | undefined, seen = true): RoomMark | undefined {
  const mark = type !== undefined && Object.hasOwn(MARKS, type) ? MARKS[type] : undefined;
  return seen || (mark && PLAIN.has(mark.label)) ? mark : undefined;
}

/** Passages that the game names after something else than where all their ways lead. The name we get would give that away. */
const TELLING = new Set(["Clock Tower, Forgotten Sepulcher", "Defiled Necropolis", "The Crown"]);
export const levelName = (biome: string | undefined, hints: boolean): string | undefined => (!hints && biome !== undefined && TELLING.has(biome) ? undefined : biome);
