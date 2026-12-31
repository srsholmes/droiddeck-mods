/** The largest letters, in real pixels per point of the font, at which a line fits; no smaller than `least`. */
export function fitText(text: string, widthPx: number, most: number, least: number): number {
  const letters = Math.max(1, [...text].length);
  return Math.max(least, Math.min(most, Math.floor(widthPx / (8 * letters))));
}
