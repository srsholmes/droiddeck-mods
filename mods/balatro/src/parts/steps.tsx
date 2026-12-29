import { amounts, lines } from "../logic/steps.ts";
import type { Step } from "../protocol.ts";
import { PlayingCard } from "./playing-card.tsx";

const COLOURS = { chips: "text-[#4bbcff]", mult: "text-[#ff7c72]", times: "rounded bg-danger px-1 text-white", money: "text-[#f3b958]", other: "text-accent" };

/** Everything that counted, in the game's order. */
export function Steps({ steps, more }: { steps: readonly Step[]; more: number | undefined }) {
  return (
    <ol className="h-full space-y-1 overflow-y-auto pr-1 text-[20px] leading-tight">
      {lines(steps).map(({ step, times }, i) => (
        <li key={i} className="flex min-h-[26px] flex-wrap items-center gap-x-2">
          {step.card ? <PlayingCard card={step.card} small /> : <span className="min-w-0 truncate">{step.who ?? "The deck"}</span>}
          {step.chance && <span className="shrink-0 text-[17px] text-accent">if lucky</span>}
          <span className="ml-auto flex min-w-0 gap-1.5 text-right">
            {amounts(step).map((a) => (
              <span key={a.kind} className={COLOURS[a.kind]}>
                {a.text}
              </span>
            ))}
            {times > 1 && <span className="text-muted">×{times}</span>}
          </span>
        </li>
      ))}
      {more !== undefined && <li className="text-muted">and {more} more</li>}
    </ol>
  );
}
