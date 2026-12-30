import type { ReactNode } from "react";
import { useCommand } from "../companion.ts";
import { Painting } from "../parts/art.tsx";
import { Panel } from "../parts/bar.tsx";
import { SPEEDS, type Boosters, type SWITCHES } from "../protocol.ts";
import { Option } from "./settings.tsx";

type Switch = (typeof SWITCHES)[number];

export const isBoosted = (b: Boosters | undefined) =>
  b !== undefined && (b.on.length > 0 || b.deal !== "usual" || (b.speed ?? 1) !== 1 || (b.fights ?? "normal") !== "normal");

const GROUPS: { title: string; list: { name: Switch; title: string; text: string }[] }[] = [
  {
    title: "The game's own",
    list: [
      { name: "auto", title: "Auto-battle", text: "They fight alone" },
      { name: "charge", title: "Supercharge", text: "All full at each turn" },
      { name: "albhed", title: "Read Al Bhed", text: "Without the Primers" },
      { name: "stop", title: "Stop time", text: "Tap again to go on" },
    ],
  },
  {
    title: "Your party",
    list: [
      { name: "safe", title: "Can't be hurt", text: "Hits take no HP" },
      { name: "overdrive", title: "Overdrive", text: "Always ready" },
      { name: "critical", title: "Critical", text: "Every hit" },
      { name: "sensor", title: "Sensor", text: "On every weapon" },
    ],
  },
  {
    title: "After a fight",
    list: [
      { name: "everyone", title: "AP for all", text: "Also who sat out" },
      { name: "ap", title: "AP x100", text: "Kept when you save" },
      { name: "gil", title: "Gil x100", text: "Kept when you save" },
      { name: "rare", title: "Rare drops", text: "Every time" },
    ],
  },
  {
    title: "For trying things out",
    list: [
      { name: "foes", title: "Play the enemies", text: "You choose for them" },
      { name: "foesSafe", title: "Tough enemies", text: "They can't be hurt" },
      { name: "camera", title: "Free camera", text: "Right stick turns it" },
    ],
  },
];

/** The game's own boosters and the switches its makers left in, as buttons. The game side does the switching and says what is on. */
export function BoostScreen({ boosters }: { boosters: Boosters | undefined }) {
  const tell = useCommand();
  const fights = (mode: NonNullable<Boosters["fights"]>, label: string) => (
    <Option className="min-h-touch" on={boosters?.fights === mode} onClick={() => tell("fights", { mode })}>
      {label}
    </Option>
  );
  const deal = (damage: Boosters["deal"], label: string) => (
    <Option className="min-h-touch" on={boosters?.deal === damage} onClick={() => tell("deal", { damage })}>
      {label}
    </Option>
  );
  return (
    <main className="scroll absolute inset-0">
      <div className="relative flex min-h-full flex-col gap-2 p-2">
        <Painting place="bevelle" shade="linear-gradient(90deg,#070d24d0,#070d2488)" />
        {boosters ? (
          <>
            <Row title="Speed" text="Films stay as they are.">
              {SPEEDS.map((times) => (
                <Option key={times} className="min-h-touch" on={boosters.speed === times} onClick={() => tell("speed", { times })}>
                  {times === 1 ? "Normal" : `x${times}`}
                </Option>
              ))}
            </Row>
            <Row title="Random fights" text="Fights of the story come as always.">
              {fights("none", "None")}
              {fights("normal", "Normal")}
              {fights("often", "x10")}
            </Row>
            <Row title="Damage of a hit" text="Whatever the weapon.">
              {deal("usual", "Normal")}
              {deal("1", "1")}
              {deal("10000", "10,000")}
              {deal("99999", "99,999")}
            </Row>
            {GROUPS.map(({ title, list }) => (
              <section key={title} className="relative shrink-0">
                <h2 className="say px-1 pb-1 text-[20px] text-muted">{title}</h2>
                <div className="grid grid-cols-2 gap-2">
                  {list.map(({ name, title, text }) => {
                    const on = boosters.on.includes(name);
                    return (
                      <Option key={name} className="min-h-touch" on={on} onClick={() => tell("boost", { name, on: !on })}>
                        <span className="flex items-baseline justify-between px-3 pt-1 text-left">
                          {title}
                          {on && <b>On</b>}
                        </span>
                        <span className={`block px-3 pb-1 text-left text-[16px] leading-[19px] ${on ? "" : "opacity-80"}`}>{text}</span>
                      </Option>
                    );
                  })}
                </div>
              </section>
            ))}
            <p className="say relative px-1 text-[17px] leading-[21px] text-muted">
              All of it is off again after the next start of the game. What happens with it on still counts for Steam achievements.
            </p>
          </>
        ) : (
          <p className="say relative px-3 text-[20px]">The game has not said yet what is on.</p>
        )}
      </div>
    </main>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Panel n={5} className="say relative shrink-0 px-3 pb-2.5 pt-1.5">
      <h2 className="mb-1.5 flex items-baseline justify-between text-[22px]">
        {title}
        <span className="text-[16px] text-muted">{text}</span>
      </h2>
      <div className="flex gap-2">{children}</div>
    </Panel>
  );
}
