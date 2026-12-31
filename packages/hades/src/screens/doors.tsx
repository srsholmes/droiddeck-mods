import { useLayoutEffect, useRef, useState } from "react";
import { judgeDoors, mostUsefulFirst, type DoorVerdict } from "../logic/doors.ts";
import { besideDoors, layout, nameBoxes } from "../logic/places.ts";
import { tint } from "../parts/gods.ts";
import { Backdrop, Figure, Sprite, Symbol } from "../parts/pictures.tsx";
import type { Doors, Exit } from "../protocol.ts";
import type { Art } from "../art/art.ts";
import { useArt } from "../art/react.ts";
import { useRunView } from "./context.ts";

/** One painted panel per open door, left to right as in the room. */
export function DoorsScreen({ doors }: { doors: Doors }) {
  const { game, build, goal, hints } = useRunView();
  const verdicts = judgeDoors(game, build, goal, doors, hints);
  if (doors.exits.length > 4) return <ManyDoors doors={doors} verdicts={verdicts} />;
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

/** Doors without a reward that have a picture of their own. */
const PLACES: Record<string, string | undefined> = { story: "Story", rest: "Rest" };
const rewardPicture = (art: Art, r: Partial<Exit>) => art.plan.rewards[r.reward ?? PLACES[r.kind ?? ""] ?? ""];

interface Door {
  exit: Exit;
  verdict: DoorVerdict;
}

/** The reward as a small picture: the god's symbol, the reward, or a letter when there is no picture. */
function Reward({ door: { exit, verdict }, size }: { door: Door; size: number }) {
  const art = useArt();
  if (verdict.god) return <Symbol god={verdict.god} size={Math.round(size * 0.72)} />;
  const letter = <b className="font-display text-[22px] font-medium leading-none">{exit.hidden ? "?" : verdict.title[0]}</b>;
  return <Sprite name={rewardPicture(art, exit)} size={size} instead={letter} />;
}

const tough = (exit: Exit): string | undefined =>
  exit.hidden ? undefined : exit.kind === "miniboss" ? "Tough fight" : exit.elite ? "Harder fight" : undefined;

/** Ten doors at once, as in the city of Ephyra: a small map of the place, or a list when the places are not known. */
function ManyDoors({ doors, verdicts }: { doors: Doors; verdicts: DoorVerdict[] }) {
  const all = doors.exits.map((exit, i): Door => ({ exit, verdict: verdicts[i]! }));
  const placed = layout(doors.exits, undefined, { width: 100, height: 100, margin: 1, gap: 0 }) !== undefined;
  return placed ? <DoorMap doors={all} me={doors.me} /> : <DoorList doors={all} />;
}

const MARK = 56;
const DOT = 14;
const NAMED = 3;

/** Every reward where its door is, and the most useful few by name below. Without hints none stands out. */
function DoorMap({ doors, me: real }: { doors: Door[]; me: Doors["me"] }) {
  const { build, hints } = useRunView();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 458, height: 260 });
  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    read();
    addEventListener("resize", read);
    return () => removeEventListener("resize", read);
  }, []);
  const at = layout(
    doors.map((d) => d.exit),
    real,
    { ...size, margin: MARK / 2 + 4, gap: MARK + 5 },
  );
  const named = hints ? mostUsefulFirst(doors).slice(0, NAMED) : [];
  const places = at?.doors ?? [];
  const me = at?.me && besideDoors(at.me, places, (MARK + DOT) / 2 + 2, size);
  // The three below have their names there; the others and the player get theirs on the map.
  const marks = places.map((p, i) => ({ at: p, half: MARK / 2, name: named.includes(doors[i]!) ? undefined : doors[i]!.verdict.title }));
  const names = nameBoxes(me ? [{ at: me, half: DOT / 2, name: "You" }, ...marks] : marks, size);
  const texts = me ? ["You", ...marks.map((m) => m.name)] : marks.map((m) => m.name);
  return (
    <>
      <Backdrop view="build" biome={build.run.biome} />
      <main className="absolute inset-y-0 left-0 right-16 flex flex-col px-2 pb-1.5 pt-1">
        <div ref={box} className="relative min-h-0 flex-1">
          {doors.map((door, i) => {
            const rank = named.indexOf(door);
            const p = places[i];
            return (
              p && (
                <span
                  key={door.exit.id}
                  aria-label={door.verdict.title}
                  className={`absolute flex items-center justify-center rounded-full bg-black/75 ${rank >= 0 ? "border-[3px] border-accent" : "border border-rim"}`}
                  style={{ width: MARK, height: MARK, left: p.x - MARK / 2, top: p.y - MARK / 2 }}
                >
                  <span data-clip className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
                    <Reward door={door} size={44} />
                  </span>
                  {rank >= 0 && <Rank n={rank + 1} className="absolute -left-2 -top-2" />}
                </span>
              )
            );
          })}
          {me && (
            <i
              className="absolute z-10 rounded-full border-2 border-black bg-white shadow-[0_0_0_2px_#fff]"
              style={{ width: DOT, height: DOT, left: me.x - DOT / 2, top: me.y - DOT / 2 }}
            />
          )}
          {names.map(
            (b, i) =>
              b && (
                <b
                  key={i}
                  className="absolute z-10 flex items-center justify-center whitespace-nowrap text-[17px] font-extrabold leading-none"
                  style={{ left: b.l, top: b.t, width: b.r - b.l, height: b.b - b.t }}
                >
                  {texts[i]}
                </b>
              ),
          )}
        </div>
        {named.length > 0 && (
          <ol className="shrink-0 space-y-0.5">
            {named.map(({ exit, verdict }, i) => (
              <li key={exit.id} className="flex min-h-[38px] items-center gap-2 rounded-md bg-black/70 px-2 py-0.5">
                <Rank n={i + 1} />
                <p className="min-w-0 text-[19px] font-bold leading-[21px]">
                  <b className="mr-2 text-[23px] font-extrabold">{verdict.title}</b>
                  <span className={verdict.tone === "good" ? "text-good" : ""}>{verdict.text}</span>
                  {tough(exit) && tough(exit) !== verdict.text && <span className="text-bad"> {tough(exit)}</span>}
                </p>
              </li>
            ))}
          </ol>
        )}
      </main>
    </>
  );
}

