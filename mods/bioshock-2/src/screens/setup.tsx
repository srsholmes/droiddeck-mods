import type { TopicData } from "@mods/kit";
import type { LinkWords } from "@mods/ui";
import { useArtFailures, useLetters, whyArt } from "../parts/art.tsx";
import { Frame } from "../parts/frame.tsx";
import type { protocol } from "../protocol.ts";
import { change, useSettings } from "../settings.ts";

type Data<K extends "steps" | "hello"> = TopicData<typeof protocol, K> | undefined;

/** What the game side writes while it runs, from the game's folder. */
export const LOG = "Build/Final/BIO2DS/BIO2DS.log";

const STEPS = [
  ["attached", "Game found"],
  ["build", "Version known"],
  ["layout", "Values where expected"],
  ["player", "Player found"],
  ["goals", "Goals"],
  ["place", "Map"],
  ["weapons", "Weapons"],
  ["genes", "Plasmids, tonics"],
] as const;
const MARK = { waiting: ["…", "not yet", "text-muted"], ok: ["✓", "works", ""], failed: ["✕", "failed", "text-danger"] } as const;

/** How far the reading got, in the order it happens, and the one switch. */
export function SetupScreen({ steps, hello, words }: { steps: Data<"steps">; hello: Data<"hello">; words: LinkWords | undefined }) {
  const { hints } = useSettings();
  const [failures, letters] = [useArtFailures(), useLetters()];
  const files = !window.droiddeck.info.gameFiles || failures.length ? "failed" : letters ? "ok" : "waiting";
  const gone = words && words.kind !== "quiet"; // a quiet game keeps what was found out about it
  const rows = [...STEPS.map(([key, says]) => [says, (gone ? undefined : steps?.[key]) ?? "waiting"] as const), ["Pictures", files] as const];
  return (
    <main className="h-full p-1.5 pt-1">
      <Frame className="h-full">
        <div className="scroll fade h-full px-5 pb-6 pt-[18px]">
          <button
            type="button"
            role="switch"
            aria-checked={hints}
            onClick={() => change({ hints: !hints })}
            className="flex w-full items-center gap-4 pb-2 text-left"
          >
            <span className="min-w-0 flex-1">
              <b className="title block text-[21px] leading-[25px]">Hints</b>
              <span className="block text-[16px] leading-[20px]">
                The game’s own hint for each goal, and how many places and kinds of ammunition you have not found yet.
              </span>
            </span>
            <b className={`switch flex h-[44px] w-[76px] shrink-0 items-center justify-center rounded-full text-[18px] ${hints ? "switch-on" : ""}`}>
              {hints ? "On" : "Off"}
            </b>
          </button>
          {words && (
            <p className="pb-2 text-[17px] leading-[21px]">
              <b>{words.title}.</b> {words.kind !== "quiet" && words.text}
            </p>
          )}
          <ul className="grid grid-cols-2 gap-x-6 portrait:grid-cols-1">
            {rows.map(([says, state]) => {
              const [mark, word, colour] = MARK[state];
              return (
                <li key={says} className={`flex items-baseline gap-2 border-t border-accent/25 py-1 text-[16px] leading-[20px] ${colour}`}>
                  <b className="w-4 shrink-0 text-center">{mark}</b>
                  <span className="min-w-0 flex-1">{says}</span>
                  <span>{word}</span>
                </li>
              );
            })}
          </ul>
          {!gone && steps?.note && <p className="pt-2 text-[16px] leading-[20px] text-danger">Why: {steps.note}.</p>}
          {!window.droiddeck.info.gameFiles && (
            <p className="pt-2 text-[16px] leading-[20px] text-danger">Pictures: DroidDeck does not let this page read the game's files.</p>
          )}
          {failures[0] !== undefined && <p className="pt-2 text-[16px] leading-[20px] text-danger">Pictures: {whyArt(failures[0])}.</p>}
          <p className="pt-2 text-[16px] leading-[20px] text-muted">
            {hello ? `Version ${hello.exporter}` : "The game side has not answered"}
            {hello && (hello.game ? `, game: ${hello.game}` : ", game version not known yet")}
            {steps?.calls !== undefined && `. ${steps.calls} reads a second${steps.slowest === undefined ? "" : `, slowest ${steps.slowest} ms`}`}. The game is
            only read, never changed.
          </p>
          <p className="break-words text-[16px] leading-[20px] text-muted">Log: {LOG}</p>
        </div>
      </Frame>
    </main>
  );
}
