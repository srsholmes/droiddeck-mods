/** CSS pixels to a metre: a few blocks, a district, a city, everything. */
export const ZOOMS = [1.5, 0.95, 0.55, 0.28, 0.12] as const;
export const START = 2;
/** The next step in or out, staying on the scale. */
export const step = (now: number, by: 1 | -1) => Math.max(0, Math.min(ZOOMS.length - 1, now + by));
