import { LOCK, MATERIAL, HEART } from "../art/art.ts";
import { type Change, fit, isGood, lettering, type Offer, remark, roman, signed, title, twist } from "../logic/offer.ts";
import { Lit, Picture } from "./picture.tsx";
import { Pips } from "./pips.tsx";
import { Words } from "./words.tsx";

/** One thing on offer. `room`: how many small lines fit below its name. */
export function OfferCard({
  offer,
  room,
  dear,
  paysHp,
  numbered,
  onOpen,
}: {
  offer: Offer;
  room: number;
  dear: boolean;
  paysHp?: boolean;
  numbered: boolean;
  onOpen: () => void;
}) {
  const name = title(offer, numbered || !!offer.weapon);
  // One number and nothing else, like most level-ups: draw it large. Two would leave no height for their names.
  const roomy = offer.changes.length <= 1 && !offer.text && !offer.sets?.length && !offer.stats;
  const wanted = offer.changes.length + (offer.sets?.length ?? 0) + (offer.text ? 2 : 0);
  const { sets, changes, words, spare, more } = fit(offer, room);
  const small = !roomy && (wanted > room - 2 || words !== "");
  const [tall, size] = small
    ? ["h-[64px]", "h-[58px] w-[58px] portrait:h-[56px] portrait:w-[56px]"]
    : roomy && offer.price === undefined
      ? ["h-[138px]", "h-[122px] w-[122px] portrait:h-[56px] portrait:w-[56px]"]
      : ["h-[98px]", "h-[86px] w-[86px] portrait:h-[56px] portrait:w-[56px]"];
  // One long name makes every lamp row of the card slim, so the rows stay in line.
  const slim = sets.some((set) => set.name.length > 4);
  const said = remark(offer);
  return (
    <button
      type="button"
      aria-label={name}
      onClick={onOpen}
      data-tier={offer.tier}
      className={`card flex min-h-0 min-w-0 flex-col text-left ${offer.focus ? "lit" : ""}`}
    >
      <span className="relative flex w-full flex-col portrait:flex-row portrait:items-center portrait:gap-1 portrait:pr-2">
        <span className="relative block w-full portrait:w-[68px] portrait:shrink-0">
          <Lit path={offer.icon} name={offer.name} className={`w-full rounded-t-[11px] portrait:h-[62px] ${tall}`} size={size} />
          <Marks offer={offer} numbered={numbered} />
        </span>
        <b
          className={`outlined flex min-h-[34px] w-full min-w-0 items-center justify-center px-1.5 text-center font-extrabold leading-[1.02] portrait:flex-1 ${lettering(offer.name)}`}
        >
          <span className="broken line-clamp-2 min-w-0">{offer.name}</span>
        </b>
      </span>
      <span className="flex min-h-0 w-full flex-1 flex-col gap-px overflow-hidden px-2 pt-0.5">
        {sets.map((set) => (
          <span key={set.name} className="label flex h-[21px] shrink-0 items-center justify-between gap-1 text-[14px] font-bold">
            <span className="truncate [font-stretch:62%]">{set.name}</span>
            <Pips now={set.now} after={set.after} most={set.most} slim={slim} />
          </span>
        ))}
        {changes.map((change) => (roomy ? <Large key={change.key} change={change} /> : <Small key={change.key} change={change} />))}
        {words && <Words text={words} most={Math.floor((spare * 22) / 16)} className="text-[14px] leading-[16px]" />}
        {more > 0 && <span className="text-[14px] text-muted">and {more} more</span>}
      </span>
      {said && <span className={`w-full truncate px-2 pb-1 text-center text-[14px] font-bold ${said.tone}`}>{said.text}</span>}
      {offer.price !== undefined && (
        <Price
          amount={offer.price}
          dear={dear}
          paysHp={paysHp}
          className={`mx-2 mb-2 h-[34px] self-stretch ${offer.price > 9999 ? "text-[17px]" : "text-[21px]"}`}
        />
      )}
    </button>
  );
}

/** The tier as a number for weapons and level-ups, the lock, and a word for what a DLC changed. */
export function Marks({ offer, numbered }: { offer: Offer; numbered: boolean }) {
  const tier = numbered || offer.weapon ? roman(offer.tier) : "";
  const changed = twist(offer);
  return (
    <>
      {tier && (
        <em
          data-over
          className="badge absolute right-1.5 top-1 pl-1.5 pr-1 text-[16px] font-extrabold not-italic leading-tight tracking-wider portrait:right-0"
        >
          {tier}
        </em>
      )}
      {offer.locked && (
        <span data-over className="absolute left-1.5 top-1">
          <Picture path={LOCK} over className="h-6 w-6" instead={<span className="outlined text-[14px] font-bold">Locked</span>} />
        </span>
      )}
      {changed && (
        <em data-over className="outlined absolute bottom-0 left-0 w-full truncate text-center text-[15px] font-extrabold not-italic text-accent">
          {changed}
        </em>
      )}
    </>
  );
}

export function Price({ amount, dear, paysHp, before, className }: { amount: number; dear: boolean; paysHp?: boolean; before?: string; className: string }) {
  return (
    <span className={`bone flex shrink-0 items-center justify-center gap-1.5 font-extrabold tabular-nums leading-none ${dear ? "dear" : ""} ${className}`}>
      {before && <span>{before}</span>}
      <Picture path={paysHp ? HEART : MATERIAL} className="h-[1.05em] w-[1.05em]" instead={paysHp ? <span className="text-[14px]">HP</span> : null} />
      <span>{amount}</span>
    </span>
  );
}

function Small({ change }: { change: Change }) {
  const { icon, name, now, after } = change;
  const tone = isGood(change) ? "good" : "bad";
  const tight = `${after}${after - now}`.length > 6;
  const label = (
    <span className={`min-w-0 flex-1 truncate text-[14px] font-semibold ${name.length > 15 ? "[font-stretch:52%]" : "[font-stretch:64%]"}`}>{name}</span>
  );
  return (
    <span className="flex h-[21px] shrink-0 items-center gap-1.5 tabular-nums leading-none">
      {icon ? <Picture path={icon} className="h-[20px] w-[20px]" instead={label} /> : label}
      {icon && <b className={`outlined mr-auto font-extrabold ${tight ? "text-[16px] [font-stretch:55%]" : "text-[20px] [font-stretch:68%]"}`}>{after}</b>}
      <b
        className={`outlined font-extrabold ${tight ? "text-[14px] [font-stretch:55%]" : "text-[15px] [font-stretch:68%]"} ${tone}`}
        aria-label={signed(after - now)}
      >
        <Delta by={after - now} />
      </b>
    </span>
  );
}

function Large({ change }: { change: Change }) {
  const { icon, name, now, after } = change;
  return (
    <span className="flex min-h-0 flex-1 flex-col items-center justify-center gap-0.5 leading-none tabular-nums">
      <span className="flex items-center gap-2">
        <Picture path={icon} className="h-[28px] w-[28px]" />
        <b className={`outlined font-extrabold ${String(after).length > 3 ? "text-[23px] [font-stretch:62%]" : "text-[32px]"}`}>{after}</b>
      </span>
      <span className="max-w-full shrink-0 truncate text-[14px] leading-tight [font-stretch:68%]">{name}</span>
      <b className={`outlined pt-1 text-[18px] font-extrabold ${isGood(change) ? "good" : "bad"}`}>
        <Delta by={after - now} />
      </b>
    </span>
  );
}

export const Delta = ({ by }: { by: number }) => <span className={`arrow ${by < 0 ? "arrow-down" : ""}`}>{Math.abs(by)}</span>;
