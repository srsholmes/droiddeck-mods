import { useSize } from "@mods/ui";
import { useMemo, useRef } from "react";
import { connected } from "../logic/log.ts";
import type { Entry, Log } from "../protocol.ts";
import { Globe, More, Photo, Unread } from "../parts/pieces.tsx";

/** One card: its photo, and everything the player wrote down about it. */
export function Card({ log, entry, onOpen, onClose }: { log: Log; entry: Entry; onOpen: (id: string) => void; onClose: () => void }) {
  const body = log.bodies.find((b) => b.id === entry.body);
  const near = connected(log, entry.id);
  const box = useRef<HTMLDivElement>(null);
  const measured = useSize(box);
  const size = useMemo(() => ({ w: measured?.width ?? 0, h: measured?.height ?? 0 }), [measured]);
  const tall = size.h > size.w;
  const photo = tall ? Math.min(size.w * 0.42, size.h * 0.32) : Math.min(size.w * 0.42, size.h - 74);
  return (
    <div ref={box} className={`flex h-full gap-4 px-4 pt-2 ${tall ? "flex-col" : ""}`} data-clip>
      {size.w > 0 && (
        <div className={`flex shrink-0 gap-3 ${tall ? "items-center" : "flex-col"}`}>
          <Photo entry={entry} w={photo} h={photo} tilt={-0.8} />
          {entry.more && (
            <p className="shade-text flex items-center gap-2 text-[16px] font-bold leading-tight text-accent" style={{ maxWidth: tall ? undefined : photo }}>
              <More size={22} />
              {log.moreText ?? "There is more to explore here."}
            </p>
          )}
        </div>
      )}
      <div className="shade-text flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 pt-1">
            <h1 className="font-display text-[27px] leading-[1.05] [overflow-wrap:anywhere]">{entry.name}</h1>
            {body && (
              <p className="mt-1 flex items-center gap-2 text-[16px]" style={{ color: entry.color }}>
                <Globe id={body.id} pic={body.pic} grey={body.state === "heard"} size={20} />
                {body.name}
                {entry.unread && <Unread />}
              </p>
            )}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 -mt-1 grid h-touch min-h-touch w-11 shrink-0 place-items-center">
            <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" aria-hidden>
              <path d="M2 2 18 18M18 2 2 18" />
            </svg>
          </button>
        </div>
        <div className="fade-list min-h-0 flex-1 pb-6 pt-2">
          <ul className="grid gap-2 text-[16px]">
            {entry.facts.map((fact, i) => (
              <li key={i} className="flex gap-2.5">
                <i className="mt-[7px] h-2 w-2 shrink-0 rotate-45" style={{ background: entry.color }} />
                <span className="min-w-0 [overflow-wrap:anywhere]">{fact}</span>
              </li>
            ))}
            {entry.facts.length === 0 && <li className="text-muted">No notes on this yet.</li>}
          </ul>
          {near.length > 0 && (
            <div className="mt-3">
              <h2 className="font-display text-[19px] text-muted">Joined to</h2>
              {near.map((e) => (
                <button key={e.id} type="button" onClick={() => onOpen(e.id)} className="flex min-h-touch w-full items-center gap-3 text-left text-[16px]">
                  <Photo entry={e} w={44} h={34} />
                  <span className="min-w-0 truncate">{e.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
