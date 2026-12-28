import type { TopicData } from "@mods/kit";
import { Meter } from "@mods/ui";
import { lifeAdvice } from "../logic/life-advice.ts";
import type { protocol } from "../protocol.ts";

type Run = Extract<TopicData<typeof protocol, "run">, { active: true }>;

export function RunScreen({ run }: { run: Run }) {
  const advice = lifeAdvice(run.life, run.maxLife);
  return (
    <main className="flex h-full flex-col gap-4 p-4">
      {run.area && <h1 className="font-display text-2xl">{run.area}</h1>}
      <Meter label="Life" value={run.life} max={run.maxLife} className="bg-danger" />
      <p className="text-xl">{run.gold} gold</p>
      {advice && <p className="text-xl text-accent">{advice}</p>}
    </main>
  );
}
