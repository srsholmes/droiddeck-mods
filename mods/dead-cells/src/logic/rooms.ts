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

export function roomMark(type: string | undefined): RoomMark | undefined {
  return type !== undefined && Object.hasOwn(MARKS, type) ? MARKS[type] : undefined;
}
