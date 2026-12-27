import { fraction } from "@mods/ui";
import type { DoorGroup, DoorPlan } from "../logic/doors.ts";
import { clock } from "../logic/time.ts";
import { Sprite } from "../parts/pieces.tsx";
import type { Run } from "./run.tsx";

export function DoorsScreen({ run, plan, artFailed }: { run: Run; plan: DoorPlan | undefined; artFailed: boolean }) {
  if (!plan) {
    return (
      <Empty title="Door times unknown">
        {artFailed ? "They come from the game's own files, which could not be read." : "Still reading them from the game's files."} Your time is{" "}
        {clock(run.time)}.
      </Empty>
    );
  }
  const { target, others, missed } = plan;
  if (!target) {
    return (
      <Empty title="No timed door ahead">
        {missed[0] ? `${missed[0].names.join(", ")} closed at ${clock(missed[0].at)}. ` : ""}Your time is {clock(run.time)}.
      </Empty>
    );
  }
  const rest = [...others, ...missed];
  return (
    <main className="flex h-full min-w-0 flex-1 flex-col gap-1 py-2 pl-3 pr-2">
      <p className="outlined copper line-clamp-2 text-xl leading-6">
        {target.near ? "Timed door" : "Next timed door"}: {target.names.join(", ")}
      </p>
      <p className="outlined font-display pb-2 text-[88px] leading-[88px] text-accent">{clock(target.left)}</p>
      <p className="outlined text-xl">{run.clock === false ? "left. The clock is stopped here" : "left to reach it"}</p>
      <div className="frame relative mt-1 h-8 flex-none !bg-[#150709]">
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-b from-[#ffcf62] via-[#e07a22] to-[#9a3d12]"
          style={{ width: `${fraction(run.time, target.at) * 100}%` }}
        />
      </div>
      <p className="outlined flex justify-between text-lg">
        <span>
          Your time <span className="text-2xl tabular-nums">{clock(run.time)}</span>
        </span>
        <span>
          Closes <span className="text-2xl tabular-nums">{clock(target.at)}</span>
        </span>
      </p>
      <ul className="mt-auto min-h-0 overflow-y-auto">
        {rest.map((group) => (
          <Row key={`${group.at}-${group.near}`} group={group} />
        ))}
      </ul>
    </main>
  );
}

function Row({ group }: { group: DoorGroup }) {
  const closed = group.left === 0;
  return (
    <li className={`outlined flex min-h-10 items-center gap-2.5 text-xl ${closed ? "text-muted" : ""}`}>
      <Sprite name="leaderboardTime" width={30} />
      <span className="line-clamp-2 min-w-0 flex-1 leading-6">{group.names.join(", ")}</span>
      <span className="text-2xl tabular-nums">{closed ? "Closed" : clock(group.at)}</span>
    </li>
  );
}

function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex h-full min-w-0 flex-1 flex-col justify-center gap-2 p-5">
      <h1 className="outlined font-display text-3xl">{title}</h1>
      <p className="outlined text-xl">{children}</p>
    </main>
  );
}
