import { ringList, type Marks } from "../logic/rings.ts";
import { actNumber, type Act } from "../logic/view.ts";
import { Piece, Title } from "./piece.tsx";
import { PlateButton } from "./plates.tsx";
import { GiantRing } from "./things.tsx";

/** Over the map: the act, its giant rings, and the way to Setup. */
export function Heading({ act, marks, rings, onSetup }: { act: Act; marks: Marks | undefined; rings: boolean; onSetup: () => void }) {
  const number = actNumber(act.act);
  const all = ringList(act.rings ?? [], marks);
  const open = all.filter((r) => r.state === "open").length;
  const words = all.length && !marks?.closed ? (marks?.used ? `${open} of ${all.length} giant rings left` : `${all.length} giant rings`) : undefined;
  return (
    <header className="fits-half pointer-events-none relative flex items-start justify-between pt-2">
      <div className="flex">
        <h1 className="plate -ml-3.5 flex h-11 items-center pl-6 pr-4">
          <Title text={act.zone} />
        </h1>
        {number && (
          <span className="plate plate-white -ml-1 flex h-11 items-center px-[9px]">
            <Piece name={`act${number}`} label={`Act ${number}`} plain={<span className="text-[26px] leading-none">{number}</span>} />
          </span>
        )}
      </div>
      <div className="flex">
        {rings && act.rings && (
          <span
            {...(words && { role: "img", "aria-label": words })}
            className={`plate -mr-2 flex h-12 items-center pl-4 pr-4 ${all.length > 4 ? "gap-px" : "gap-[5px]"}`}
          >
            {marks?.closed ? (
              <span className="text-[15px] leading-[17px]">
                Giant rings
                <br />
                closed here
              </span>
            ) : all.length ? (
              all.map((r) => <GiantRing key={r.id} state={r.state} />)
            ) : (
              <span className="text-[15px] leading-[17px]">
                No giant
                <br />
                rings here
              </span>
            )}
          </span>
        )}
        <span className="pointer-events-auto mr-2.5">
          <PlateButton shape="setup" label="Setup" onClick={onSetup} />
        </span>
      </div>
    </header>
  );
}
