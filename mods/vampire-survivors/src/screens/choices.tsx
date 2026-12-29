import type { Choice } from "../logic/choices.ts";
import { type Gear, nameOf } from "../logic/gear.ts";
import { Icon } from "../parts/icon.tsx";

function Pips({ from, of }: { from: number; of: number }) {
  if (of > 10 || of < 2) return null;
  return (
    <span className="pips flex shrink-0 gap-[3px]" aria-hidden>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < from ? "pip pip-on" : i === from ? "pip pip-next" : "pip"} />
      ))}
    </span>
  );
}

function title(g: Gear | undefined, { card }: Choice) {
  if (card.kind === "gear") return g ? nameOf(g, card.id) : "Weapon or passive";
  if (card.kind === "limit") return card.id !== undefined && g ? nameOf(g, card.id) : "Limit break";
  return card.name ?? "Something else";
}

function detail({ card, next }: Choice) {
  if (card.kind === "limit") return "beyond its last level";
  if (card.kind === "item") return "";
  return next ? (next.last ? "last level" : `level ${next.from} > ${next.to}`) : "new";
}

/** The level-up screen: the same cards in the same order, each with where it leads. */
export function ChoicesScreen({ list, g }: { list: Choice[]; g?: Gear }) {
  return (
    <>
      <h1 className="shade shrink-0 px-1 font-display text-[24px] leading-[34px]">Level up!</h1>
      <ol className="scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        {list.map((c, i) => {
          const { card, next, leads, best } = c;
          const item = card.kind !== "item" && card.id !== undefined ? g?.items.get(card.id) : undefined;
          return (
            <li key={i} className={`window flex min-h-[72px] flex-1 items-center gap-3 px-2 ${best ? "window-gold" : ""}`}>
              {card.kind !== "item" && <Icon item={item} box={50} glow={best} />}
              <span className="min-w-0 flex-1">
                {best && <b className="block text-[15px] leading-tight text-accent">Helps most (our pick)</b>}
                <span className="block leading-tight">
                  <b className="text-[20px]">{title(g, c)}</b> <span className="whitespace-nowrap text-[16px] text-muted">{detail(c)}</span>
                </span>
                {leads && <span className="block text-[16px] leading-tight">{leads}</span>}
              </span>
              {next && item && <Pips from={next.from} of={item.levels} />}
            </li>
          );
        })}
        {!list.length && <li className="window p-3 text-[18px]">Look at the top screen: the cards cannot be read here.</li>}
      </ol>
    </>
  );
}
