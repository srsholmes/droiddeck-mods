import { useState } from "react";
import { chapterPicture, LAMBDA, useArt, usePicture } from "../art/library.ts";
import { CACHES } from "../data/caches.ts";
import type { Chapter } from "../data/chapters.ts";
import { cachesOfChapter, nearest } from "../logic/finds.ts";
import { Digits } from "../parts/glyph.tsx";

interface Props {
  hints: boolean;
  onHints: () => void;
  chapter: Chapter;
  map: string;
  at?: [number, number, number];
  found: ReadonlySet<string>;
  /** The tick that can be taken back, if any. */
  undo?: string;
  onMark: (id: string) => void;
  onUnmark: (id: string) => void;
}

/** Where you are. Without hints: what you found, and never how many there are here or that there are none. */
export function ChapterScreen({ hints, onHints, chapter, map, at, found, undo, onMark, onUnmark }: Props) {
  const { titles } = useArt();
  const picture = usePicture(chapterPicture(chapter.key));
  // Closes by itself on the next map: the answer would be about another cache.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const caches = cachesOfChapter(chapter.key);
  const have = caches.filter((c) => found.has(c.id)).length;
  const left = caches.length - have;
  const open = hints && openOn === map && left > 0;
  const number = Number.parseInt(chapter.key, 10);
  const title = titles[chapter.key];
  return (
    <>
      <section className="flex shrink-0 items-center gap-4">
        {picture && (
          <div className="glass shrink-0 p-1.5">
            <img src={picture} alt="" className={`block rounded-[0.35rem] ${open ? "w-[7rem]" : "w-[min(15rem,42vw)]"}`} />
          </div>
        )}
        <div className="lift min-w-0 pl-1">
          {title && <p className="text-[1.05rem] text-accent">Chapter {number}</p>}
          <h1 className={`font-light leading-[1.1] ${open ? "text-[1.5rem]" : "text-[2rem]"}`}>{title ?? `Chapter ${number}`}</h1>
        </div>
      </section>

      <section className="glass flex min-h-0 flex-1 flex-col justify-center gap-2.5 px-4 py-2.5">
        {open ? (
          <Hint
            hint={nearest(map, at, found)}
            located={at !== undefined}
            onClose={() => setOpenOn(null)}
            onMark={(id) => {
              onMark(id);
              setOpenOn(null);
            }}
          />
        ) : !hints ? (
          <>
            <p className="flex items-baseline gap-2 whitespace-nowrap text-[1.1rem]">
              <Digits value={have} className="glow text-[2.4rem] text-accent" />
              {have === 1 ? "lambda cache" : "lambda caches"} found in this chapter
            </p>
            {have > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-hidden>
                {caches.slice(0, have).map((c) => (
                  <Tile key={c.id} on />
                ))}
              </ul>
            )}
          </>
        ) : caches.length === 0 ? (
          <p className="text-[1.3rem]">No lambda caches in this chapter.</p>
        ) : (
          <>
            <p className="flex items-baseline gap-2 whitespace-nowrap text-[1.1rem]">
              <Digits value={have} className="glow text-[2.4rem] text-accent" />
              of {caches.length} lambda caches found
            </p>
            <ul className="flex flex-wrap gap-1.5" aria-hidden>
              {caches.map((c, i) => (
                <Tile key={c.id} on={i < have} />
              ))}
            </ul>
          </>
        )}
        {!open && (
          <p className="text-[0.95rem] leading-snug text-muted">
            {found.size} of {CACHES.length} in all. The game lists a find at the next area.
          </p>
        )}
      </section>

      {!hints && (
        <button type="button" onClick={onHints} className="lift min-h-[2.8rem] shrink-0 text-[1rem] text-muted">
          Hints are off. <span className="underline underline-offset-2">Turn on</span>
        </button>
      )}
      {hints && !open && (left > 0 || undo) && (
        <div className="flex shrink-0 gap-2">
          {left > 0 && (
            <button type="button" className={`${AMBER} flex-1`} onClick={() => setOpenOn(map)}>
              How far is the nearest?
            </button>
          )}
          {undo && (
            <button type="button" className={`${GLASS} ${left > 0 ? "" : "flex-1"}`} onClick={() => onUnmark(undo)}>
              Undo tick
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Tile({ on }: { on: boolean }) {
  const picture = usePicture(LAMBDA);
  const shape = "grid h-9 w-9 place-items-center rounded-[0.3rem] text-[1.4rem] font-semibold leading-none";
  if (picture)
    return (
      <img
        src={picture}
        alt=""
        className={`h-9 w-9 rounded-[0.3rem] ${on ? "shadow-[0_0_0.7rem_rgb(255_140_0/0.55)]" : "opacity-50 brightness-75 grayscale"}`}
      />
    );
  return <span className={`${shape} ${on ? "bg-gradient-to-br from-[#f0a030] to-[#b85a08] text-black" : "bg-ink/15 text-ink/40"}`}>λ</span>;
}

const AMBER =
  "min-h-[3rem] rounded-[0.6rem] bg-gradient-to-b from-[#ffdc6e] to-[#e39a1c] px-5 text-[1.15rem] font-semibold text-[#1c1404] shadow-[inset_0_1px_0_rgb(255_250_225/0.7),0_0.3rem_1rem_rgb(0_0_0/0.45)] active:brightness-110";
const GLASS = "glass min-h-[3rem] px-5 text-[1.1rem] text-accent active:brightness-150";

/** Only how far, and whether to look up or down. Never a direction, a name or a picture. */
function Hint({ hint, located, onClose, onMark }: { hint?: ReturnType<typeof nearest>; located: boolean; onClose: () => void; onMark: (id: string) => void }) {
  return (
    <>
      {hint ? (
        <div className="flex items-center gap-6">
          <Level level={hint.level} />
          <div>
            <p className="text-[1.05rem] text-muted">Nearest lambda cache, in a straight line</p>
            <p className="flex items-baseline gap-2 text-[1.8rem]">
              <Digits value={hint.metres} className="glow text-[4.6rem] text-accent" />m
            </p>
            <p className="text-[1.2rem]">{hint.level === "level" ? "at your height" : `${hint.level} you`}</p>
          </div>
        </div>
      ) : (
        <p className="text-[1.3rem]">
          {located ? "None left in this area. The others are elsewhere in the chapter." : "The game has not said where you are yet."}
        </p>
      )}
      <div className="mt-1 flex gap-2">
        {hint && (
          <button type="button" className={`${AMBER} flex-1`} onClick={() => onMark(hint.id)}>
            Got it
          </button>
        )}
        <button type="button" className={`${GLASS} ${hint ? "" : "flex-1"}`} onClick={onClose}>
          Hide
        </button>
      </div>
    </>
  );
}

const TURN = { above: "", below: "rotate-180", level: "hidden" };

function Level({ level }: { level: "above" | "below" | "level" }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 40 60"
      className={`h-[5.5rem] shrink-0 text-accent drop-shadow-[0_0_8px_rgb(255_176_0/0.7)] ${TURN[level]}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 20 20 8l12 12" />
      <path d="M8 38l12-12 12 12" opacity="0.65" />
      <path d="M8 56l12-12 12 12" opacity="0.35" />
    </svg>
  );
}
