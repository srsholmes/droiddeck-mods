import type { TopicData } from "@mods/kit";
import { countOf, nowOf } from "../logic/goals.ts";
import type { protocol } from "../protocol.ts";

/** All open goals with the game's words about them. Also what shows when there is no map to draw. */
export function GoalsSheet({ place, hints, onBack }: { place: TopicData<typeof protocol, "place">; hints: boolean; onBack: (() => void) | undefined }) {
  const now = nowOf(place.goals);
  return (
    <main className="h-full p-1.5">
      <div className="paper flex h-full flex-col px-7 pb-4 pt-4">
        <header className="flex min-h-[44px] items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 data-over className="truncate font-display text-[28px] leading-[31px]">
              {place.title ?? "Goals"}
            </h1>
            {place.area !== undefined && place.area !== place.title && (
              <p data-over className="truncate text-[18px] leading-[21px]">
                {place.area}
              </p>
            )}
          </div>
          {onBack && (
            <button type="button" onClick={onBack} className="pill h-[46px] shrink-0 px-7 font-display text-[22px] text-ink">
              Back
            </button>
          )}
        </header>
        <ul className="scroll fade-paper min-h-0 flex-1 pb-4 pt-1">
          {place.goals.length === 0 && <li className="pt-3 text-[20px]">No goals right now.</li>}
          {place.goals.map((goal, i) => {
            const count = countOf(goal);
            return (
              <li key={`${goal.name}${i}`} className={`flex gap-3 border-t border-black/20 py-2 ${goal.part ? "ml-7" : ""}`}>
                <span
                  aria-hidden
                  className={`ml-1 mt-[5px] h-[13px] w-[13px] shrink-0 rotate-45 border-2 border-current ${goal === now ? "bg-blood text-blood" : ""}`}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="flex justify-between gap-3 text-[20px] font-semibold leading-[24px]">
                    <span className="min-w-0">{goal.name}</span>
                    {count && <span className="shrink-0">{count}</span>}
                  </h2>
                  {goal.text !== undefined && <p className="text-[18px] leading-[23px]">{goal.text}</p>}
                  {hints && goal.hint !== undefined && (
                    <p className="mt-1 border-l-4 border-blood pl-2 text-[18px] leading-[23px]">
                      <b>Hint: </b>
                      {goal.hint}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
          {hints && place.unseen > 0 && (
            <li className="border-t border-black/20 pt-2 text-[18px]">
              {place.unseen} {place.unseen === 1 ? "room" : "rooms"} of this place not seen yet.
            </li>
          )}
        </ul>
      </div>
    </main>
  );
}
