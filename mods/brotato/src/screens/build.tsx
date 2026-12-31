import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { type Build, keys, roman, title, twist } from "../logic/offer.ts";
import { Lit } from "../parts/picture.tsx";
import { Pips } from "../parts/pips.tsx";
import { Words } from "../parts/words.tsx";
import { Thing } from "./one.tsx";

type Owned = Build["weapons"][number] & { count?: number };

/** What the player carries: weapons, what their sets bring and what one more would, and every item. */
export function BuildScreen({ build }: { build: Build }) {
  const [open, setOpen] = useState<string>();
  const top = useRef(0);
  const things: Owned[] = [...build.weapons, ...build.items];
  const chosen = open === undefined ? undefined : things[keys(things).indexOf(open)];
  if (chosen)
    return (
      <Thing thing={chosen} name={title(chosen, chosen.count === undefined)} onBack={() => setOpen(undefined)}>
        {twist(chosen) && <p className="pb-1 text-[17px] font-bold text-accent">{twist(chosen)}</p>}
        {chosen.count !== undefined && chosen.count > 1 && <p className="pb-1 text-[17px] text-muted">You have {chosen.count}. Each one:</p>}
        {chosen.sets && <p className="label pb-1 text-[17px] font-bold">{chosen.sets.join(", ")}</p>}
        {chosen.text ? (
          <Words text={chosen.text} className="space-y-1 text-[18px] leading-tight" />
        ) : (
          <p className="text-[17px] text-muted">No text from the game.</p>
        )}
      </Thing>
    );
  return <Everything build={build} top={top} onOpen={setOpen} />;
}

/** `top`: how far the list was scrolled, so that it is there again after a look at one thing. */
function Everything({ build, top, onOpen }: { build: Build; top: RefObject<number>; onOpen: (key: string) => void }) {
  const { weapons, items, sets } = build;
  const names = keys([...weapons, ...items]);
  const list = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = top.current;
  }, [top]);
  const free = Math.max(0, (build.slots ?? weapons.length) - weapons.length);
  return (
    <main ref={list} onScroll={(e) => void (top.current = e.currentTarget.scrollTop)} className="scroll h-full px-2.5 pb-3">
      <Head left="Weapons" right={build.slots === undefined ? String(weapons.length) : `${weapons.length} of ${build.slots}`} />
      <div className="grid grid-cols-6 gap-[7px] portrait:grid-cols-4">
        {weapons.map((weapon, i) => (
          <Plate key={i} thing={weapon} badge={roman(weapon.tier)} tall onTap={() => onOpen(names[i]!)} />
        ))}
        {Array.from({ length: Math.min(free, 12) }, (_, i) => (
          <div key={`free ${i}`} className="gone h-[82px]" />
        ))}
      </div>
      {sets.length > 0 && (
        <div className={`mt-2 grid gap-[7px] portrait:grid-cols-1 ${sets.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
          {sets.map((set) => (
            <section key={set.name} className="board px-3 py-1.5 leading-tight">
              <h3 className="flex items-center justify-between gap-2 text-[17px] font-extrabold">
                <span className="outlined truncate">{set.name}</span>
                <Pips now={set.count} most={set.most} />
              </h3>
              {set.now && <Words text={set.now.join("\n")} className="broken text-[15px] font-bold" />}
              {set.next && (
                <div className="flex gap-1.5 text-[15px] text-muted">
                  <span className="shrink-0">With {set.next.count}:</span>
                  <Words text={set.next.lines.join("\n")} className="broken min-w-0" />
                </div>
              )}
            </section>
          ))}
        </div>
      )}
      <Head left="Items" right={String(items.reduce((sum, item) => sum + item.count, 0))} />
      {items.length === 0 && <p className="outlined text-[17px]">None yet.</p>}
      <div className="grid grid-cols-8 gap-1.5 portrait:grid-cols-6">
        {items.map((item, i) => (
          <Plate key={i} thing={item} count={item.count} onTap={() => onOpen(names[weapons.length + i]!)} />
        ))}
      </div>
    </main>
  );
}

const Head = ({ left, right }: { left: string; right: string }) => (
  <h2 className="outlined flex justify-between px-1 pb-1 pt-2 text-[16px] font-extrabold">
    <span>{left}</span>
    <span className="tabular-nums text-muted">{right}</span>
  </h2>
);

function Plate({ thing, badge, count = 1, tall, onTap }: { thing: Owned; badge?: string; count?: number; tall?: boolean; onTap: () => void }) {
  return (
    <button type="button" aria-label={thing.name} data-tier={thing.tier} onClick={onTap} className={`plate block w-full ${tall ? "h-[82px]" : "h-[57px]"}`}>
      <Lit path={thing.icon} name={thing.name} className="h-full w-full" size={tall ? "h-[66px] w-[66px]" : "h-[43px] w-[43px]"} />
      {badge && (
        <em data-over className="badge absolute right-1 top-1 pl-1 pr-0.5 text-[14px] font-extrabold not-italic leading-tight tracking-wider">
          {badge}
        </em>
      )}
      {twist(thing) && (
        <b
          data-over
          className="outlined absolute inset-x-0 bottom-0 truncate text-center text-[14px] font-extrabold leading-tight text-accent [font-stretch:66%]"
        >
          {twist(thing)}
        </b>
      )}
      {count > 1 && (
        <b data-over className="outlined absolute bottom-0 right-1 text-[17px] font-extrabold">
          {count}
        </b>
      )}
    </button>
  );
}
