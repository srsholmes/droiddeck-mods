import type { ReactNode } from "react";
import { useCommand, useTopic } from "../companion.ts";
import { Painting } from "../parts/art.tsx";
import { Bar, Panel } from "../parts/bar.tsx";
import { change, useSettings } from "../parts/settings.ts";

export function SettingsScreen({ connected }: { connected: boolean }) {
  const { hints, weakness, ahead } = useSettings();
  const start = useTopic("start");
  const smooth = useTopic("smooth");
  const send = useCommand();
  return (
    <main className="scroll absolute inset-0">
      <div className="relative flex min-h-full flex-col gap-2 p-2">
        <Painting place="bevelle" shade="linear-gradient(90deg,#070d24d0,#070d2488)" />
        <Bar look="dark" dark={300} className="h-[46px] shrink-0">
          <h1 className="say px-3 text-[26px]">Settings</h1>
        </Bar>
        <Choice
          title="Hints"
          text="Adds treasures, Primers and the way to the goal on the map, and enemies' weaknesses before Scan and who can hit them in battle."
        >
          <Option on={!hints} onClick={() => change({ hints: false })}>
            Off
          </Option>
          <Option on={hints} onClick={() => change({ hints: true })}>
            On
          </Option>
        </Choice>
        {hints && (
          <>
            <Choice
              title="Weaknesses in battle"
              text={weakness === "always" ? "Health and weakness are shown straight away." : "Shown once you cast Scan or have Sensor, if it works on it."}
            >
              <Option on={weakness === "always"} onClick={() => change({ weakness: "always" })}>
                Straight away
              </Option>
              <Option on={weakness === "scan"} onClick={() => change({ weakness: "scan" })}>
                After Scan
              </Option>
            </Choice>
            <Choice
              title="Later in the story"
              text={ahead ? "The map also names the next Primer you miss, wherever it is." : "Only the area you are in is talked about."}
            >
              <Option on={!ahead} onClick={() => change({ ahead: false })}>
                Hidden
              </Option>
              <Option on={ahead} onClick={() => change({ ahead: true })}>
                Shown
              </Option>
            </Choice>
          </>
        )}
        {connected && smooth && (
          <Choice title="60 frames a second" text={SMOOTH[smooth.is]}>
            <Option on={!isOn(smooth.is)} onClick={() => send("smooth", { on: false })}>
              Off
            </Option>
            <Option on={isOn(smooth.is)} onClick={() => send("smooth", { on: true })}>
              On
            </Option>
          </Choice>
        )}
        {connected && start && (
          <Choice
            title="Launcher"
            text={
              start.launcher
                ? "The game starts with the menu for X, X-2 and the rest."
                : "From the next start, Final Fantasy X opens by itself. For X-2, or the launcher’s settings, set this to Shown first."
            }
          >
            <Option on={start.launcher} onClick={() => send("start", { launcher: true })}>
              Shown
            </Option>
            <Option on={!start.launcher} onClick={() => send("start", { launcher: false })}>
              Skipped
            </Option>
          </Choice>
        )}
      </div>
    </main>
  );
}

/** What the switch does counts from the next start of the game, so that is what the words are about. */
const SMOOTH = {
  off: "The game draws 30, as it was made. A change counts from the next start.",
  on: "The game starts with a mod that draws 60; its speed stays the same. A change counts from the next start.",
  starting: "The game is starting with it. If it doesn’t get going, the next start is without.",
  "gave-up": "The last start with it didn’t get going, so it was turned off. You can try it again.",
} as const;
const isOn = (is: keyof typeof SMOOTH) => is === "on" || is === "starting";

function Choice({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Panel n={5} className="say relative shrink-0 px-3 py-2.5">
      <h2 className="text-[22px]">{title}</h2>
      <p className="mb-2 text-[17px] leading-[21px] text-muted">{text}</p>
      <div className="flex gap-2">{children}</div>
    </Panel>
  );
}

export function Option({ on, onClick, className = "min-h-[56px]", children }: { on: boolean; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`${className} flex-1 border text-[20px] ${on ? "border-accent bg-[linear-gradient(120deg,#fff_10%,#d3daf4_55%,#a9b5e2)] text-[#141c44] [text-shadow:none] shadow-[inset_0_3px_0_#ffcf5a]" : "border-[#6678c4] bg-[#0a1230b8] text-muted"}`}
    >
      {children}
    </button>
  );
}
