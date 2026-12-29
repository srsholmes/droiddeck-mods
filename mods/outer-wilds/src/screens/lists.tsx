import { useState } from "react";
import { cardsOn, type LooseEnd } from "../logic/log.ts";
import type { Body, Entry, Log } from "../protocol.ts";
import { Globe, More, Photo, Unread } from "../parts/pieces.tsx";
import { Quiet } from "../parts/frame.tsx";

/** Where to go next: heard of but never visited, or marked by the game as unfinished. */
export function LooseEnds({ ends, bodies, onOpen }: { ends: LooseEnd[]; bodies: Body[]; onOpen: (id: string) => void }) {
  if (ends.length === 0) return <Quiet title="Nothing loose" text="Everything you have heard of, you have seen. Fly somewhere." />;
  return (
    <ul className="fade-list h-full px-4 pb-5 pt-2">
      {ends.map(({ entry, why, line }) => (
        <Row key={entry.id} entry={entry} body={bodies.find((b) => b.id === entry.body)} star={why === "more"} line={line} onOpen={onOpen} />
      ))}
    </ul>
  );
}

function Row({ entry, body, line, star, onOpen }: { entry: Entry; body?: Body | undefined; line: string; star: boolean; onOpen: (id: string) => void }) {
  return (
    <li className="border-b border-ink/15 last:border-0">
      <button type="button" onClick={() => onOpen(entry.id)} className="shade-text flex min-h-[62px] w-full items-center gap-3 py-1.5 text-left">
        <Photo entry={entry} w={68} h={50} tilt={-1.5} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-display text-[21px] leading-tight">{entry.name}</span>
            {entry.unread && <Unread size={18} />}
            {body && (
              <span className="ml-auto flex max-w-[45%] shrink-0 items-center gap-1.5 text-[16px]" style={{ color: entry.color }}>
                <Globe id={body.id} pic={body.pic} grey={body.state === "heard"} size={18} />
                <span className="truncate">{body.name}</span>
              </span>
            )}
          </span>
          <span className="flex items-center gap-1.5 text-[16px]">
            {star && <More size={16} />}
            <span className="truncate">{line}</span>
          </span>
        </span>
      </button>
    </li>
  );
}

/** The log's other page: a planet, and the player's cards on it. */
export function PlanetPage({ log, first, onOpen }: { log: Log; first: string | undefined; onOpen: (id: string) => void }) {
  const [chosen, choose] = useState(first);
  const body = log.bodies.find((b) => b.id === chosen) ?? log.bodies[0];
  if (!body) return <Quiet title="No planets yet" text="Your log names none so far." />;
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 gap-1 overflow-x-auto px-3 [scrollbar-width:none]" role="tablist">
        {log.bodies.map((b) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            aria-selected={b === body}
            aria-label={b.name}
            onClick={() => choose(b.id)}
            className={`relative shrink-0 rounded-full p-1.5 ${b === body ? "ember" : "opacity-75"}`}
          >
            <Globe id={b.id} pic={b.pic} grey={b.state === "heard"} size={b === body ? 62 : 50} />
            {b.unread && (
              <span className="absolute right-1 top-1">
                <Unread size={18} />
              </span>
            )}
          </button>
        ))}
      </div>
      <h1 className="shade-text px-4 pt-1 font-display text-[23px] leading-tight">{body.name}</h1>
      <ul className="fade-list min-h-0 flex-1 px-4 pb-5 pt-1">
        {cardsOn(log.entries, body.id).map((e) => (
          <Row key={e.id} entry={e} star={e.more} line={e.facts.at(-1) ?? "No notes yet."} onOpen={onOpen} />
        ))}
      </ul>
    </div>
  );
}
