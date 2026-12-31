/** Weapons that count for a set, as lamps. `after` lights the ones an offer would add. */
export function Pips({ now, after = now, most }: { now: number; after?: number; most: number }) {
  return (
    <span className="flex shrink-0 gap-[2.5px]" role="img" aria-label={after > now ? `${now}, then ${after} of ${most}` : `${now} of ${most}`}>
      {Array.from({ length: most }, (_, i) => (
        <i key={i} className={`pip ${i < now ? "pip-on" : i < after ? "pip-new" : ""}`} />
      ))}
    </span>
  );
}
