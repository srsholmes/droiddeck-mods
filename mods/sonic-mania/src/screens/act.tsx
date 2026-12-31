import { useState } from "react";
import type { Ground } from "../art/ground.ts";
import type { FileState } from "../art/files.ts";
import { ringList } from "../logic/rings.ts";
import { ofAct, type Act, type Data } from "../logic/view.ts";
import { NO_FILES } from "../logic/words.ts";
import { Heading } from "../parts/heading.tsx";
import type { Marked, Sprites } from "../parts/paint.ts";
import { Strip } from "../parts/strip.tsx";
import { useSeen } from "../parts/use-seen.ts";
import { change, useSettings } from "../settings.ts";
import { MapScreen } from "./map.tsx";
import { WholeScreen } from "./whole.tsx";

interface Props {
  act: Act;
  marks: Data<"marks"> | undefined;
  at: Data<"at"> | undefined;
  player: Data<"player"> | undefined;
  save: Data<"save"> | undefined;
  saveLost: boolean;
  ground: { state: FileState; value?: Ground };
  sprites: Sprites;
  onSetup: () => void;
}

/** In an act: the map around the player with the strip below it, or the whole act. */
export function ActScreen({ act, marks: toldMarks, at: toldAt, player, save, saveLost, ground, sprites, onSetup }: Props) {
  const { rings, all, near } = useSettings();
  const [whole, setWhole] = useState(false);
  const [marks, at] = [ofAct(toldMarks, act), ofAct(toldAt, act)];
  const been = useSeen(act, at);
  const seen = all ? undefined : been;
  const show = (p: { x: number; y: number }) => all || !been || been.at(p.x, p.y);
  const marked: Marked = {
    rings: rings && !marks?.closed ? ringList(act.rings ?? [], marks) : [],
    posts: (act.posts ?? []).filter(show),
    goals: (act.goals ?? []).filter(show),
  };
  const shared = { act, ground: ground.value, sprites, marked, seen, at, who: player?.who ?? 1 };
  const trouble = act.width === undefined || ground.state === "failed" || ground.state === "none" ? NO_FILES.title : undefined;
  return (
    <div className="flex h-full flex-col">
      <main className="relative min-h-0 flex-1">
        {whole ? (
          <WholeScreen {...shared} all={all} onAll={(on) => change({ all: on })} onBack={() => setWhole(false)} />
        ) : (
          <MapScreen
            {...shared}
            trouble={trouble}
            marks={marks}
            rings={rings}
            near={near}
            onNear={(on) => change({ near: on })}
            onWhole={() => setWhole(true)}
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0">
          <Heading act={act} marks={marks} rings={rings} onSetup={onSetup} />
        </div>
      </main>
      {!whole && <Strip player={player} save={save} lost={saveLost} encore={act.encore} />}
    </div>
  );
}
