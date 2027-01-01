/** A name cut to fit: "Barnaby the Exceedingly Devout" as "Barnaby the…". */
export function brief(name: string, most: number): string {
  const letters = [...name];
  return letters.length <= most
    ? name
    : `${letters
        .slice(0, most - 1)
        .join("")
        .trimEnd()}…`;
}

/** The letter that stands for a place without a picture: "A follower" is F, not A. */
export const initial = (words: string) => (words.replace(/^(an?|the) /i, "")[0] ?? "?").toUpperCase();
