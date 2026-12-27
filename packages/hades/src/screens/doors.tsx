import { judgeDoors, type DoorVerdict } from "../logic/doors.ts";
import { tint } from "../parts/gods.ts";
import { Backdrop, Figure, Sprite, Symbol } from "../parts/pictures.tsx";
import type { Doors, Exit } from "../protocol.ts";
import { useArt } from "../art/react.ts";
import { useRunView } from "./context.ts";

/** One painted panel per open door, left to right as in the room. */
export function DoorsScreen({ doors }: { doors: Doors }) {
  const { build, goal } = useRunView();
  const verdicts = judgeDoors(build, goal, doors);
  const many = doors.exits.length > 2;
  const grid = doors.exits.length > 3; // too narrow side by side
  return (
    <>
      <Backdrop view="run" biome={build.run.biome} />
      <main className={`absolute inset-0 ${grid ? "right-16 grid grid-cols-2" : `flex portrait:flex-col ${doors.exits.length === 2 ? "slash" : ""}`}`}>
        {doors.exits.map((exit, i) => (
          <Panel key={exit.id} exit={exit} verdict={verdicts[i]!} first={i === 0} last={i === doors.exits.length - 1} small={many} grid={grid} />
        ))}
      </main>
    </>
  );
}

function Panel({
  exit,
  verdict,
  first,
  last,
  small,
  grid,
}: {
  exit: Exit;
  verdict: DoorVerdict;
  first: boolean;
  last: boolean;
  small: boolean;
  grid: boolean;
}) {
  const art = useArt();
  const colours = tint(verdict.god);
  const reward = exit.kind === "story" ? art.plan.rewards.Story : art.plan.rewards[exit.reward ?? ""];
  return (
    <section
      className={`relative min-h-0 min-w-0 ${grid ? "border-rim border-b-2 border-r-2" : `flex-1 portrait:pr-16 ${last ? "landscape:grow-[1.36] landscape:pr-16" : ""} ${first ? "" : "border-rim landscape:border-l-2 portrait:border-t-2"}`}`}
      style={{ background: colours && `radial-gradient(circle at 50% 30%, ${colours[0]}, ${colours[1]} 75%)` }}
    >
      <Figure who={grid ? undefined : verdict.god} x={last ? 40 : 50} y={small ? 20 : 25} height={small ? 78 : 94} className="portrait:opacity-60" />
      <div
        data-clip
        className="absolute inset-0"
        style={{ background: "linear-gradient(0deg, rgb(var(--ground)) 16%, rgb(var(--ground) / 0.75) 36%, transparent 64%)" }}
      />
      <div className="relative flex h-full flex-col items-center justify-end px-1 pb-3 text-center">
        {verdict.best && <em className="tag mb-1 bg-accent text-[17px] not-italic leading-[22px] text-ground">Best pick</em>}
        {verdict.god ? <Symbol god={verdict.god} size={50} /> : <Sprite name={reward} size={grid ? 72 : small ? 104 : 150} className="mb-2 portrait:hidden" />}
        <h2 className={grid ? "!text-[26px] !leading-8" : small ? "!text-[22px] !leading-7 portrait:!text-[26px]" : "!text-[34px] !leading-10"}>
          {verdict.title}
        </h2>
        <p className={`text-[21px] font-extrabold leading-6 ${verdict.tone === "good" ? "text-good" : ""}`}>{verdict.text}</p>
        {exit.elite && <p className="text-lg font-bold leading-6 text-bad">Harder fight</p>}
      </div>
    </section>
  );
}
