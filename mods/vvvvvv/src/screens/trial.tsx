import type { TopicData } from "@mods/kit";
import type { ReactNode } from "react";
import type { SpriteName } from "../data/shapes.ts";
import type { Colour } from "../logic/colours.ts";
import { GOLD, REAL, RED } from "../parts/figures.tsx";
import { Sprite } from "../parts/sprite.tsx";
import { Time } from "../parts/time.tsx";
import { Window } from "../parts/window.tsx";
import type { protocol } from "../protocol.ts";

interface Props {
  trial: Extract<TopicData<typeof protocol, "trial">, { active: true }>;
  run: TopicData<typeof protocol, "run"> | undefined;
  seconds: number | undefined;
}

/** A time trial: the time against the one to beat, large, then trinkets and deaths. */
export function TrialScreen({ trial, run, seconds = 0 }: Props) {
  const found = run?.trinkets.length ?? 0;
  const left = Math.max(0, trial.par - seconds);
  return (
    <main className="grid min-h-0 flex-1 grid-cols-2 grid-rows-[3fr_2fr] gap-[9px] p-[7px]">
      <Window className="col-span-2" stars>
        <div className="flex h-full flex-col items-center justify-center gap-3">
          <p className={`number text-[length:calc(2*var(--t8))] leading-none ${trial.late ? "!text-danger" : ""}`}>
            {trial.ready ? "Ready?" : <Time seconds={seconds} />}
          </p>
          <p className="t5 text-muted">
            to beat{" "}
            <span className="text-ink">
              <Time seconds={trial.par} />
            </span>
          </p>
          <div className="h-[14px] w-3/4 border-[length:calc(2*var(--p))] border-[color:var(--edge)] bg-black/60 p-[2px]">
            <div
              className="h-full"
              style={{
                width: `${trial.par ? (100 * left) / trial.par : 0}%`,
                background: "linear-gradient(rgb(255 255 255 / 0.55), transparent 45%), rgb(var(--accent))",
                boxShadow: "0 0 12px rgb(var(--accent) / 0.8)",
              }}
            />
          </div>
        </div>
      </Window>
      <Big sign="trinket" colour={GOLD} name="Trinkets">
        {found}/{trial.trinkets}
      </Big>
      <Big sign="sadHead" colour={RED} name="Deaths">
        {run?.deaths ?? 0}
      </Big>
    </main>
  );
}
const Big = ({ sign, colour, name, children }: { sign: SpriteName; colour: Colour; name: string; children: ReactNode }) => (
  <Window>
    <div className="flex h-full items-center justify-center gap-4" aria-label={name}>
      <span data-icon>
        <Sprite name={sign} colour={colour} size={5 * REAL} lit />
      </span>
      <span className="number t8">{children}</span>
    </div>
  </Window>
);
