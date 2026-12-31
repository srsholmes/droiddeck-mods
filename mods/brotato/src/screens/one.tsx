import type { ReactNode } from "react";
import { isGood, type Offer, remark, title } from "../logic/offer.ts";
import { Delta, Marks, Price } from "../parts/card.tsx";
import { Lit, Picture } from "../parts/picture.tsx";
import { Pips } from "../parts/pips.tsx";
import { Words } from "../parts/words.tsx";

interface Props {
  offer: Offer;
  dear: boolean;
  paysHp?: boolean;
  numbered: boolean;
  onBack?: () => void;
}

/** One thing on offer with everything about it: every stat before and after, its sets and the game's own words. */
export function OneScreen({ offer, dear, paysHp, numbered, onBack }: Props) {
  const said = remark(offer);
  return (
    <Thing
      thing={offer}
      name={title(offer, numbered || !!offer.weapon)}
      onBack={onBack}
      marks={<Marks offer={offer} numbered={numbered} />}
      foot={
        <>
          {said && <p className={`px-2 text-center text-[16px] font-bold leading-tight ${said.tone}`}>{said.text}</p>}
          {offer.price !== undefined && <Price amount={offer.price} dear={dear} paysHp={paysHp} className="h-[40px] text-[23px]" />}
          {offer.recycle !== undefined && <Price amount={offer.recycle} dear={false} before="Recycle" className="h-[40px] text-[17px]" />}
        </>
      }
    >
      {offer.changes.map((change) => (
        <p key={change.key} className="flex min-h-[33px] items-center gap-2 tabular-nums leading-none">
          <Picture path={change.icon} className="h-7 w-7" />
          <span className="broken min-w-0 flex-1 text-[17px]">{change.name}</span>
          <span className="text-[19px] text-muted">{change.now}</span>
          <b className="outlined min-w-[40px] text-right text-[26px] font-extrabold">{change.after}</b>
          <b className={`outlined min-w-[46px] text-right text-[18px] font-extrabold ${isGood(change) ? "good" : "bad"}`}>
            <Delta by={change.after - change.now} />
          </b>
        </p>
      ))}
      {offer.sets?.map((set) => (
        <p key={set.name} className="label flex min-h-[30px] items-center justify-between gap-2 text-[17px] font-bold">
          <span className="broken min-w-0">
            {set.name}, {set.after} of {set.most}
          </span>
          <Pips now={set.now} after={set.after} most={set.most} />
        </p>
      ))}
      {offer.text && <Words text={offer.text} className="mt-1 text-[17px] leading-tight" />}
      {offer.stats && <Words text={offer.stats} className="mt-2 border-t-2 border-white/10 pt-2 text-[17px] leading-tight" />}
      {offer.owned !== undefined && (
        <p className="mt-2 text-[16px] text-muted">
          {offer.owned === 0 ? "You have none of these yet." : `You have ${offer.owned}.`}
          {offer.most !== undefined && ` The most is ${offer.most}.`}
        </p>
      )}
    </Thing>
  );
}

/** A picture on the left, or above, and a board with everything about it. */
export function Thing({
  thing,
  name,
  marks,
  foot,
  onBack,
  children,
}: {
  thing: { name: string; icon?: string; tier?: number };
  name: string;
  marks?: ReactNode;
  foot?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <main className="grid h-full grid-cols-[190px_1fr] gap-2.5 px-2.5 pb-2.5 pt-2 portrait:grid-cols-1 portrait:grid-rows-[auto_1fr]">
      <section data-tier={thing.tier} className="card flex min-h-0 flex-col portrait:min-h-[170px] portrait:flex-row">
        <div className="relative min-h-0 w-full flex-1 portrait:w-[150px] portrait:flex-none">
          <Lit path={thing.icon} name={thing.name} className="h-full w-full rounded-t-[11px]" size="max-h-full h-[118px] w-[118px]" />
          {marks}
        </div>
        <div className="flex shrink-0 flex-col gap-1.5 p-2 portrait:min-w-0 portrait:flex-1 portrait:justify-center">
          <h1 className={`broken outlined text-center font-extrabold leading-none ${name.length > 20 ? "text-[17px]" : "text-[21px]"}`}>{name}</h1>
          {foot}
          {onBack && (
            <button type="button" onClick={onBack} className="key min-h-touch text-[17px] font-extrabold">
              Back
            </button>
          )}
        </div>
      </section>
      <section className="board scroll min-h-0 px-3.5 py-2.5">{children}</section>
    </main>
  );
}
