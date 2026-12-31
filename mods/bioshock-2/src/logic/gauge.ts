/** How full a glass is, 0 to 1. Without the most there can be, 100 is taken: what the game starts with. */
export const full = (n: number, most: number | undefined) => Math.min(1, Math.max(0, n / Math.max(most ?? 100, 1)));
/** Under a quarter the number turns red. */
export const low = (n: number, most: number | undefined) => full(n, most) < 0.25;
/** A number for the little windows of a counter: a digit or nothing for each, from the right. Undefined when it is too long for them. */
export function digits(n: number, windows: number): string[] | undefined {
  const s = String(n);
  return s.length > windows ? undefined : [...s.padStart(windows)];
}
