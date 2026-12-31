/** Names that are not in the few files the page reads, or that are needed before they are there. The orders are the game's, after Cybranfox's Target.java and Gambits.java (MIT). */
export const ELEMENTS = ["Fire", "Lightning", "Ice", "Earth", "Water", "Wind", "Holy", "Dark"] as const;
export const PEOPLE = ["Vaan", "Ashe", "Fran", "Balthier", "Basch", "Penelo"] as const;
export const PLACES = ["Weapon", "Off hand", "Head", "Body", "Accessory"] as const;
/** Status bits that are not told: KO and low health show on the bar, and the last is not for players. */
export const HIDDEN: readonly number[] = [0, 29, 31];
