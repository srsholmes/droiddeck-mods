import { RANKS, SUITS } from "../parts/playing-card.tsx";
import type { Deck } from "../protocol.ts";

/** How many of each card are still in the deck, ace first. */
export function DeckScreen({ deck }: { deck: Deck }) {
  const order = RANKS.map((_, i) => RANKS.length - 1 - i);
  const total = (i: number) => deck.suits.reduce((sum, s) => sum + s.ranks[i]!, 0);
  const cell = "text-center leading-none";
  return (
    <main className="flex h-full flex-col justify-between p-3">
      <h1 className="text-[28px] leading-none">
        {deck.left} <span className="text-muted">of {deck.total} cards left</span>
        {deck.stones !== undefined && <span className="text-muted">, {deck.stones} stone</span>}
      </h1>
      <table className="w-full table-fixed text-[24px]">
        <thead>
          <tr className="text-muted">
            <th className="w-8" />
            {order.map((i) => (
              <th key={i} className={`font-normal ${cell}`}>
                {RANKS[i]}
              </th>
            ))}
            <th className="w-10" />
          </tr>
        </thead>
        <tbody>
          {deck.suits.map(({ suit, ranks }) => (
            <tr key={suit} className="h-12">
              <th aria-label={SUITS[suit].name}>
                <span className="block rounded bg-[#fdfdf5] py-0.5 font-[system-ui] text-[20px] leading-tight" style={{ color: SUITS[suit].colour }}>
                  {SUITS[suit].sign}
                  {"\uFE0E"}
                </span>
              </th>
              {order.map((i) => (
                <td key={i} className={`${cell} ${ranks[i] === 0 ? "text-white/25" : ranks[i]! > 1 ? "text-accent" : ""}`}>
                  {ranks[i]}
                </td>
              ))}
              <td className="text-right leading-none text-muted">{ranks.reduce((a, b) => a + b, 0)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-10 text-muted">
            <th />
            {order.map((i) => (
              <td key={i} className={cell}>
                {total(i)}
              </td>
            ))}
            <td />
          </tr>
        </tfoot>
      </table>
      <p className="text-[18px] leading-tight text-muted">A card dealt face down still counts as in the deck.</p>
    </main>
  );
}
