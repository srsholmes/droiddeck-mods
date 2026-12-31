/** A quarter or less: worth a word. */
export const isLow = (value: number | undefined, most: number | undefined): boolean =>
  value !== undefined && most !== undefined && most > 0 && value <= most / 4;

/** How much of the tube is filled, from 0 to 1. */
export const share = (value: number | undefined, most: number | undefined): number =>
  value === undefined || !most ? 0 : Math.min(1, Math.max(0, value / most));
