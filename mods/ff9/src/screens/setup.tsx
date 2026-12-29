import type { ReactNode } from "react";
import { useTopic } from "../companion.ts";
import { Backdrop, Stone } from "../parts/index.tsx";
import { change, useSettings } from "../settings.ts";

const STATE = { waiting: "Not yet", ok: "Working", off: "Off" } as const;

/** What it takes from a frame: "0.4 ms, worst 6". */
const time = (averageUs?: number, slowestMs?: number) =>
  slowestMs === undefined ? "Not yet" : averageUs === undefined ? `Up to ${slowestMs} ms` : `${(averageUs / 1000).toFixed(1)} ms, worst ${slowestMs}`;

/** Settings, and how far the game side got: the first thing to look at when something is missing. */
export function SetupScreen() {
  const settings = useSettings();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const art = useTopic("art");
  const rows: [string, string][] = [
    ["Version", hello?.mod ?? "Not yet"],
    ["Party", STATE[status?.party ?? "waiting"]],
    ["Fights", STATE[status?.battle ?? "waiting"]],
    ["Pictures", status?.art === "off" ? "Off" : art ? `${art.ready.length} of ${art.total}` : "Not yet"],
    ["Reading", time(status?.averageUs, status?.slowestMs)],
    ["Copying", time(status?.averageArtUs, status?.slowestArtMs)],
  ];
  return (
    <main className="relative isolate flex h-full flex-col gap-1.5 overflow-y-auto p-2">
      <Backdrop who={0} dim={0.5} />
      <Choice label="Hints" on={settings.hints} pick={(hints) => change({ hints })} yes="On" no="Off">
        Adds weaknesses, what to steal and tips to fights, and what to swap to Party.
      </Choice>
      {settings.hints && (
        <>
          <Choice label="Best move" on={settings.bestMove} pick={(bestMove) => change({ bestMove })} yes="Show it" no="Up to me">
            In a fight: what to do now. The button next to the enemy does the same.
          </Choice>
          <Choice label="Advice" on={settings.advice === "all"} pick={(all) => change({ advice: all ? "all" : "facts" })} yes="With tips" no="Game facts">
            Tips are marked "Guide tip". Facts are from your game.
          </Choice>
          <Choice label="Story" on={settings.story === "safe"} pick={(safe) => change({ story: safe ? "safe" : "all" })} yes="No spoilers" no="Tell me">
            "Tell me" lets a tip say how a fight ends.
          </Choice>
        </>
      )}
      <Stone className="shrink-0">
        <div className="px-5 py-2">
          <h2 className="font-display text-[23px]">Connection</h2>
          <dl className="mt-1 grid grid-cols-[auto_1fr_auto_auto] gap-x-3 gap-y-0.5 text-[18px]">
            {rows.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="font-medium text-muted">{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {status?.error && <p className="mt-2 break-words text-[17px] font-medium text-[#ffb9a4]">{status.error}</p>}
          <p className="mt-2 break-words text-[17px] font-medium text-muted">Full log in the game folder: DroidDeckCompanion/companion/companion.log</p>
        </div>
      </Stone>
    </main>
  );
}

function Choice(props: { label: string; on: boolean; pick: (yes: boolean) => void; yes: string; no: string; children: ReactNode }) {
  const button = (yes: boolean) => (
    <button type="button" aria-pressed={props.on === yes} onClick={() => props.pick(yes)} className="pick h-11 flex-1 px-2 text-[20px]">
      {yes ? props.yes : props.no}
    </button>
  );
  return (
    <Stone className="shrink-0">
      <div className="px-5 py-2">
        <div className="flex items-center gap-2">
          <h2 className="w-[126px] shrink-0 whitespace-nowrap font-display text-[21px]">{props.label}</h2>
          {button(true)}
          {button(false)}
        </div>
        <p className="mt-1 text-[17px] font-medium text-muted">{props.children}</p>
      </div>
    </Stone>
  );
}
