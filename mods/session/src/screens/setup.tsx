import type { LinkState, TopicData } from "@mods/kit";
import { useEffect, useRef, useState } from "react";
import { foundText, type Shapes } from "../logic/level.ts";
import { LOG, STAGES } from "../logic/words.ts";
import { TellingSwitch } from "../parts/telling.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends "hello" | "steps" | "status" | "tasks" | "tricks" | "done"> = TopicData<typeof protocol, K> | undefined;
interface Props {
  link: LinkState;
  hello: Topic<"hello">;
  steps: Topic<"steps">;
  status: Topic<"status">;
  shapes: Shapes | undefined;
  tasks: Topic<"tasks">;
  tricks: Topic<"tricks">;
  done: Topic<"done">;
  /** There is something that can be cleared. */
  kept: boolean;
  onClear: () => void;
}
const LINK: Record<LinkState, string> = { waiting: "waiting", connected: "connected", stale: "silent", port_busy: "in use by another companion" };
const STEPS = [
  ["attached", "The game was found"],
  ["tables", "Its lists were found"],
  ["game", "It has started"],
  ["skater", "Your skater was found"],
  ["map", "The level was read"],
  ["tasks", "Your missions were read"],
  ["spots", "The spots and tricks were read"],
] as const;
/** How far one of the lists is. */
const count = (x: { state: string; note?: string | undefined; list: readonly unknown[] } | undefined, what: string) => {
  if (!x || x.state === "waiting") return "not read yet";
  if (x.state === "reading") return `reading now${x.note ? `. ${x.note}` : ""}`;
  return x.state === "off" ? `not read: ${x.note ?? "see the log"}` : `${x.list.length} ${what}${x.note ? `. ${x.note}` : ""}`;
};

/** How far the link got, versions, where the log is, how much the quiz tells, and clearing what is kept. On a clipboard. */
export function SetupScreen({ link, hello, steps, status, shapes, tasks, tricks, done, kept, onClear }: Props) {
  const [asked, setAsked] = useState<"sure" | "cleared">();
  const question = useRef<HTMLDivElement>(null);
  useEffect(() => question.current?.scrollIntoView({ block: "end" }), [asked]);
  const rows: [string, string | undefined][] = [
    ["Link", LINK[link]],
    ["Game", status && STAGES[status.stage]],
    ["Game version", hello?.game && (hello.known === false ? `${hello.game}, not the one this was made for` : hello.game)],
    ["Helper", hello?.exporter ?? "has not answered"],
    ["This level", foundText(shapes)],
    ["Missions", count(tasks, "in your save")],
    ["Tricks", count(tricks, "to do in all levels")],
    ["Done", count(done, "of them")],
    ["Reading", status?.waits === undefined ? undefined : `slow here just now: it pauses ${status.waits}% of the time, for the game`],
    ["Slowest reading", steps?.slowest === undefined ? undefined : `${steps.slowest} ms`],
    ["Trouble", steps?.note],
    ["Log", LOG],
  ];
  return (
    <main className="h-full px-4 pt-2">
      <div className="clipboard flex h-full flex-col pt-7">
        <h1 className="shrink-0 px-5 text-[27px] font-bold leading-8">Setup</h1>
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-3">
          <ol>
            {STEPS.map(([key, words]) => {
              const state = steps?.[key] ?? "waiting";
              return (
                <li key={key} className="flex min-h-[31px] items-center gap-3 text-[22px] font-semibold leading-7">
                  <Box state={state} />
                  {words}
                  {state === "failed" && <span className="font-marker text-[19px] text-danger">no</span>}
                </li>
              );
            })}
          </ol>
          <dl className="mt-2 border-t-2 border-[#8a7654]/60 pt-2 text-[19px] leading-6">
            {rows.map(
              ([name, value]) =>
                value !== undefined && (
                  <div key={name} className="flex justify-between gap-4 py-0.5">
                    <dt className="shrink-0 opacity-75">{name}</dt>
                    <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
                  </div>
                ),
            )}
          </dl>
          <div className="my-1 border-y-2 border-[#8a7654]/60 py-2.5">
            <h2 className="text-[23px] font-bold leading-7">Spots and tricks</h2>
            <p className="pb-2 text-[18px] leading-6">
              Hidden only counts them. Show spots tells where they are, on the map too, and marks rails and quest givers. Reveal tricks tells everything.
            </p>
            <TellingSwitch />
          </div>
          <p className="py-2 text-[18px] leading-6">
            The page keeps the map of every level, so it shows at once the next time. Each visit reads the level again: one to three minutes. It only reads the
            game and changes nothing in it.
          </p>
          {asked === "sure" ? (
            <div ref={question} className="flex flex-wrap items-center gap-2">
              <p className="w-full text-[20px] font-bold leading-6">
                Clear all kept maps, missions and tricks, and your pins, for good? What the running game tells is kept again.
              </p>
              <button type="button" onClick={() => (onClear(), setAsked("cleared"))} className="red-tape min-h-[48px] px-6 text-[22px] font-bold">
                Clear them
              </button>
              <button type="button" onClick={() => setAsked(undefined)} className="min-h-[48px] px-5 text-[22px] font-bold underline">
                Keep them
              </button>
            </div>
          ) : asked === "cleared" ? (
            <p className="text-[20px] font-bold leading-6">{link === "connected" ? "Cleared, apart from what the game tells now." : "Cleared."}</p>
          ) : (
            kept && (
              <button type="button" onClick={() => setAsked("sure")} className="red-tape min-h-[48px] px-6 text-[22px] font-bold">
                Clear maps and pins
              </button>
            )
          )}
        </div>
      </div>
    </main>
  );
}

const Box = ({ state }: { state: "waiting" | "ok" | "failed" }) => (
  <svg data-icon role="img" aria-label={state} viewBox="0 0 26 26" width={24} height={24} className="shrink-0">
    <rect x="3" y="5" width="18" height="18" fill="none" stroke="#3b3122" strokeWidth="2" />
    {state === "ok" && <path d="M6 13l5 6L23 2" fill="none" stroke="#1f3f95" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />}
    {state === "failed" && <path d="M6 8l12 12m0-12L6 20" fill="none" stroke="#b3261e" strokeWidth="3.4" strokeLinecap="round" />}
  </svg>
);
