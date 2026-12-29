import { number } from "../logic/number.ts";
import type { Hand } from "../protocol.ts";

/** Every poker hand you know, with its level and what it starts from. */
export function HandsScreen({ hands }: { hands: readonly Hand[] }) {
  return (
    <main className="h-full overflow-y-auto px-3 py-2">
      <ul className="space-y-1.5 text-[22px] leading-none">
        {hands.map((hand) => (
          <li key={hand.key} className="flex items-center gap-2 rounded-lg bg-black/25 px-2 py-1.5">
            <span
              className={`w-[76px] shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-center ${hand.level > 1 ? "bg-accent text-ground" : "bg-panel text-muted"}`}
            >
              lvl {hand.level}
            </span>
            <span className="min-w-0 flex-1 truncate">{hand.name}</span>
            <span className="w-[70px] shrink-0 truncate rounded bg-[#009dff] px-1.5 py-0.5 text-right">{number(hand.chips)}</span>
            <span className="text-danger">X</span>
            <span className="w-[58px] shrink-0 truncate rounded bg-danger px-1.5 py-0.5">{number(hand.mult)}</span>
            <span className="w-14 shrink-0 text-right text-[19px] text-muted">{hand.played ? `${hand.played}×` : ""}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
