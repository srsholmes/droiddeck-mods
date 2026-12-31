import type { Ground } from "../art/ground.ts";
import type { FileState } from "../art/files.ts";
import { ringList } from "../logic/rings.ts";
import type { Seen } from "../logic/seen.ts";
import { ofAct, type Act, type Data } from "../logic/view.ts";
import { NO_FILES, NO_PLAYER } from "../logic/words.ts";
import { Heading } from "../parts/heading.tsx";
import type { Marked, Sprites } from "../parts/paint.ts";
import { Strip } from "../parts/strip.tsx";
import { change, useSettings } from "../settings.ts";
import { MapScreen } from "./map.tsx";
import { WholeScreen } from "./whole.tsx";

interface Props {
  act: Act;
  marks: Data<"marks"> | undefined;
  at: Data<"at"> | undefined;
  /** What the player has seen of the act. */
  been: Seen | undefined;
  /** The player could not be found in memory. */
  lost: boolean;
  player: Data<"player"> | undefined;
  save: Data<"save"> | undefined;
  saveLost: boolean;
  ground: { state: FileState; value?: Ground };
  sprites: Sprites;
  /** The whole act is shown, not the map around the player. */
  whole: boolean;
  onWhole: (on: boolean) => void;
  onSetup: () => void;
}

/** In an act: the map around the player with the strip below it, or the whole act. */
export function ActScreen({ act, marks: toldMarks, at: toldAt, been, lost, player, save, saveLost, ground, sprites, whole, onWhole, onSetup }: Props) {
  const { rings, all, near } = useSettings();
  const [marks, at] = [ofAct(toldMarks, act), ofAct(toldAt, act)];
  const seen = all ? undefined : been;
  const show = (p: { x: number; y: number }) => all || !been || been.at(p.x, p.y);
  const marked: Marked = {
    rings: rings && !marks?.closed ? ringList(act.rings ?? [], marks) : [],
    posts: marks?.closed ? [] : (act.posts ?? []).filter(show), // Time Attack and competitions have none
    goals: (act.goals ?? []).filter(show),
  };
  const shared = { act, ground: ground.value, sprites, marked, seen, at, who: player?.who ?? 1 };
  const trouble = act.width === undefined || ground.state === "failed" || ground.state === "none" ? NO_FILES : lost ? NO_PLAYER : undefined;
  return (
    <div className="flex h-full flex-col">
      <main className="relative min-h-0 flex-1">
        {whole ? (
          <WholeScreen {...shared} all={all} onAll={(on) => change({ all: on })} onBack={() => onWhole(false)} />
        ) : (
          <MapScreen
            {...shared}
            trouble={trouble}
            marks={marks}
            rings={rings}
            near={near}
            onNear={(on) => change({ near: on })}
            onWhole={() => onWhole(true)}
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0">
          <Heading act={act} marks={marks} rings={rings} onSetup={onSetup} />
        </div>
      </main>
      {!whole && <Strip player={player} save={save} lost={saveLost} encore={act.encore} attack={marks?.closed === true} />}
    </div>
  );
}
