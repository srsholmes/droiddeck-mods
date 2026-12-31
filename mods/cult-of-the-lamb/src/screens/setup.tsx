import type { ReactNode } from "react";
import { useLink, useTopic } from "../companion.ts";
import { change, useSettings } from "../settings.ts";

export const LOG = "BepInEx/plugins/DroidDeckCultOfTheLamb/companion.log";
const PARTS: Record<string, string> = { cult: "Cult", flock: "Followers", stores: "Stores", crusade: "Crusade", map: "Map", pictures: "Pictures" };
const STATE = { ok: "working", waiting: "waiting", off: "off" } as const;

/** One switch, and how far the connection got: one look tells what broke. */
export function SetupScreen() {
  const { follow } = useSettings();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const link = useLink();
  const stopped = status?.stage === "stopped";
  return (
    <div className="fade-list h-full px-3 pb-5 pt-3">
      <button
        type="button"
        role="switch"
        aria-checked={follow}
        onClick={() => change({ follow: !follow })}
        className="plate flex min-h-touch w-full items-center gap-4 px-4 py-3 text-left"
      >
        <span className="flex-1">
          <span className="block font-display text-[22px] leading-tight">Turn to the crusade by itself</span>
          <span className="block text-muted">And back to the cult when you come home.</span>
        </span>
        <span
          className={`flex h-8 w-[60px] shrink-0 items-center rounded-full border-[3px] border-[#12050a] px-1 ${follow ? "justify-end bg-[#c4202a]" : "bg-[#3a1520]"}`}
        >
          <i className={`h-5 w-5 rounded-full ${follow ? "bg-ink" : "bg-muted"}`} />
        </span>
      </button>
      <section className="plate mt-2 px-4 py-3">
        <h2 className="font-display text-[22px] leading-tight text-accent">Connection</h2>
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1">
          {stopped && (
            <Fact name="Stopped" bad>
              The game goes on without the mod. Start it again to try once more.
            </Fact>
          )}
          {status?.error && (
            <Fact name="Last problem" bad>
              {status.error}
            </Fact>
          )}
          <Fact name="Game">{hello?.game ? `${hello.game}, ${link === "stale" ? "no signal" : "talking"}` : "nothing heard yet"}</Fact>
          <Fact name="Mod">{hello?.exporter ?? "unknown"}</Fact>
          {Object.entries(PARTS).map(([key, name]) => {
            const state = stopped ? "off" : status?.parts[key];
            const slowest = status?.slowest[key];
            return (
              <Fact key={key} name={name} bad={state === "off"}>
                {state ? STATE[state] : "unknown"}
                {slowest !== undefined && <span className="text-muted">, slowest read {slowest} ms</span>}
              </Fact>
            );
          })}
        </dl>
        <p className="mt-2 text-muted [overflow-wrap:anywhere]">Log file: {LOG}</p>
      </section>
    </div>
  );
}

const Fact = ({ name, bad = false, children }: { name: string; bad?: boolean; children: ReactNode }) => (
  <>
    <dt className="text-muted">{name}</dt>
    <dd className={`[overflow-wrap:anywhere] ${bad ? "text-danger" : ""}`}>{children}</dd>
  </>
);
