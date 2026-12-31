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
