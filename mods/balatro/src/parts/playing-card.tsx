import type { Card } from "../protocol.ts";

export const SUITS = {
  S: { sign: "♠", name: "spades", colour: "#3c4a66" },
  H: { sign: "♥", name: "hearts", colour: "#e8352b" },
  C: { sign: "♣", name: "clubs", colour: "#1f6f63" },
  D: { sign: "♦", name: "diamonds", colour: "#d9680c" },
} as const;

export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;
export const rankName = (rank: number) => RANKS[rank - 2] ?? "?";

/** A small card with a big rank, to know it at a glance. Drawn by us, in the colours of the game's high-contrast cards. */
export function PlayingCard({ card, small = false }: { card: Card; small?: boolean }) {
  const size = small ? "h-6 min-w-[36px] flex-row gap-0.5 rounded px-1 text-[20px]" : "h-[58px] w-[42px] flex-col rounded-md text-[28px]";
  const base = `block-shadow flex shrink-0 items-center justify-center leading-none ${size}`;
  if (card.hidden)
    return (
      <span data-icon aria-label="face-down card" className={`${base} border-2 border-white bg-[#b3433b] text-white`}>
        ?
      </span>
    );
  if (card.stone)
    return (
      <span data-icon aria-label="stone card" className={`${base} bg-[#8b9396] text-white`}>
        {small ? "Stone" : <i className="text-[17px] not-italic">Stone</i>}
      </span>
    );
  const suit = card.suit && SUITS[card.suit];
  return (
    <span data-icon className={`${base} bg-[#fdfdf5]`} style={{ color: suit?.colour ?? "#333" }}>
      <span>{card.rank ? rankName(card.rank) : "?"}</span>
      <span className="font-[system-ui] text-[0.75em]">{suit ? `${suit.sign}\uFE0E` : ""}</span>
    </span>
  );
}
