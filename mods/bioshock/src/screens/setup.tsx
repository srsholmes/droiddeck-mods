import type { TopicData } from "@mods/kit";
import type { LinkWords } from "@mods/ui";
import { useArtState } from "../parts/art.tsx";
import type { protocol } from "../protocol.ts";
import { change, useSettings } from "../settings.ts";

type Data<K extends "steps" | "hello"> = TopicData<typeof protocol, K> | undefined;

/** What the game side writes while it runs, from the game's folder. */
export const LOG = "Build/Final/BIOSDS/BIOSDS.log";

const STEPS = [
  ["attached", "Game found"],
  ["build", "Version known"],
  ["player", "Player found"],
  ["place", "Map and goals"],
  ["weapons", "Weapons"],
  ["genes", "Genes"],
  ["diaries", "Diaries"],
] as const;
const MARK = { waiting: ["…", "not yet", "text-muted"], ok: ["✓", "works", ""], failed: ["✕", "failed", "text-danger"] } as const;

/** How far the reading got, in the order it happens, and the one switch. */
export function SetupScreen({ steps, hello, words }: { steps: Data<"steps">; hello: Data<"hello">; words: LinkWords | undefined }) {
  const { hints } = useSettings();
  const { read, failed } = useArtState();
  const pictures = !window.droiddeck.info.gameFiles || failed !== undefined ? "failed" : read ? "ok" : "waiting";
  const gone = words && words.kind !== "quiet"; // a quiet game keeps what was found out about it
  const rows = [...STEPS.map(([key, says]) => [says, (gone ? undefined : steps?.[key]) ?? "waiting"] as const), ["The game's pictures", pictures] as const];
  return (
    <main className="scroll fade h-full px-3 pb-6 pt-1">
      <button
        type="button"
        role="switch"
        aria-checked={hints}
        onClick={() => change({ hints: !hints })}
        className={`flex min-h-[76px] w-full items-center gap-4 px-4 py-2 text-left ${hints ? "slab-lit" : "slab"}`}
      >
        <span className="min-w-0 flex-1">
          <b className="block text-[21px] font-semibold leading-[25px]">Hints</b>
          <span className="block text-[17px] leading-[21px]">The game's own hint for a goal, and how many rooms of a place you have not seen.</span>
        </span>
        <b className="shrink-0 font-display text-[30px]">{hints ? "On" : "Off"}</b>
      </button>
      <h1 className="pb-1 pt-2 font-display text-[26px] leading-[29px]">Setup</h1>
      {words && (
        <p className="pb-2 text-[18px] leading-[22px]">
          <b>{words.title}.</b> {words.kind !== "quiet" && words.text}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-x-6 portrait:grid-cols-1">
        {rows.map(([says, state]) => {
          const [mark, word, colour] = MARK[state];
          return (
            <li key={says} className={`flex items-baseline gap-2 border-t border-brass/40 py-1 text-[18px] leading-[21px] ${colour}`}>
              <b className="w-4 shrink-0 text-center">{mark}</b>
              <span className="min-w-0 flex-1">{says}</span>
              <span>{word}</span>
            </li>
          );
        })}
      </ul>
      {!gone && steps?.note !== undefined && <p className="pt-2 text-[18px] leading-[22px] text-danger">Why: {steps.note}.</p>}
      {!window.droiddeck.info.gameFiles && (
        <p className="pt-2 text-[18px] leading-[22px] text-danger">Pictures: DroidDeck does not let this page read the game's files.</p>
      )}
      {failed !== undefined && <p className="pt-2 text-[18px] leading-[22px] text-danger">Pictures: {failed}.</p>}
      <p className="pt-2 text-[17px] leading-[21px] text-muted">
        {hello ? `Version ${hello.exporter}` : "The game side has not answered"}
        {hello && (hello.game !== undefined ? `, game: ${hello.game}` : ", game version not known yet")}
        {steps?.calls !== undefined && `. ${steps.calls} reads a second${steps.slowest === undefined ? "" : `, slowest ${steps.slowest} ms`}`}. The game is only
        read, never changed.
      </p>
      <p className="break-words text-[17px] leading-[21px] text-muted">Log: {LOG}</p>
    </main>
  );
}
