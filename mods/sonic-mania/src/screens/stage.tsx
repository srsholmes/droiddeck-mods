import type { Data } from "../logic/view.ts";
import { noSave } from "../logic/words.ts";
import { Digits, Piece, Title } from "../parts/piece.tsx";
import { Card, PlateButton } from "../parts/plates.tsx";
import { Bars, Emeralds, Head } from "../parts/things.tsx";

/** During a special or a bonus stage: the emeralds, large, and what the player has. */
export function StageScreen({
  title,
  save,
  saveLost,
  player,
  onSetup,
}: {
  title: string;
  save: Data<"save"> | undefined;
  saveLost: boolean;
  player: Data<"player"> | undefined;
  onSetup: () => void;
}) {
  return (
    <Card>
      <main className="flex h-full flex-col">
        <div className="flex items-start justify-between pl-6 pr-2.5 pt-2">
          <h1 className="fits pt-5">
            <Title text={title} size={3} />
          </h1>
          <PlateButton shape="setup" label="Setup" onClick={onSetup} />
        </div>
        <div className="band fits my-auto grid h-[130px] place-items-center">
          {save ? <Emeralds won={save.emeralds} size={7} /> : <span className="text-[20px] text-muted">{noSave(saveLost)}</span>}
        </div>
        {save && (
          <p className="plate plate-white mb-auto -ml-5 self-start py-1 pl-11 pr-8 text-[24px] leading-8">
            {save.emeralds.length === 7 ? "All 7 Chaos Emeralds" : `${save.emeralds.length} of 7 Chaos Emeralds`}
          </p>
        )}
        {(save || player) && (
          <footer className="strip flex h-[66px] shrink-0 items-center gap-4 pl-3 pr-5">
            {player && (
              <span className="flex items-center gap-2">
                <Head who={player.who} />
                {player.lives !== undefined && <Digits value={player.lives} size={3} />}
              </span>
            )}
            {player && save && <Bars />}
            {save && (
              <span className="flex items-center gap-2">
                <Piece name={`continue${player?.who ?? 1}`} size={3} />
                <Digits value={save.continues} size={3} />
                <span className="text-[17px] text-muted">{save.continues === 1 ? "continue" : "continues"}</span>
              </span>
            )}
          </footer>
        )}
      </main>
    </Card>
  );
}
