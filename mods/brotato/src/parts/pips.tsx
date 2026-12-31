/** Weapons that count for a set, as lamps. `after` lights the ones an offer would add. `slim` leaves a long name more room. */
export function Pips({ now, after = now, most, slim }: { now: number; after?: number; most: number; slim?: boolean }) {
  return (
    <span
      className={`flex shrink-0 ${slim ? "gap-px" : "gap-[2.5px]"}`}
      role="img"
      aria-label={after > now ? `${now}, then ${after} of ${most}` : `${now} of ${most}`}
    >
      {Array.from({ length: most }, (_, i) => (
        <i key={i} className={`pip ${slim ? "pip-slim" : ""} ${i < now ? "pip-on" : i < after ? "pip-new" : ""}`} />
      ))}
    </span>
  );
}
