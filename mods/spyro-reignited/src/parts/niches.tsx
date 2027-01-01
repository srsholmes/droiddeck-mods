import type { Count } from "../logic/found.ts";
import { Art, useNew, WORD } from "./art.tsx";

/**
 * A place in the wall for each thing of a kind: the found ones lit, the others still grey stone. `names` stand under the
 * found ones. `row`: there is another kind beside this one. They fill the height they get, in two rows when there are many.
 */
export function Niches({ level, count, names = [], row }: { level: number; count: Count; names?: readonly string[]; row: boolean }) {
  const { what, found, of, left } = count;
  const from = useNew(level, found);
  const [one, many] = WORD[what];
  const columns = of < 5 || (row && what === "prizes") ? of : 3;
  const lit = Math.min(found, of);
  const named = names.length > 0;
  return (
    <section className="flex min-h-0 flex-col" style={{ flex: row && of > 1 ? 1.25 : 1 }}>
      <h2 className="band flex shrink-0 items-baseline justify-between gap-2 px-3">
        <span className="font-display text-[23px] leading-7">{of === 1 ? one : many}</span>
        <span className="text-[17px] leading-7 text-gold">{left ? (of === 1 ? "not yet" : `${left} left`) : of === 1 ? "found" : "all found"}</span>
      </h2>
      <ul className="mt-1.5 grid min-h-0 flex-1 auto-rows-fr gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: of }, (_, i) => (
          <li key={i} className="flex min-h-0 flex-col" aria-label={i < lit ? "found" : "not found yet"}>
            <div className={`${i < lit ? "niche niche-lit" : "niche"} ${from !== undefined && i >= from && i < lit ? "flash" : ""} relative min-h-0 flex-1`}>
              <Art name={what} className={`absolute inset-1 ${i < lit ? "" : "art-stone"}`} />
            </div>
            {named && (
              <p className="h-[19px] overflow-hidden text-ellipsis whitespace-nowrap text-center text-[15px] leading-[19px]">{i < lit ? names[i] : ""}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
