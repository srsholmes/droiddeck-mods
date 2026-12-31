import { SilenceNote, UNSUPPORTED, useLinkWords } from "@mods/ui";
import { useMemo, useState } from "react";
import { useGround, usePieces } from "./art/files.ts";
import { useLink, useTopic } from "./companion.ts";
import { ofAct, pageOf } from "./logic/view.ts";
import { GAME, LOG, MENU, STOPPED } from "./logic/words.ts";
import { makeSprites } from "./parts/paint.ts";
import { useSeen } from "./parts/use-seen.ts";
import { Pieces } from "./parts/piece.tsx";
import { ActScreen } from "./screens/act.tsx";
import { Message } from "./screens/message.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { StageScreen } from "./screens/stage.tsx";
import { change, useSettings } from "./settings.ts";

/** Which screen shows when: the map in an act, the emeralds in the stages between, words for everything else. */
export function App() {
  const link = useLink();
  const words = useLinkWords(link, GAME, { log: LOG });
  const [hello, steps, status, act] = [useTopic("hello"), useTopic("steps"), useTopic("status"), useTopic("act")];
  const [marks, at] = [useTopic("marks"), useTopic("at")];
  const [toldPlayer, toldSave] = [useTopic("player"), useTopic("save")];
  const settings = useSettings();
  const [setup, setSetup] = useState(false);
  /** The act that is shown whole; the next one starts with the map. */
  const [whole, setWhole] = useState<string>();
  const linked = link === "connected" || link === "stale";
  const pieces = usePieces(linked ? hello?.art : undefined).value;
  const ground = useGround(linked && act?.active ? act.file : undefined);
  const sprites = useMemo(() => makeSprites(pieces), [pieces]);

  const here = act?.active ? act : undefined;
  // here and not in the map, so that what is played while Setup is open counts too
  const been = useSeen(here, here && ofAct(at, here));

  // what was told last is of an earlier save or act when it can no longer be found
  const save = steps?.save === "failed" ? undefined : toldSave;
  const player = here && steps?.scene === "failed" ? undefined : toldPlayer;

  const onSetup = () => setSetup(true);
  const page = pageOf(status?.stage, act);
  const screen = () => {
    if (setup)
      return (
        <SetupScreen
          link={link}
          hello={linked ? hello : undefined}
          steps={linked ? steps : undefined}
          status={linked ? status : undefined}
          picture={linked && here && here.file === undefined ? "failed" : ground.state}
          rings={settings.rings}
          onRings={(on) => change({ rings: on })}
          all={settings.all}
          onAll={(on) => change({ all: on })}
          onClose={() => setSetup(false)}
        />
      );
    if (words && words.kind !== "quiet") return <Message title={words.title} text={words.text} onSetup={onSetup} />;
    if (page === "act" && act?.active)
      return (
        <ActScreen
          key={act.key}
          act={act}
          marks={marks}
          at={at}
          been={been}
          lost={steps?.scene === "failed"}
          player={player}
          save={save}
          saveLost={steps?.save === "failed"}
          ground={ground}
          sprites={sprites}
          whole={whole === act.key}
          onWhole={(on) => setWhole(on ? act.key : undefined)}
          onSetup={onSetup}
        />
      );
    if (page === "special" || page === "bonus")
      return (
        <StageScreen
          title={page === "special" ? "Special Stage" : "Bonus Stage"}
          save={save}
          saveLost={steps?.save === "failed"}
          player={player}
          onSetup={onSetup}
        />
      );
    return <Message {...(page === "unsupported" ? UNSUPPORTED : page === "stopped" ? STOPPED : MENU)} onSetup={onSetup} />;
  };
  const quiet = link === "stale" && !setup;
  return (
    <Pieces value={pieces ?? new Map()}>
      <div className="relative h-full overflow-hidden">
        <div className={`h-full ${quiet ? "opacity-40" : ""}`}>{screen()}</div>
        {quiet && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <SilenceNote link={link} className="plate px-9 py-3 text-[26px]" />
          </div>
        )}
      </div>
    </Pieces>
  );
}
