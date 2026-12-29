import type { ReactNode } from "react";
import { change, useSettings } from "../settings.ts";

/** The hints switch, and how far the reading got. */
export function SetupScreen({ quiet, old, map }: { quiet: boolean; old: boolean; map?: string }) {
  const { hints } = useSettings();
  return (
    <section className="glass min-h-0 flex-1 overflow-y-auto px-4 py-2">
      <button
        type="button"
        role="switch"
        aria-checked={hints}
        onClick={() => change({ hints: !hints })}
        className="flex min-h-[3rem] w-full items-center justify-between text-[1.4rem]"
      >
        Hints
        <span className={`flex h-[1.9rem] w-[3.4rem] items-center rounded-full px-1 ${hints ? "justify-end bg-accent" : "bg-ink/20"}`}>
          <i className={`h-[1.4rem] w-[1.4rem] rounded-full ${hints ? "bg-ground" : "bg-ink/70"}`} />
        </span>
      </button>
      <p className="text-[1.05rem] leading-snug text-muted">
        How many lambda caches a chapter has, how far the nearest one is, and what to change to when a gun runs dry.
      </p>
      <h2 className="mt-4 text-[1.4rem] font-light text-accent">Setup</h2>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-[1.05rem]">
        <Fact name="The game's log">{quiet ? "no news" : "talking"}</Fact>
        <Fact name="Health and ammo">{old ? "late: the game runs under 60 fps" : "every four seconds"}</Fact>
        <Fact name="Map">{map ?? "not known yet"}</Fact>
        <Fact name="Log file">hl2/console.log</Fact>
      </dl>
    </section>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <>
    <dt className="text-muted">{name}</dt>
    <dd>{children}</dd>
  </>
);
