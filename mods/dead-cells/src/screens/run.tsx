import type { TopicData } from "@mods/kit";
import { clock, fraction } from "@mods/ui";
import type { DoorPlan } from "../logic/doors.ts";
import { levelName } from "../logic/rooms.ts";
import { Purse, Slot, Sprite } from "../parts/pieces.tsx";
import type { protocol } from "../protocol.ts";
import { useSettings } from "../settings.ts";

export type Run = Extract<TopicData<typeof protocol, "run">, { active: true }>;
type Item = TopicData<typeof protocol, "gear">["items"][number];

const STATS = [
  ["brutality", "Brutality", "from-[#c0392bdd]"],
  ["tactics", "Tactics", "from-[#7d3fc4dd]"],
  ["survival", "Survival", "from-[#1f9a55dd]"],
] as const;

export function RunScreen({ run, items, plan }: { run: Run; items: readonly Item[] | undefined; plan: DoorPlan | undefined }) {
  return (
    <main className="flex h-full min-w-0 flex-1 flex-col gap-2 py-2 pl-3 pr-1">
      <Health run={run} />
      <div className="flex items-stretch gap-1.5">
        {STATS.map(([key, name, colour]) => (
          <div key={key} className={`flex-1 bg-gradient-to-r ${colour} to-transparent px-2 leading-tight`}>
            <p className="outlined text-base">{name}</p>
            <p className="outlined text-2xl tabular-nums">{run.stats[key]}</p>
          </div>
        ))}
        <div className="flex-none text-right leading-tight">
          <p className="outlined copper text-base">{run.clock === false ? "Paused" : "Time"}</p>
          <p className="outlined text-2xl tabular-nums">{clock(run.time)}</p>
        </div>
      </div>
      {items ? <Gear items={items} /> : <p className="flex-1 text-lg text-muted">Reading your gear…</p>}
      <footer className="flex items-center justify-between gap-3">
        <Next run={run} plan={plan} />
        <Purse cells={run.cells} gold={run.gold} />
      </footer>
    </main>
  );
}

function Health({ run }: { run: Run }) {
  const share = fraction(run.life, run.maxLife);
  return (
    <div className="flex items-center gap-3">
      <div
        role="meter"
        aria-label="Health"
        aria-valuenow={run.life}
        aria-valuemin={0}
        aria-valuemax={run.maxLife}
        className="frame relative h-10 flex-1 !bg-[#150709]"
      >
        <div className="absolute inset-y-0 left-0 bg-gradient-to-b from-[#ff5b45] via-[#c0201a] to-[#6d0e10]" style={{ width: `${share * 100}%` }} />
        <p className={`outlined relative pl-2 text-2xl leading-[30px] tabular-nums ${share < 0.3 ? "text-accent" : ""}`}>
          {run.life} / {run.maxLife}
        </p>
      </div>
      {!!run.flask?.max && (
        <p className="outlined flex-none text-xl tabular-nums">
          <span className="copper text-base">Flask </span>
          {run.flask.left}/{run.flask.max}
        </p>
      )}
    </div>
  );
}

/** The one line under the gear: a curse comes first, then the door to run for, then the kill streak. */
function Next({ run, plan }: { run: Run; plan: DoorPlan | undefined }) {
  const target = plan?.target;
  const { hints } = useSettings();
  if (run.curse)
    return (
      <p className="outlined min-w-0 text-xl leading-6 text-[#ff7a6b]">
        Cursed: {run.curse} {run.curse === 1 ? "kill" : "kills"} left
      </p>
    );
  if (target?.near)
    return (
      <p className="outlined flex min-w-0 items-center gap-2 text-xl">
        <Sprite name="leaderboardTime" width={26} />
        <span className="text-accent tabular-nums">{clock(target.left)}</span>
        <span className="truncate text-lg">{target.names[0]}</span>
      </p>
    );
  return (
    <p className="outlined min-w-0 truncate text-lg text-muted">
      {run.noHitKills ? `${run.noHitKills} ${run.noHitKills === 1 ? "kill" : "kills"} without a hit` : levelName(run.biome, hints)}
    </p>
  );
}

const EXTRAS: Partial<Record<Item["slot"], string>> = { aspect: "Aspect", backpack: "Backpack", amulet: "Amulet" };

function Gear({ items }: { items: readonly Item[] }) {
  const at = (slot: Item["slot"], pos: number) => items.find((i) => i.slot === slot && i.pos === pos);
  // The game draws its second skill slot (LT) left of the first (RT).
  const main = [at("weapon", 0), at("weapon", 1), at("skill", 1), at("skill", 0)];
  const mutations = items.filter((i) => i.slot === "mutation");
  const extras = items.filter((i) => EXTRAS[i.slot]);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
        {main.map((item, i) => (
          <div key={i} className="flex min-w-0 items-center gap-2">
            <Slot icon={item?.icon} name={item?.name} size={58} />
            <div className="min-w-0 leading-tight">
              <p
                className={`outlined break-words ${(item?.name.length ?? 0) > 18 ? "text-base leading-[18px]" : "text-lg leading-[21px]"} ${item ? "" : "text-muted"}`}
              >
                {item?.name ?? (i < 2 ? "No weapon" : "No skill")}
              </p>
              {item?.ammo !== undefined && <p className="outlined text-base text-accent">{item.ammo} left</p>}
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-x-1.5 gap-y-1 portrait:grid-cols-2">
        {mutations.map((item) => (
          <Small key={item.id} item={item} />
        ))}
        {mutations.length === 0 && <p className="outlined col-span-full text-base text-muted">No mutations yet</p>}
        {extras.map((item) => (
          <Small key={item.id} item={item} label={EXTRAS[item.slot]!} />
        ))}
      </div>
    </div>
  );
}

function Small({ item, label }: { item: Item; label?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <Slot icon={item.icon} name={item.name} size={42} />
      <div className="min-w-0 leading-[17px]">
        {label && <p className="outlined copper truncate text-sm leading-[16px]">{label}</p>}
        <p className={`outlined break-words ${item.name.length > 20 ? "text-sm leading-[15px]" : "text-[15px]"}`}>{item.name}</p>
      </div>
    </div>
  );
}
