/** Our own colours for each god: light where the figure stands, and dark around it. */
const TINTS: Record<string, [string, string]> = {
  Zeus: ["#2b5fa8", "#0b1a3a"],
  Poseidon: ["#1f7fa8", "#062436"],
  Athena: ["#d99a35", "#2a0f08"],
  Aphrodite: ["#c2488f", "#33081f"],
  Ares: ["#b3261e", "#2c0608"],
  Artemis: ["#5f9a3a", "#10240d"],
  Dionysus: ["#8a3fb8", "#200a33"],
  Hermes: ["#d8842a", "#33160a"],
  Demeter: ["#6f9fc4", "#12222f"],
  Chaos: ["#6d5a8f", "#130d20"],
  Apollo: ["#d9a02e", "#33200a"],
  Hephaestus: ["#c2662a", "#2c1208"],
  Hera: ["#3f8fb0", "#0c1f33"],
  Hestia: ["#b8401c", "#2e0a0c"],
  Selene: ["#6f86c9", "#10162f"],
};

export const tint = (god: string | undefined): [string, string] | undefined => (god ? TINTS[god] : undefined);

export const RARITY_COLOUR: Record<string, string> = {
  Common: "#e8e4da",
  Rare: "#5fb8ff",
  Epic: "#c78bff",
  Heroic: "#ff7a6b",
  Legendary: "#ffb14a",
  Duo: "#b6f36a",
  Infusion: "#e9d9a8",
  Perfect: "#b6f36a",
};
export const rarityColour = (rarity: string | undefined): string => RARITY_COLOUR[rarity ?? ""] ?? "#e8e4da";
