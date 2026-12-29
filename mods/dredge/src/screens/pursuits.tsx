import { useState } from "react";
import { Picture, usePicture } from "../art/pictures.tsx";
import type { Quests } from "../protocol.ts";

/** The pursuits of the journal: pick one on the list, read it on the sheet beside it. All words are the game's. */
export function PursuitsScreen({ quests }: { quests: Quests }) {
  const [picked, setPicked] = useState<string>();
  const list = [...quests.list].sort((a, b) => Number(a.done) - Number(b.done));
  const quest = list.find((q) => q.name === picked) ?? list[0];
  return (
    <section className="flex h-full flex-col gap-1.5">
      <div className="flex min-h-0 flex-1 gap-1.5 portrait:flex-col">
        <div className="lies relative w-[178px] shrink-0 portrait:h-[150px] portrait:w-full">
          <div className="paper torn h-full pb-2 pt-7">
            <ul className="fade-list h-full pb-3">
              {list.map((q) => (
                <li key={q.name} className="px-1">
                  <button
                    type="button"
                    aria-pressed={q === quest}
                    onClick={() => setPicked(q.name)}
                    className={`flex min-h-[50px] w-full items-center px-2.5 py-1.5 text-left font-display text-[19px] leading-[1.02] ${q === quest ? "slip" : ""}`}
                  >
                    <span className={`flex-1 ${q.done ? "text-[rgb(var(--faded))]" : ""}`}>{q.name}</span>
                    {q.done && (
                      <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="#3f6a52" strokeWidth="3" aria-label="Completed">
                        <path d="M3 10l5 6L18 3" />
                      </svg>
                    )}
                  </button>
                  <i className="mx-2.5 block h-px rotate-[-.4deg] bg-[#6b4a2a]/70" />
                </li>
              ))}
            </ul>
          </div>
          <i className="pin absolute left-1/2 top-2 h-[18px] w-[18px] -translate-x-1/2 rounded-full" />
        </div>
        {quest && (
          <div className="lies min-h-0 min-w-0 flex-1">
            <article className="paper torn h-full px-5 pb-3 pt-3.5">
              <div className="fade-list -mt-1 h-full pb-4 pt-1">
                <h2 className="font-display text-[27px] leading-[1.02]">{quest.name}</h2>
                <Underline />
                {quest.done && <p className="mt-1 text-[16px] font-semibold text-[#3f6a52]">Completed</p>}
                {quest.summary && <p className="mt-1.5 text-[17px] leading-[1.24]">{quest.summary}</p>}
                <ul className="mt-2.5 space-y-2">
                  {(quest.lines.length || !quest.now ? quest.lines : [{ text: quest.now, done: false }]).map((line, i) => (
                    <li key={i} className={`flex gap-2.5 text-[17px] leading-[1.2] ${line.done ? "text-[rgb(var(--faded))]" : "font-semibold"}`}>
                      <svg viewBox="0 0 20 20" className="mt-px h-[19px] w-[19px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 3h14v14H3z" />
                        {line.done && <path d="M5 10l4 5L18 1" strokeWidth="3" stroke="#3f6a52" />}
                      </svg>
                      {line.text}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </div>
        )}
      </div>
      <Study quests={quests} />
    </section>
  );
}

/** The game's own stroke under a title. */
export function Underline() {
  const line = usePicture("ui:line");
  return line ? (
    <img src={line} alt="" draggable={false} className="mt-0.5 h-3 w-[78%] object-fill opacity-70" />
  ) : (
    <i className="mb-1 mt-1.5 block h-0.5 w-[78%] bg-current opacity-50" />
  );
}

/** The book on the desk and the research parts, when there are any. */
export function Study({ quests }: { quests: Pick<Quests, "book" | "parts"> }) {
  const { book, parts } = quests;
  if (!book && !parts) return null;
  return (
    <footer className="flex h-[46px] shrink-0 items-stretch gap-1.5 leading-none">
      {book && (
        <div className="lies min-w-0 flex-1">
          <p className="paper torn flex h-full items-center gap-2 px-2.5">
            <Tome progress={book.progress} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] leading-[17px]">{book.name}</span>
              <b className="block text-[17px] leading-[17px] tabular-nums">Read: {Math.round(book.progress * 100)}%</b>
            </span>
          </p>
        </div>
      )}
      {!!parts && (
        <div className="lies ml-auto shrink-0">
          <p className="paper torn flex h-full items-center gap-2 px-2.5">
            <Picture name="ui:cog" className="h-7 w-7 brightness-[.35] sepia-[.4]" />
            <span>
              <span className="block text-[14px] leading-[17px]">Research parts</span>
              <b className="block text-[17px] leading-[17px]">{parts}</b>
            </span>
          </p>
        </div>
      )}
    </footer>
  );
}

/** A closed book; its ribbon lies as far in as the captain has read. */
const Tome = ({ progress }: { progress: number }) => (
  <svg viewBox="0 0 48 32" className="h-[32px] w-[48px] shrink-0 drop-shadow-[0_2px_1px_rgb(50_24_8/.6)]" aria-hidden>
    <path d="M2 3h44v21H2z" fill="#8c3226" />
    <path d="M2 3h6v21H2z" fill="#6b2219" />
    <path d="M2 24h44v5H2z" fill="#efe2c2" />
    <path d="M2 26.500h44" stroke="#a8906a" strokeWidth=".8" />
    <path d="M2 29h44" stroke="#5a1c14" strokeWidth="2" />
    <path d={`M${9 + 30 * progress} 3h5v27l-2.500-3-2.500 3z`} fill="#dba23d" />
  </svg>
);
