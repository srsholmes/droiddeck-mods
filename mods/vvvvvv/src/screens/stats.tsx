import type { TopicData } from "@mods/kit";
import { nameOf, type Names } from "../logic/names.ts";
import { worstRooms } from "../logic/ship-map.ts";
import { plural, WORLD } from "../logic/words.ts";
import { DARK, Fact, GOLD, PALE, REAL, RED } from "../parts/figures.tsx";
import { Sprite } from "../parts/sprite.tsx";
import { Time } from "../parts/time.tsx";
import { Window } from "../parts/window.tsx";
import type { protocol } from "../protocol.ts";

interface Props {
  run: TopicData<typeof protocol, "run">;
  seconds: number | undefined;
  rooms: TopicData<typeof protocol, "deaths">["rooms"];
  names: Names;
  /** Trinkets there are; none known in a player-made level. */
  total: number | undefined;
}

/** The numbers of this game: trinkets, deaths, time, flips, and the rooms that cost the most. */
export function StatsScreen({ run, seconds, rooms, names, total }: Props) {
  const worst = worstRooms(rooms, 5);
  const found = run.trinkets.length;
  const says = run.hardest || worst.length > 0 || run.deaths === 0;
  return (
    <main className="flex min-h-0 flex-1 flex-col gap-[9px] p-[7px]">
      <Window className="shrink-0" stars>
        <div className="flex items-center justify-between gap-3 px-3 py-[10px] portrait:flex-col">
          <div className="grid grid-cols-10 gap-x-[13px] gap-y-[8px]" role="img" aria-label={`${found} trinkets`}>
            {Array.from({ length: total ?? Math.min(found, 1) }, (_, i) => (
              <span key={i} data-icon style={i < found ? { filter: "drop-shadow(0 0 5px rgb(254 240 88 / 0.8))" } : undefined}>
                <Sprite name="trinket" colour={i < found ? GOLD : DARK} size={3 * REAL} lit={i < found} />
              </span>
            ))}
          </div>
          <p className="number t6 whitespace-nowrap">{total === undefined ? plural(found, "trinket") : `${found}/${total}`}</p>
        </div>
      </Window>
      <div className="flex min-h-0 flex-1 gap-[9px] portrait:flex-col">
        <Window className={says ? "shrink-0 landscape:w-[188px]" : "flex-1"}>
          <div className="grid h-full content-evenly gap-2 px-3 py-2">
            <Fact sign="sadHead" colour={RED} name="Deaths">
              {run.deaths}
            </Fact>
            {seconds !== undefined && (
              <Fact sign="clock" colour={PALE} name="Time">
                <Time seconds={seconds} />
              </Fact>
            )}
            <p className="t4 text-muted">
              Flips <span className="number t5">{run.flips}</span>
            </p>
          </div>
        </Window>
        {says && (
          <Window className="flex-1">
            <div className="h-full overflow-y-auto px-3 py-2">
              {run.hardest && <h2 className="t4 text-accent">Hardest room</h2>}
              {run.hardest && <Line name={run.hardest.name ?? WORLD} deaths={run.hardest.deaths} />}
              {run.deaths === 0 && <p className="t4 py-1 text-muted">No deaths yet</p>}
              {worst.length > 0 && <h2 className="t4 mt-2 text-accent">Since you loaded</h2>}
              {worst.map(({ room, deaths }) => (
                <Line key={room.join()} name={nameOf(names, room) ?? WORLD} deaths={deaths} />
              ))}
            </div>
          </Window>
        )}
      </div>
    </main>
  );
}
const Line = ({ name, deaths }: { name: string; deaths: number }) => (
  <p className="t4 flex justify-between gap-3 py-[3px]">
    <span className="min-w-0">{name}</span>
    <span className="shrink-0 text-danger">{deaths}</span>
  </p>
);
