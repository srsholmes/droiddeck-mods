/** The game's four collections: name, map colour, and what helps to spot one. Counts come from the game. */
export const KINDS: Record<string, { name: string; colour: string; hint: string }> = {
  tags: { name: "Tags", colour: "#6fa84f", hint: "Los Santos, spray over them" },
  snapshots: { name: "Snapshots", colour: "#d8a53a", hint: "San Fierro, use the camera" },
  horseshoes: { name: "Horseshoes", colour: "#c8613c", hint: "Las Venturas, pick them up" },
  oysters: { name: "Oysters", colour: "#5d8f97", hint: "Under water, all over" },
};
