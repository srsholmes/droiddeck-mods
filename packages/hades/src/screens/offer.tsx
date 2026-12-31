import { slotName, judgeOffer, type Tone } from "../logic/offer.ts";
import { rarityColour } from "../parts/gods.ts";
import { Backdrop, BoonIcon, Figure, Sprite, Symbol, useSlab } from "../parts/pictures.tsx";
import type { Offer, Option } from "../protocol.ts";
import { useArt } from "../art/react.ts";
import { useRunView } from "./context.ts";

const TONES: Record<Tone, string> = { good: "text-good", plain: "", bad: "text-bad" };
const HEADERS: Record<string, string> = { hammer: "Daedalus Hammer", pom: "Pom of Power", chaos: "Chaos" };

/** The choices in the game's own order, each with what it does for the build. */
export function OfferScreen({ offer }: { offer: Offer }) {
  const { game, build, goal, hints } = useRunView();
  const verdicts = judgeOffer(game, build, goal, offer, hints);
  return (
    <>
      <Backdrop view="offer" biome={build.run.biome} god={offer.god} />
      <Figure who={offer.god} x={72} y={22} height={112} />
      <main className="absolute inset-y-0 left-0 right-16 flex flex-col px-2 pb-1 pt-1">
        <header className="flex h-10 shrink-0 items-center gap-2 px-1">
          {offer.god && <Symbol god={offer.god} size={36} />}
          <h2 className="whitespace-nowrap portrait:!text-[27px]">{offer.name ?? HEADERS[offer.kind ?? ""] ?? "Choose one"}</h2>
          {offer.rerolls !== undefined && offer.rerolls > 0 && (
            <span className="tag ml-auto bg-black/70 text-lg font-bold">
              {offer.rerolls} {offer.rerolls === 1 ? "reroll" : "rerolls"}
            </span>
          )}
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-1">
          {offer.options.map((option, i) => (
            <Row key={option.id} small={offer.options.length > 3} option={option} god={offer.god} verdict={verdicts[i]!} />
          ))}
        </div>
      </main>
    </>
  );
}

function Row({ option, god, small, verdict }: { option: Option; god?: string; small: boolean; verdict: ReturnType<typeof judgeOffer>[number] }) {
  const { game, build } = useRunView();
  const art = useArt();
  const trait = build.rules.traits[option.id];
  const rarity = trait?.kind === "duo" ? "Duo" : option.rarity;
  const slab = useSlab(rarity);
  const slot = slotName(game, option.slot ?? trait?.slot);
  // Chaos has two things to say on each card.
  const size = small || verdict.then ? "text-[19px] leading-[21px] portrait:text-[17px] portrait:leading-[18px]" : "text-[22px] leading-6";
  return (
    <article
      className={`slab flex max-h-[114px] portrait:max-h-[150px] min-h-0 flex-1 items-center gap-2 pl-1 ${verdict.best ? "best" : ""} ${option.blocked ? "opacity-60" : ""}`}
      style={slab}
    >
      <BoonIcon icon={option.icon ?? trait?.icon} god={god ?? build.godsOf(option.id)[0]} name={option.name} rarity={rarity} size={small ? 80 : 102} />
      <div className="min-w-0 flex-1">
        <h3 className={small ? "!text-[21px] !leading-6 portrait:!text-[19px] portrait:!leading-[21px]" : ""}>
          {option.name ?? build.name(option.id)}
          {verdict.best && <em className="tag ml-2 bg-accent align-[4px] text-[17px] not-italic leading-[22px] text-ground">Best pick</em>}
        </h3>
        <p className={`text-lg font-bold leading-[21px] ${small ? "portrait:text-base portrait:leading-[18px]" : ""}`}>
          {rarity && <span style={{ color: rarityColour(rarity) }}>{rarity}</span>}
          {rarity && slot ? " " : ""}
          {slot}
          {trait?.el && <Sprite name={art.plan.element(trait.el)} size={20} className="ml-1 align-[-3px]" />}
          {verdict.note && (
            <span className="text-muted">
              {rarity || slot ? ", " : ""}
              {verdict.note}
            </span>
          )}
        </p>
        <p className={`font-extrabold ${size} ${TONES[verdict.tone]}`}>{verdict.text}</p>
        {verdict.then && <p className={`font-extrabold ${size}`}>{verdict.then}</p>}
      </div>
    </article>
  );
}
