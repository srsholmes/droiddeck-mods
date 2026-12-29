import type { ReactNode } from "react";
import { useLink, useTopic } from "../companion.ts";
import { change, useSettings } from "../settings.ts";

const PARTS: Record<string, string> = {
  now: "Hour, hull, money",
  boat: "Boat",
  chart: "Chart",
  marks: "Marks",
  hold: "Hold",
  quests: "Pursuits",
  fish: "Fish",
  pictures: "Pictures",
};
const STATE = { ok: "working", waiting: "waiting", off: "off" } as const;

/** Two switches, and how far the connection got: one look tells what broke. */
export function SetupScreen() {
  const settings = useSettings();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const link = useLink();
  return (
    <section className="lies h-full">
      <div className="paper torn h-full px-5 py-3">
        <div className="fade-list h-full py-2">
          <Switch
            name="Hints"
            text="A button on Fish for your catches that live in these waters."
            on={settings.hints}
            onPress={() => change({ hints: !settings.hints })}
          />
          <Switch name="My boat on the chart" on={settings.boat} onPress={() => change({ boat: !settings.boat })} />
          <h2 className="mt-1.5 font-display text-[23px]">Connection</h2>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-5 gap-y-0.5">
            <Fact name="Game">{hello?.game ? `${hello.game}, ${link === "stale" ? "no signal" : "talking"}` : "nothing heard yet"}</Fact>
            <Fact name="Mod">{hello?.exporter ?? "unknown"}</Fact>
            {Object.entries(PARTS).map(([key, name]) => {
              const state = status?.parts[key];
              const slowest = status?.slowest[key];
              return (
                <Fact key={key} name={name} bad={state === "off"}>
                  {state ? STATE[state] : "unknown"}
                  {slowest !== undefined && <span className="text-[rgb(var(--faded))]">, slowest read {slowest} ms</span>}
                </Fact>
              );
            })}
            <Fact name="Log">DroidDeckDredge/companion.log</Fact>
            {status?.error && (
              <Fact name="Last problem" bad>
                {status.error}
              </Fact>
            )}
          </dl>
        </div>
      </div>
    </section>
  );
}

const Switch = ({ name, text, on, onPress }: { name: string; text?: string; on: boolean; onPress: () => void }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}

    onClick={onPress}
    className="flex min-h-touch w-full items-center gap-4 text-left"
  >
    <span className="flex-1">
      <span className="block font-display text-[23px] leading-tight">{name}</span>
      {text && <span className="block text-[rgb(var(--faded))]">{text}</span>}
    </span>
    <span className={`flex h-9 w-[66px] shrink-0 items-center rounded-full border-2 border-[#4a3826] px-1 ${on ? "justify-end bg-[#6d957b]" : "bg-[#a8977a]"}`}>
      <i className="brass h-6 w-6 rounded-full" />
    </span>
  </button>
);

const Fact = ({ name, bad = false, children }: { name: string; bad?: boolean; children: ReactNode }) => (
  <>
    <dt className="text-[rgb(var(--faded))]">{name}</dt>
    <dd className={`[overflow-wrap:anywhere] ${bad ? "font-semibold text-[#9b2c1d]" : ""}`}>{children}</dd>
  </>
);
