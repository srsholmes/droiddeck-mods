import type { TopicData } from "@mods/kit";
import type { LinkWords } from "@mods/ui";
import { useArtFailures, useWords, whyArt } from "../parts/art.tsx";
import type { protocol } from "../protocol.ts";
import { change, useSettings } from "../settings.ts";

type Data<K extends "steps" | "hello"> = TopicData<typeof protocol, K> | undefined;

/** What the game side writes while it runs, from the game's folder. */
export const LOG = "Binaries/Win32/DISHDS/DISHDS.log";

const STEPS = [
  ["attached", "Game found"],
  ["build", "Version known"],
  ["layout", "Values where expected"],
  ["player", "Corvo found"],
  ["mission", "Mission"],
  ["powers", "Powers"],
  ["gear", "Gear"],
  ["charms", "Bone charms"],
] as const;
const MARK = { waiting: ["…", "not yet", "text-muted"], ok: ["✓", "works", ""], failed: ["✕", "failed", "text-danger"] } as const;

/** How far the reading got, in the order it happens, and the one switch. */
export function SetupScreen({ steps, hello, words: link }: { steps: Data<"steps">; hello: Data<"hello">; words: LinkWords | undefined }) {
  const { hints } = useSettings();
  const [failures, words] = [useArtFailures(), useWords()];
  const files = !window.droiddeck.info.gameFiles || failures.length ? "failed" : words ? "ok" : "waiting";
  const rows = [...STEPS.map(([key, says]) => [says, (link ? undefined : steps?.[key]) ?? "waiting"] as const), ["Pictures and texts", files] as const];
  return (
    <main className="scroll fade h-full px-4 pb-6 pt-2">
      <button
        type="button"
        role="switch"
        aria-checked={hints}
        onClick={() => change({ hints: !hints })}
        className={`flex w-full items-center gap-4 py-2 pl-4 pr-5 text-left ${hints ? "paper" : "ink-strip"}`}
      >
        <span className="min-w-0 flex-1">
          <b className="block font-display text-[25px] uppercase leading-[27px]">Hints</b>
          <span className="block text-[17px] leading-[20px]">
            Kills, alarms and bodies found so far, and how many runes, bone charms, coins, shrines and paintings the mission holds.
          </span>
        </span>
        <b className="shrink-0 font-display text-[28px] uppercase">{hints ? "On" : "Off"}</b>
      </button>
      <h1 className="pb-0.5 pt-2 font-display text-[25px] uppercase leading-[27px]">Setup</h1>
      {link && (
        <p className="pb-2 text-[18px] leading-[22px]">
          <b>{link.title}.</b> {link.kind !== "quiet" && link.text}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-x-6 portrait:grid-cols-1">
        {rows.map(([says, state]) => {
          const [mark, word, colour] = MARK[state];
          return (
            <li key={says} className={`flex items-baseline gap-2 border-t border-ink/15 py-0.5 text-[18px] leading-[21px] ${colour}`}>
              <b className="w-4 shrink-0 text-center">{mark}</b>
              <span className="min-w-0 flex-1">{says}</span>
              <span>{word}</span>
            </li>
          );
        })}
      </ul>
      {steps?.note && <p className="pt-2 text-[18px] leading-[22px] text-danger">Why: {steps.note}.</p>}
      {failures[0] !== undefined && <p className="pt-2 text-[18px] leading-[22px] text-danger">Pictures and texts: {whyArt(failures[0])}.</p>}
      <p className="pt-1 text-[17px] leading-[21px] text-muted">
        {hello ? `Version ${hello.exporter}` : "The game side has not answered"}
        {hello && (hello.game ? `, game: ${hello.game}` : ", game version not known yet")}
        {steps?.calls !== undefined && `. ${steps.calls} reads a second${steps.slowest === undefined ? "" : `, slowest ${steps.slowest} ms`}`}. The game is only
        read, never changed.
      </p>
      <p className="break-words text-[17px] leading-[21px] text-muted">Log: {LOG}</p>
    </main>
  );
}
