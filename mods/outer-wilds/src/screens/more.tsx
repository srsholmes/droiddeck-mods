import type { ReactNode } from "react";
import { useLink, useTopic } from "../companion.ts";
import { useSettings } from "../settings.tsx";

const PARTS: Record<string, string> = { log: "Ship log", suit: "Suit", ship: "Ship", sky: "Planets", clock: "Clock", pictures: "Pictures" };
const STATE = { ok: "working", waiting: "waiting", off: "off" } as const;

/** One switch, and how far the connection got: one look tells what broke. */
export function MoreScreen() {
  const [settings, change] = useSettings();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const link = useLink();
  return (
    <div className="fade-list shade-text h-full px-5 pb-6 pt-4">
      <button
        type="button"
        role="switch"
        aria-checked={settings.clock}
        onClick={() => change({ clock: !settings.clock })}
        className="flex min-h-touch w-full items-center gap-4 text-left"
      >
        <span className="flex-1">
          <span className="block font-display text-[21px]">Time since you woke up</span>
          <span className="block text-muted">Shown on the Ship page. It only counts up.</span>
        </span>
        <span
          className={`flex h-8 w-[60px] shrink-0 items-center rounded-full border-2 border-accent/70 px-1 ${settings.clock ? "justify-end bg-accent/40" : ""}`}
        >
          <i className={`h-5 w-5 rounded-full ${settings.clock ? "bg-ink shadow-[0_0_12px_rgb(255_180_100)]" : "bg-muted"}`} />
        </span>
      </button>
      <h2 className="mt-4 font-display text-[21px] text-accent">Connection</h2>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-5 gap-y-0.5">
        <Fact name="Game">{hello?.game ? `${hello.game}, ${link === "stale" ? "gone quiet" : "talking"}` : "nothing heard yet"}</Fact>
        <Fact name="Mod">{hello?.mod ?? "unknown"}</Fact>
        {Object.entries(PARTS).map(([key, name]) => {
          const state = status?.parts[key];
          const slowest = status?.slowest[key];
          return (
            <Fact key={key} name={name} bad={state === "off"}>
              {state ? STATE[state] : "unknown"}
              {slowest !== undefined && <span className="text-muted">, slowest read {slowest} ms</span>}
            </Fact>
          );
        })}
        {status?.error && (
          <Fact name="Last problem" bad>
            {status.error}
          </Fact>
        )}
      </dl>
      <p className="mt-3 text-muted [overflow-wrap:anywhere]">Log file: BepInEx/plugins/DroidDeckOuterWilds/companion.log</p>
    </div>
  );
}

const Fact = ({ name, bad = false, children }: { name: string; bad?: boolean; children: ReactNode }) => (
  <>
    <dt className="text-muted">{name}</dt>
    <dd className={`[overflow-wrap:anywhere] ${bad ? "text-accent" : ""}`}>{children}</dd>
  </>
);
