/** From here on the game's own numbers for health and suit power are yellow, below it red: "warnIfLessThan" in its hudlayout.res, and seen in the game. */
const ENOUGH = 25;

export const isLow = (value: number) => value < ENOUGH;
