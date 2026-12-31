import { useRef, useState, type ReactNode } from "react";
import { Pic } from "../art/pictures.tsx";
import { TROUBLE_WORDS } from "../data/words.ts";
import { brief } from "../logic/names.ts";
import { byNeed, counts, doing, isPressing, lineOf, reachable } from "../logic/needs.ts";
import { FaithSign, FoodSign, HealthSign } from "../parts/icons.tsx";
import { Cloth, Face, Groove, Quiet } from "../parts/pieces.tsx";
import type { Follower, Trouble } from "../protocol.ts";

/** Everyone, those in trouble first. Tapping one opens their page. */
export function FlockScreen({ list, open, onOpen }: { list: Follower[]; open: number | undefined; onOpen: (id?: number) => void }) {
  const [only, setOnly] = useState<Trouble>();
  const scrolled = useRef(0); // stays while one follower is open
  const one = list.find((f) => f.id === open);
  if (one) return <OneFollower of={one} onClose={() => onOpen(undefined)} />;
  if (list.length === 0) return <Quiet title="No followers yet" text="Everyone who joins your cult shows up here." />;
  const choose = (trouble: Trouble | undefined) => {
    scrolled.current = 0;
    setOnly(trouble);
  };
  const troubles = counts(list);
  const chosen = troubles.some((t) => t.trouble === only) ? only : undefined; // the last one was helped: all again
  const shown = byNeed(list).filter((f) => !chosen || reachable(f).includes(chosen));
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center px-2 pt-1">
        <Chip on={!chosen} onClick={() => choose(undefined)}>
          All {list.length}
        </Chip>
        {troubles.map(({ trouble, many }) => (
          <Chip key={trouble} on={chosen === trouble} onClick={() => choose(trouble)}>
            {TROUBLE_WORDS[trouble]} {many}
          </Chip>
        ))}
      </div>
      <ul
        ref={(el) => void (el && (el.scrollTop = scrolled.current))}
        onScroll={(e) => (scrolled.current = e.currentTarget.scrollTop)}
        className="fade-list grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(98px,1fr))] gap-y-2 px-2 pb-6 pt-1"
      >
        {shown.map((f) => {
          const line = lineOf(f);
          return (
            <li key={f.id} className="min-w-0">
              <button type="button" aria-label={f.name} onClick={() => onOpen(f.id)} className="flex w-full flex-col items-center px-0.5">
                <Face of={f} size={76} bad={line.bad} />
                <span className="shade-text -mt-0.5 w-full truncate text-center text-[18px]">{brief(f.name, 12)}</span>
                {line.bad ? (
                  <Cloth className="text-[16px]">{line.text}</Cloth>
                ) : (
                  <span className="shade-text w-full truncate py-0.5 text-center text-[16px] text-muted">{line.text}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="flex h-11 shrink-0 items-center px-1.5">
      <span className={`whitespace-nowrap px-2 py-1 text-[18px] ${on ? "cloth font-extrabold" : "shade-text text-muted"}`}>{children}</span>
    </button>
  );
}

/** One follower on parchment: who they are, how they feel, and what kind of person they are. */
function OneFollower({ of, onClose }: { of: Follower; onClose: () => void }) {
  const now = doing(of);
  const rows: [string, number | undefined, string, ReactNode][] = [
    ["Food", of.food, "#e27a2c", <FoodSign size={22} />],
    ["Rest", of.rest, "#5b78c9", <MoonSign />],
    ["Health", of.health, "#6fae49", <HealthSign size={22} />],
    ["Loyalty", of.loyalty, "#e0a83e", <FaithSign size={22} />],
  ];
  return (
    <article className="h-full p-3">
      <div className="paper relative flex h-full gap-3 p-4 pr-3">
        <div className="flex w-[142px] shrink-0 flex-col items-center gap-1.5 max-[480px]:w-[112px]">
          <Face of={of} size={112} bad={lineOf(of).bad} />
          {of.troubles.map((t) =>
            isPressing(t) ? (
              <Cloth key={t} className="text-[17px]">
                {TROUBLE_WORDS[t]}
              </Cloth>
            ) : (
              <span key={t} className="text-[17px] font-extrabold">
                {TROUBLE_WORDS[t]}
              </span>
            ),
          )}
          <span className="text-center text-[17px]">{of.away ? lineOf(of).text : now}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="pr-12 font-display text-[30px] leading-[0.95] [overflow-wrap:anywhere]">{of.name}</h1>
          <p className="mt-1 pr-10 text-[18px]">{facts(of).join(", ")}</p>
          <div className="fade-list -mr-1 mt-1 min-h-0 flex-1 pb-4 pr-2 pt-1">
            <dl className="grid grid-cols-[auto_auto_1fr] items-center gap-x-2 gap-y-1">
              {rows.map(([name, value, color, sign]) =>
                value === undefined ? null : (
                  <div key={name} className="contents">
                    <dt className="contents">
                      {sign}
                      <span className="text-[18px]">{name}</span>
                    </dt>
                    <dd>
                      <Groove name={name} value={value} color={color} />
                    </dd>
                  </div>
                ),
              )}
            </dl>
            <ul className="mt-2.5 grid gap-2">
              {of.traits?.map((t) => (
                <li key={t.name} className="flex items-start gap-2">
                  <Pic
                    name={t.pic}
                    className="h-9 w-9 shrink-0"
                    instead={<i className={`mt-1 h-4 w-4 shrink-0 rotate-45 ${t.good ? "bg-[#4f8a35]" : "bg-[#b3232c]"}`} />}
                  />
                  <span className="min-w-0">
                    <b className={`block text-[18px] font-extrabold ${t.good ? "text-[#33611f]" : "text-[#981620]"}`}>{t.name}</b>
                    {t.text && <span className="block text-[17px]">{t.text}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <button type="button" aria-label="Back to the flock" onClick={onClose} className="absolute right-1.5 top-1.5 grid h-12 w-12 place-items-center">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
            <path d="M5 4c5 7 10 12 16 18M21 4C15 10 9 16 5 22" fill="none" stroke="#a81722" strokeWidth="5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </article>
  );
}

function facts(f: Follower): string[] {
  const said: string[] = [];
  if (f.level !== undefined) said.push(`Level ${f.level}`);
  if (f.role) said.push(f.role);
  if (f.age !== undefined) said.push(`${f.age} ${f.age === 1 ? "day" : "days"} old`);
  if (f.old) said.push("an elder");
  if (f.child) said.push("a child");
  if (f.disciple) said.push("a disciple");
  if (f.married) said.push("married to you");
  return said;
}

const MoonSign = () => (
  <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden>
    <path d="M20 3a13 13 0 1 0 9 19A14 14 0 0 1 20 3Z" fill="#8ea6ea" stroke="#1a080e" strokeWidth="2.500" strokeLinejoin="round" />
  </svg>
);