const Rank = ({ n, className = "" }: { n: number; className?: string }) => (
  <b
    data-over
    className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-accent text-[17px] font-extrabold leading-none text-ground [text-shadow:none] ${className}`}
  >
    {n}
  </b>
);

/** Small rows in two columns, the most useful at the top. Without hints left to right as in the room. */
function DoorList({ doors: unsorted }: { doors: Door[] }) {
  const { build, hints } = useRunView();
  const doors = hints ? mostUsefulFirst(unsorted) : unsorted;
  return (
    <>
      <Backdrop view="build" biome={build.run.biome} />
      <main className="scrolls absolute inset-y-0 left-0 right-16 flex flex-col px-2 pb-1">
        <h4 className="px-1 py-0.5">
          {doors.length} doors{hints && ", most useful first"}
        </h4>
        <ul className="grid flex-1 auto-rows-[minmax(70px,1fr)] grid-cols-2 gap-1">
          {doors.map((door) => {
            const { exit, verdict } = door;
            const colours = tint(verdict.god);
            return (
              <li
                key={exit.id}
                className={`flex min-w-0 items-center gap-1.5 overflow-hidden rounded-md border px-1.5 ${verdict.best ? "border-accent" : "border-rim"}`}
                style={{
                  background: `linear-gradient(90deg, ${colours ? `${colours[0]}99, ${colours[1]}e6 60%` : "rgb(var(--panel) / 0.9), rgb(var(--ground) / 0.9) 60%"})`,
                }}
              >
                <span className="flex w-11 shrink-0 justify-center">
                  <Reward door={door} size={44} />
                </span>
                <div className="min-w-0">
                  <h3 className="!text-[21px] !leading-[22px]">{verdict.title}</h3>
                  {verdict.text && <p className={`text-[17px] font-bold leading-[18px] ${verdict.tone === "good" ? "text-good" : ""}`}>{verdict.text}</p>}
                  {tough(exit) && tough(exit) !== verdict.text && <p className="text-[17px] font-bold leading-[18px] text-bad">{tough(exit)}</p>}
                </div>
              </li>
            );
          })}
        </ul>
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
  const { strip } = useRunView();
  const tight = grid && strip;
  const colours = tint(verdict.god);
  const several = exit.also.length > 0;
  const size = tight ? 56 : grid ? 72 : small ? 104 : 150;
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
      <div className={`relative flex h-full flex-col items-center justify-end px-1 text-center ${tight ? "pb-1" : "pb-3"}`}>
        {verdict.best && <em className="tag mb-1 bg-accent text-[17px] not-italic leading-[22px] text-ground">Best pick</em>}
        {several ? (
          <div className={`flex items-center gap-1 ${tight ? "" : "mb-2"}`}>
            {[exit, ...exit.also].map((r, i) =>
              r.god ? <Symbol key={i} god={r.god} size={tight ? 32 : 44} /> : <Sprite key={i} name={rewardPicture(art, r)} size={tight ? 32 : 44} />,
            )}
          </div>
        ) : verdict.god ? (
          <Symbol god={verdict.god} size={tight ? 36 : 50} />
        ) : (
          <Sprite name={rewardPicture(art, exit)} size={size} className="mb-2 portrait:hidden" />
        )}
        <h2
          className={
            tight
              ? "!text-[22px] !leading-[26px]"
              : grid
                ? "!text-[26px] !leading-8"
                : small
                  ? "!text-[22px] !leading-7 portrait:!text-[26px]"
                  : "!text-[34px] !leading-10"
          }
        >
          {verdict.title}
        </h2>
        <p className={`text-[21px] font-extrabold leading-6 ${verdict.tone === "good" ? "text-good" : ""}`}>{verdict.text}</p>
        {exit.elite && exit.kind !== "miniboss" && <p className="text-lg font-bold leading-6 text-bad">Harder fight</p>}
      </div>
    </section>
  );
}
