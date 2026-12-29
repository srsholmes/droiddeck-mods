/** Our words for the game's places and events. Item and people names come from the game itself. */
export const BIOMES: Record<string, string> = {
  forest: "Forest",
  desert: "Desert",
  snow: "Snow",
  jungle: "Jungle",
  corruption: "Corruption",
  crimson: "Crimson",
  hallow: "Hallow",
  mushroom: "Mushrooms",
  beach: "Ocean",
  dungeon: "Dungeon",
  temple: "Temple",
  hell: "Underworld",
  sky: "Sky",
  hive: "Bee hive",
  granite: "Granite",
  marble: "Marble",
  graveyard: "Graveyard",
  meteor: "Meteor",
  aether: "Aether",
  pillar: "Tower",
  caverns: "Caverns",
  underground: "Underground",
};

/** bad: it comes for you. pic: a picture of the game that stands for it. */
export const EVENTS: Record<string, { name: string; bad?: true; quiet?: true }> = {
  "blood-moon": { name: "Blood moon", bad: true },
  eclipse: { name: "Solar eclipse", bad: true },
  "slime-rain": { name: "Slime rain", bad: true },
  "pumpkin-moon": { name: "Pumpkin moon", bad: true },
  "frost-moon": { name: "Frost moon", bad: true },
  goblins: { name: "Goblin army", bad: true },
  "frost-legion": { name: "Frost legion", bad: true },
  pirates: { name: "Pirates", bad: true },
  martians: { name: "Martians", bad: true },
  party: { name: "Party in town" },
  "lantern-night": { name: "Lantern night" },
  rain: { name: "Rain", quiet: true },
  sandstorm: { name: "Sandstorm", quiet: true },
};

/** From the game's own rules for a room (WorldGen.StartRoomCheck, 1.4.6.2). */
export const ROOM_RULES = [
  "60 to 749 tiles in size, closed on all sides",
  "A door or platform to get in",
  "A light, a table and a chair",
  "Background walls you placed",
] as const;
