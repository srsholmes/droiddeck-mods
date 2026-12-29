/**
 * What the game's map can show. Numbers: the game's own list of icon kinds (build 5845748). Names and grouping: ours.
 * `texture` is the name of the game's picture in art.bin; `glyph` is our own drawing for when it is not there.
 */
export type Glyph = "health" | "energy" | "shard" | "slot" | "ore" | "light" | "key" | "seed" | "well" | "map" | "wall" | "door" | "person" | "quest";

export interface Kind {
  one: string;
  many: string;
  glyph: Glyph;
  texture?: string;
}

/** Things to pick up, in the order of the strip. A row can stand for two kinds of the game. */
export const pickups: ({ kinds: number[] } & Kind)[] = [
  { kinds: [33, 11], one: "Life", many: "Life", glyph: "health", texture: "healthUpgradeIcon" },
  { kinds: [34, 12], one: "Energy", many: "Energy", glyph: "energy", texture: "energyUpgradeIcon" },
  { kinds: [24], one: "Shard", many: "Shards", glyph: "shard", texture: "legendSpiritShard" },
  { kinds: [27], one: "Shard slot", many: "Shard slots", glyph: "slot", texture: "uiSpiritShardSlotMapIcon" },
  { kinds: [29], one: "Ore", many: "Ore", glyph: "ore", texture: "uiOreMapIcon" },
  { kinds: [35], one: "Seed", many: "Seeds", glyph: "seed", texture: "UiInventorySeedIcon1" },
  { kinds: [0], one: "Keystone", many: "Keystones", glyph: "key", texture: "uiKeystoneMapIcon" },
  { kinds: [17], one: "Spirit Light", many: "Spirit Light", glyph: "light", texture: "experienceIcon" },
];

const person: Kind = { one: "Someone", many: "People", glyph: "person", texture: "legendNPC" };
const door: Kind = { one: "Door", many: "Doors", glyph: "door" };
const quest: Kind = { one: "Quest", many: "Quests", glyph: "quest", texture: "uiQuestObject1MapIcon" };

/** Everything else that is drawn once the game's own map shows it. Kinds not listed are not drawn. */
const places: Record<number, Kind> = {
  1: { one: "Map stone", many: "Map stones", glyph: "map", texture: "mapstoneIcon" },
  2: { one: "Breakable wall", many: "Breakable walls", glyph: "wall", texture: "breakableWallIcon" },
  4: { one: "Breakable floor", many: "Breakable floors", glyph: "wall", texture: "breakableGroundIcon" },
  8: door,
  15: door,
  40: door,
  41: door,
  42: door,
  13: { one: "Spirit Well", many: "Spirit Wells", glyph: "well", texture: "teleporterIcon" },
  28: { one: "Spirit Well", many: "Spirit Wells", glyph: "well", texture: "teleporterIcon" },
  25: person,
  26: { ...quest, texture: "uiQuestObject2MapIcon" },
  30: quest,
  31: quest,
};
for (let i = 50; i <= 59; i++) places[i] = person;
for (let i = 61; i <= 75; i++) places[i] = person;

export const kindOf = (id: number): Kind | undefined => pickups.find((p) => p.kinds.includes(id)) ?? places[id];
