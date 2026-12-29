import type { Element } from "../protocol.ts";

/**
 * The spells with an element, by their row in the game's command table, cheapest first within an element.
 * Source: the game's own command.bin (element and MP of each row).
 */
export const SPELLS: Readonly<Record<number, { name: string; element: Element; mp: number }>> = {
  66: { name: "Fire", element: "fire", mp: 4 },
  69: { name: "Fira", element: "fire", mp: 8 },
  73: { name: "Firaga", element: "fire", mp: 16 },
  65: { name: "Blizzard", element: "ice", mp: 4 },
  70: { name: "Blizzara", element: "ice", mp: 8 },
  74: { name: "Blizzaga", element: "ice", mp: 16 },
  67: { name: "Thunder", element: "thunder", mp: 4 },
  71: { name: "Thundara", element: "thunder", mp: 8 },
  75: { name: "Thundaga", element: "thunder", mp: 16 },
  68: { name: "Water", element: "water", mp: 4 },
  72: { name: "Watera", element: "water", mp: 8 },
  76: { name: "Waterga", element: "water", mp: 16 },
  63: { name: "Holy", element: "holy", mp: 85 },
};
