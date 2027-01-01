import { usePainting } from "../art/library.ts";
import type { Chapter } from "../data/chapters.ts";

/** Where you are in the story, and the chapters behind you. Nothing ahead is named or shown. */
export function PlaceScreen({ chapter, map }: { chapter?: Chapter; map?: string }) {
  if (!chapter)
    return (
      <div className="lift flex flex-1 flex-col justify-end px-5 pb-6">
        <h1 className="text-[2.4rem] leading-tight">{map === undefined ? "Place not known" : "Outside the story"}</h1>
        {map !== undefined && <p className="mt-1 break-words text-[1.15rem]">{map}</p>}
      </div>
    );
  const { number, name, part, parts } = chapter;
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 px-5 pb-3">
      <header className="lift">
        <p className="glow text-[1.4rem] text-accent">Chapter {number}</p>
        <h1 className="mt-0.5 text-[2.7rem] leading-none portrait:text-[2.3rem]">{name}</h1>
        {part !== undefined && parts > 1 && (
          <>
            <ol aria-hidden className="mt-3 flex gap-1.5">
              {Array.from({ length: parts }, (_, i) => (
                <li key={i} className={`h-[0.45rem] max-w-[2.9rem] flex-1 rounded-sm ${i < part ? "hot shadow-[0_0_8px_rgb(255_150_20/0.8)]" : "bg-ink/20"}`} />
              ))}
            </ol>
            <p className="mt-2 text-[1.1rem]">
              Part {part} of {parts}
            </p>
          </>
        )}
      </header>
      {number > 1 && (
        <ul className="flex h-[3.4rem] shrink-0 gap-2 scroll overflow-x-auto" aria-label="Chapters before this one">
          {Array.from({ length: number - 1 }, (_, i) => (
            <Behind key={i} number={number - 1 - i} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Behind({ number }: { number: number }) {
  const url = usePainting(number);
  return (
    <li className="relative h-full w-24 shrink-0 overflow-hidden rounded bg-black/50 ring-1 ring-inset ring-[#ffd282]/35">
      {url ? (
        <img src={url} alt={`Chapter ${number}`} className="h-full w-full object-cover opacity-85" />
      ) : (
        <span className="grid h-full place-items-center font-hud text-[1.5rem] text-muted">{number}</span>
      )}
    </li>
  );
}
