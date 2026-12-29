/** How one picture from the game is kept: no larger than `max` pixels on its longer side. */
export interface Keep {
  max: number;
  /** Keep the empty border the game trimmed off, so icons and their frames line up. */
  pad?: boolean;
}

/** Where one character's full portrait may be: a package, and the sprite names to look for, best first. */
export interface PortraitSource {
  /** Path in the game's folder. Missing: it is in the main package. */
  package?: string;
  sprites: RegExp[];
}

export interface Portrait {
  /** Where the face is in the trimmed picture, 0 to 1 from the left and top. */
  face: [number, number];
}

/** Where a game keeps its pictures. All paths are the game's own; nothing of it is in this repository. */
export interface ArtPlan {
  /** The main package with every icon, in the game's folder. */
  gui: string;
  /** The game's list of icon names and their files. */
  names: string;
  /** Which sprites of the main package the page can use. */
  keep: [RegExp, Keep][];
  /** Frame for a rarity, and the share of it that the icon fills. */
  frame: (rarity: string | undefined) => string;
  iconShare: number;
  /** The game's own icon for an empty slot. */
  slot: Record<string, string>;
  symbol: (god: string) => string;
  /** How much larger than its place a symbol is drawn, to allow for its glow. */
  symbolScale: number;
  /** Pictures for rewards without a god, by the game's reward id. */
  rewards: Record<string, string>;
  slab: (rarity: string | undefined) => string;
  backdrop: (view: "run" | "build" | "boss" | "offer" | "idle", biome: string | undefined) => string | undefined;
  /** The game's health bar frame, when it has a usable one. */
  bar?: string;
  life: string;
  coin: string;
  element: (el: string) => string | undefined;
  portrait: (who: string) => PortraitSource;
  /** The small portrait in the main package, shown until the full one is there. */
  small: (who: string) => string;
  faces: Record<string, [number, number]>;
}
