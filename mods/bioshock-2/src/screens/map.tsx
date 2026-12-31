import type { TopicData } from "@mods/kit";
import { useMemo, useState } from "react";
import { rowsOf } from "../logic/goals.ts";
import { floorOf, viewOf } from "../logic/rooms.ts";
import { line, paragraphs } from "../logic/words.ts";
import { useRooms } from "../parts/art.tsx";
import { Frame, Paper } from "../parts/frame.tsx";
import type { protocol } from "../protocol.ts";
import { useSettings } from "../settings.ts";

type Place = TopicData<typeof protocol, "place">;
type Goals = TopicData<typeof protocol, "goals">;

/** Where the player has been, and beside it what they were doing. */
export function MapScreen({ place, goals, noGoals }: { place: Place | undefined; goals: Goals | undefined; noGoals: string }) {
  return (
    <main className="flex h-full gap-1.5 px-1.5 pt-1 portrait:flex-col">
      <Frame className="flex-[1.45]">
        {place ? <LevelMap key={place.level} place={place} /> : <Words title="The map can't be read" text="Setup says why." />}
      </Frame>
      <Paper className="my-1.5 flex-1">{goals ? <GoalList goals={goals} /> : <p className="text-[17px] leading-[22px]">{noGoals}</p>}</Paper>
    </main>
  );
}

const Words = ({ title, text }: { title: string; text?: string | undefined }) => (
  <div className="flex h-full flex-col justify-center gap-2 p-7">
    <h1 className="title text-[24px] leading-[27px]">{title}</h1>
    {text && <p className="text-[17px] leading-[22px]">{text}</p>}
  </div>
);

function LevelMap({ place }: { place: Place }) {
  const { hints } = useSettings();
  const rooms = useRooms(place.level);
  // a floor stays chosen until the player goes to another one; outside of every room they are still on the last one
  const on = floorOf(place.seen, place.room);
  const [last, setLast] = useState(on);
  const [chosen, choose] = useState<number>();
  if (on !== undefined && on !== last) {
    setLast(on);
    choose(undefined);
  }
  const view = useMemo(() => (rooms ? viewOf(rooms, place.seen, place.room, chosen ?? last) : undefined), [rooms, place, chosen, last]);
  const title = line(place.title) || "Rapture";
  const left = place.of - place.seen.length;
  const unseen = hints && left > 0 ? `${left} ${left === 1 ? "place" : "places"} not seen yet` : undefined;
  if (!view) {
    const why = rooms === null ? "There is no map of it to read." : rooms ? "Its map has none of the places you have been." : "Reading its map.";
    return <Words title={title} text={unseen ? `${why} ${unseen}.` : why} />;
  }
  const { box, floors, floor } = view;
  const next = floors[(floors.indexOf(floor) + 1) % floors.length]!;
  const point = Math.max(box.width, box.height) / 260; // about a pixel, whatever the size of the map
  return (
    <div className="flex h-full flex-col px-5 pb-5 pt-[18px]">
      <header className="relative z-10 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="title break-words text-[19px] leading-[22px]">{title}</h1>
          {unseen && <p className="text-[16px] leading-[20px] text-muted">{unseen}</p>}
        </div>
        {floors.length > 1 && (
          <button type="button" onClick={() => choose(next)} className="switch h-[44px] min-w-touch shrink-0 rounded-full px-3 text-[16px] font-bold">
            Floor {floors.indexOf(floor) + 1} of {floors.length}
          </button>
        )}
      </header>
      <svg
        role="img"
        aria-label="Where you have been"
        className="min-h-0 w-full flex-1 overflow-visible"
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        strokeWidth={point}
      >
        <defs>
          <linearGradient id="brass" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#f3d79a" />
            <stop offset="1" stopColor="#8d6a34" />
          </linearGradient>
          <radialGradient id="lamp">
            <stop offset="0" stopColor="#ffd873" />
            <stop offset="1" stopColor="#f08a12" />
          </radialGradient>
        </defs>
        {view.rooms.map((r) => (
          <path key={r.id} d={r.d} fillRule="evenodd" className={r.here ? (r.below ? "room-elsewhere" : "room-here") : r.below ? "room-below" : "room"} />
        ))}
      </svg>
    </div>
  );
}

function GoalList({ goals }: { goals: Goals }) {
  const { hints } = useSettings();
  const [open, toggle] = useState<string>();
  const rows = rowsOf(goals.list);
  if (!rows.length) return <p className="text-[18px] leading-[23px]">Nothing to do right now.</p>;
  return (
    <ul>
      {rows.map(({ key, goal }) => {
        const [text, hint] = [paragraphs(goal.text), hints ? paragraphs(goal.hint) : []];
        const more = (goal.current || open === key) && !goal.done;
        const count = goal.of !== undefined && goal.n !== undefined && ` ${goal.n}/${goal.of}`;
        return (
          <li key={key} className={goal.depth ? "" : "border-t border-[#5a1d08]/25 first:border-0"}>
            <button type="button" onClick={() => toggle(open === key ? undefined : key)} className="flex min-h-touch w-full items-start gap-2 py-2 text-left">
              {goal.depth ? <i className={goal.done ? "tick-done" : goal.current ? "tick-now" : "tick"} /> : null}
              <span
                className={
                  goal.depth
                    ? `text-[17px] leading-[21px] ${goal.done ? "line-through opacity-60" : goal.current ? "font-bold" : ""}`
                    : "font-display text-[19px] leading-[21px] text-[#5a1d08]"
                }
              >
                {line(goal.name)}
                {count && <b className="whitespace-nowrap">{count}</b>}
              </span>
            </button>
            {more &&
              text.map((p) => (
                <p key={p} className="pb-2 text-[16px] leading-[20px]">
                  {p}
                </p>
              ))}
            {more &&
              hint.map((p) => (
                <p key={p} className="mb-2 border-l-4 border-[#a5401c] pl-2 text-[16px] leading-[20px]">
                  {p}
                </p>
              ))}
          </li>
        );
      })}
    </ul>
  );
}
