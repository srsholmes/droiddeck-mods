export const INK = "#05080c";
/** Points north, 46 px high and wide. */
export const ARROW = "M0-20 15 15 0 6-15 15Z";

export function Arrow({ colour, size = 44 }: { colour: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-23 -23 46 46" aria-hidden>
      <path d={ARROW} fill={colour} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function Stars({ count }: { count: number }) {
  const size = count > 2 ? 36 : 24;
  return (
    <div role="img" aria-label={`${count} of 6 stars`} className="flex">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="-13 -13 26 26">
          <path
            d="M0-11 3.2-3.6 11-3.2 5 2 7 10 0 5.6-7 10-5 2-11-3.2-3.2-3.6Z"
            fill={i < count ? "#f2a81d" : "#0a1118"}
            stroke={i < count ? INK : "#7d93a6"}
            strokeWidth={i < count ? 2.4 : 1.4}
          />
        </svg>
      ))}
    </div>
  );
}
