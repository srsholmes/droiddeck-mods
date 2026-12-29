import { freshness, larder } from "../logic/food.ts";
import { Frame } from "../parts/frame.tsx";
import { Lettering } from "../parts/lettering.tsx";
import { Slot } from "../parts/slot.tsx";
import type { Item } from "../protocol.ts";
import { change } from "../settings.ts";

const WORD = { fresh: "Fresh", stale: "Stale", spoiled: "Spoiled" } as const;

/** Without hints: the food in your bags, as fresh as the game's own slots show it. */
export function LarderScreen({ items }: { items: readonly Item[] }) {
  const food = larder(items);
  return (
    <main className="flex h-full min-h-0 flex-col gap-1 px-3 pt-2">
      <Lettering text={food.length ? "Your food" : "No food on you"} size={56} colour="#ffd98c" />
      <Frame className="min-h-0 flex-1" width={14}>
        <div className="flex h-full flex-col overflow-y-auto px-1">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-x-1 gap-y-2 pt-1">
            {food.map((i, at) => (
              <li key={at} className="flex min-w-0 flex-col items-center text-center">
                <Slot id={i.id} name={i.name} image={i.image} fresh={i.fresh} count={i.n > 1 ? String(i.n) : undefined} size={58} />
                <span className="w-full text-[14px] leading-tight">{i.name ?? i.id}</span>
                {i.fresh !== undefined && (
                  <span className={`text-[13px] leading-tight ${freshness(i.fresh) === "spoiled" ? "font-bold text-[#ff9b7a]" : "text-muted"}`}>
                    {WORD[freshness(i.fresh)]}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => change({ hints: true })} className="mt-auto min-h-touch shrink-0 text-[15px] text-muted">
            Hints are off. <span className="underline underline-offset-2">Turn on</span>
          </button>
        </div>
      </Frame>
    </main>
  );
}
