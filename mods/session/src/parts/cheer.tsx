import { useEffect, useRef, useState } from "react";
import { calledOf, hear, isTold, type City, type Heard } from "../logic/quiz.ts";
import type { Telling } from "../settings.ts";

const CHEER_MS = 7000;

/** The ids of what was done just now, for a few seconds. `list`: all that is done, undefined while it is not read. */
export function useCheer(list: readonly string[] | undefined): readonly string[] {
  const heard = useRef<Heard>(undefined);
  const [now, setNow] = useState<readonly string[]>([]);
  useEffect(() => {
    const next = hear(heard.current, list);
    heard.current = next.heard;
    if (next.news.length) setNow(next.news);
  }, [list]);
  useEffect(() => {
    if (!now.length) return;
    const timer = setTimeout(() => setNow([]), CHEER_MS);
    return () => clearTimeout(timer);
  }, [now]);
  return now;
}

interface Props {
  ids: readonly string[];
  cities: readonly City[];
  telling: Telling;
  revealed: ReadonlySet<string>;
}
/** A sticker over whatever is open. While the spots are hidden it tells only the trick: not where that was, nor how many there are. */
export function Cheer({ ids, cities, telling, revealed }: Props) {
  const found = cities.flatMap((c) => c.spots.flatMap((s) => s.feats.flatMap((f) => (ids.includes(f.id) ? [{ city: c, spot: s, feat: f }] : []))));
  const first = found[0];
  if (!first) return null;
  const { spot, feat } = first;
  return (
    <div data-over className="pointer-events-none absolute inset-x-0 top-4 z-20 grid place-items-center px-5">
      <div
        role="status"
        className="slap max-w-[460px] rounded-[10px] border-[5px] border-[#fff6df] bg-[#bedc32] px-6 py-3 text-center text-[#15180a] shadow-[0_8px_20px_rgb(0_0_0/0.75)]"
      >
        <p className="font-marker text-[40px] leading-[44px]">{telling !== "hidden" && spot.done === spot.feats.length ? "Spot done!" : "Done!"}</p>
        <p className="text-[25px] font-bold leading-7">{feat.what}</p>
        <p className="text-[20px] leading-6">{[feat.who, feat.where].filter(Boolean).join(", ")}</p>
        {(telling !== "hidden" || found.length > 1) && (
          <p className="mt-1 text-[22px] font-bold leading-7">
            {[
              telling !== "hidden" && `${calledOf(spot, isTold(spot, telling, revealed)).name}: ${spot.done} of ${spot.feats.length}`,
              found.length > 1 && `and ${found.length - 1} more`,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}
