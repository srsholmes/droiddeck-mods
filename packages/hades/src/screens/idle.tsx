import type { LinkState } from "@mods/kit";
import { UNSUPPORTED, useLinkWords, type LinkWords } from "@mods/ui";
import { useEffect, useState } from "react";
import { HintsSwitch } from "../parts/hints-switch.tsx";
import { Backdrop } from "../parts/pictures.tsx";
import { useArt } from "../art/react.ts";
import type { Game } from "../game.ts";
import type { Context, Hello, Rules, Run } from "../protocol.ts";

export interface Known {
  link: LinkState;
  hello?: Hello;
  rules?: Rules;
  context?: Context;
  run?: Run;
  /** The last message the page could not read. */
  problem?: string;
}

interface Check {
  done: boolean;
  text: string;
}

const WHERE = { menu: "title screen", house: "between runs", run: "in a run" };

/** How far the chain from the game to this page has come, so that one look tells which link is missing. */
export function checks({ link, hello, rules, context, run, problem }: Known, art: string): Check[] {
  const connected = link === "connected" || link === "stale";
  const boons = Object.keys(rules?.traits ?? {}).length;
  const build =
    hello?.build &&
    (!hello.tested || hello.build === hello.tested ? `, game build ${hello.build}` : `, game build ${hello.build} (tested with ${hello.tested})`);
  return [
    { done: connected, text: connected ? "Game connected" : "Waiting for the game to connect" },
    { done: hello !== undefined, text: hello ? `Mod ${hello.exporter}${build ?? ""}` : "The mod in the game has not answered" },
    { done: boons > 0, text: boons ? `${boons} boons read from the game` : "No boon list yet" },
    { done: run !== undefined, text: context ? `Live data, ${WHERE[context.where]}` : "No live data yet" },
    { done: art === "Game art ready", text: art },
    ...(problem ? [{ done: false, text: `Not understood: ${problem}` }] : []),
  ];
}

/** Between runs with nothing wrong and nothing awaited, the list has done its work. On an untested build of the game it stays, to say so. */
export function nothingToSay({ link, hello, context }: Known, list: Check[]): boolean {
  const otherBuild = hello?.build !== undefined && hello.tested !== undefined && hello.build !== hello.tested;
  return context?.where === "house" && hello?.state === "ok" && !otherBuild && link === "connected" && list.every((c) => c.done);
}

export function useArtLine(): string {
  const { status } = useArt();
  if (status.state === "ready") return "Game art ready";
  if (status.state === "failed") return `No game art: ${status.reason}`;
  if (status.state === "loading") return status.want ? `Reading game art, ${status.have} of ${status.want}` : "Reading game art";
  return "No game art: drawn by hand";
}

/** Waiting, between runs, stopped: one sentence, and the state of the chain. */
export function IdleScreen({ game, known }: { game: Game; known: Known }) {
  const art = useArtLine();
  const { line: log, absent } = useModLog(game, known.hello === undefined);
  const words = useLinkWords(known.link, game.name, {
    start: "Start the game and load your save. The first start takes a few minutes.",
    log: absent ? undefined : game.log, // without one there is nothing to look into, and the next line says so
  });
  const { title, text } = headline(game, known, words);
  const list = checks(known, art);
  const fine = nothingToSay(known, list);
  return (
    <>
      <Backdrop view="idle" />
      <main className="scrolls absolute inset-0 flex flex-col px-6 py-5">
        <h1 className="!text-[36px] !leading-[44px]">{title}</h1>
        <p className="pb-4 text-[22px] font-bold leading-7">{text}</p>
        {absent && <p className="text-[19px] font-bold leading-6">The mod has left no log, so it has not started. {game.noLog}</p>}
        <div className="mt-auto space-y-3">
          {!fine && <CheckList list={list} />}
          {known.hello && <HintsSwitch />}
        </div>
        {log && <p className="break-words pt-2 text-base font-medium leading-5 text-muted">Last line of the mod's log: {log}</p>}
      </main>
    </>
  );
}

export const CheckList = ({ list }: { list: Check[] }) => (
  <ul className="space-y-1">
    {list.map((c) => (
      <li key={c.text} className={`flex gap-2 break-words text-lg font-bold leading-6 ${c.done ? "text-ink" : "text-muted"}`}>
        <span className={`w-5 shrink-0 text-center ${c.done ? "text-good" : ""}`}>{c.done ? "✓" : "…"}</span>
        <span className="min-w-0">{c.text}</span>
      </li>
    ))}
  </ul>
);

export function headline(game: Pick<Game, "name" | "home">, { link, hello, context }: Known, words?: LinkWords): { title: string; text: string } {
  if (words && words.kind !== "quiet") return words;
  if (hello?.state === "stopped") return { title: "Live data stopped", text: "Restart the game to try again. The game itself is fine" };
  if (hello?.state === "unsupported") return UNSUPPORTED;
  if (!hello)
    return { title: "The mod does not answer", text: "After a game update: turn the companion off, verify the game's files in Steam, turn it on again" };
  if (context?.where === "house") return { title: `Back at ${game.home}`, text: "Your next run will show up here" };
  return { title: game.name, text: "Load your save and start a run" };
}

const LOG_EVERY_MS = 20_000;
/** Looks without a log file before the page says so: about two minutes, longer than the game takes to start the mod. */
const LOOKS = 6;

/** What the mod last wrote in the game's folder, for when it never connects, or that it wrote nothing at all. */
function useModLog(game: Game, wanted: boolean): { line?: string; absent: boolean } {
  const [line, setLine] = useState<string>();
  const [misses, setMisses] = useState(0);
  useEffect(() => {
    if (!wanted || !game.log || !window.droiddeck.info.gameFiles) return;
    const read = () =>
      window.droiddeck
        .readGameFile(game.log!)
        .then((b) => (setLine(new TextDecoder().decode(b).trim().split("\n").at(-1)), setMisses(0)))
        .catch(() => setMisses((n) => n + 1));
    const timer = setInterval(read, LOG_EVERY_MS);
    return () => clearInterval(timer);
  }, [game, wanted]);
  return wanted ? { line, absent: misses >= LOOKS } : { absent: false };
}
