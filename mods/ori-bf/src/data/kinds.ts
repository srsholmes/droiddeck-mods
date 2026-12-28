/**
 * What the game's map can show. Numbers: the game's own list of icon kinds (build 1096284). Names and grouping: ours.
 * `texture` is the name of the game's picture in art.bin; `glyph` is our own drawing for when it is not there.
 */
export type Glyph = "life" | "energy" | "cell" | "light" | "key" | "map" | "well" | "wall" | "door" | "tree";

export interface Kind {
  many: string;
  glyph: Glyph;
  texture?: string;
  /** Written on the icon: what the gate costs. */
  count?: number;
}

/** Things to pick up, in the order of the strip. */
export const pickups: ({ kind: number } & Kind)[] = [
  { kind: 11, many: "Life cells", glyph: "life", texture: "healthUpgradeIcon" },
  { kind: 12, many: "Energy cells", glyph: "energy", texture: "energyUpgradeIcon" },
  { kind: 14, many: "Ability cells", glyph: "cell", texture: "abilityPointIcon" },
  { kind: 0, many: "Keystones", glyph: "key", texture: "keystoneIcon" },
  { kind: 18, many: "Map stones", glyph: "map", texture: "mapstonePickupIcon" },
  { kind: 17, many: "Spirit light", glyph: "light", texture: "experienceIcon" },
];

export const WELL = 13;
const gate = (count: number): Kind => ({ many: "Energy gates", glyph: "door", texture: "energyGate", count });

/** Everything else that is drawn once the game's own map shows it. Kinds not listed are not drawn. */
const places: Record<number, Kind> = {
  1: { many: "Map stone altars", glyph: "map", texture: "mapstoneIcon" },
  2: { many: "Breakable walls", glyph: "wall", texture: "breakableWallIcon" },
  3: { many: "Broken walls", glyph: "wall", texture: "breakableWallBrokenIcon" },
  4: { many: "Breakable floors", glyph: "wall", texture: "breakableGroundIcon" },
  5: { many: "Broken floors", glyph: "wall", texture: "breakableGroundBrokenIcon" },
  6: gate(2),
  7: { many: "Open gates", glyph: "door", texture: "energyGateOpen" },
  8: { many: "Keystone doors", glyph: "door", texture: "4slotDoorIcon" },
  9: { many: "Open doors", glyph: "door", texture: "keystoneDoorOpen" },
  10: { many: "Ancestral trees", glyph: "tree", texture: "skillPedestalIcon" },
  [WELL]: { many: "Spirit wells", glyph: "well", texture: "teleporterIcon" },
  15: { many: "Keystone doors", glyph: "door", texture: "2slotDoorIcon" },
  19: gate(12),
  20: gate(10),
  21: gate(8),
  22: gate(6),
  23: gate(4),
};

export const kindOf = (id: number): Kind | undefined => pickups.find((p) => p.kind === id) ?? places[id];
