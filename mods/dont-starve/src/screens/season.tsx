import type { Prep, SeasonView } from "../logic/season.ts";
import { Frame } from "../parts/frame.tsx";
import { Lettering } from "../parts/lettering.tsx";
import { Slot } from "../parts/slot.tsx";

interface Props {
  season: SeasonView;
  list: readonly Prep[];
  shown: boolean;
  onShow: () => void;
  onBack: () => void;
}

/** What to have ready for the next season. One you have not lived through in this world stays unnamed until you ask. */
export function SeasonScreen({ season, list, shown, onShow, onBack }: Props) {
  const name = season.next === "winter" ? "Winter" : "Summer";
  const when = `in ${season.left} ${season.left === 1 ? "day" : "days"}`;
  return (
    <main className="flex h-full min-h-0 flex-col gap-1 px-3 pt-2">
      <header className="flex items-center justify-between">
        <Lettering text={shown ? `${name} ${when}` : `A new season ${when}`} size={50} colour="#dff6f7" />
        <button type="button" onClick={onBack} className="plank min-h-touch rounded-[4px] border-2 border-black px-4">
          <Lettering text="Back" size={30} />
        </button>
      </header>
      <Frame className="min-h-0 flex-1" width={16}>
        <div className="flex h-full flex-col overflow-y-auto px-1">
          {!shown ? (
            <div className="m-auto flex flex-col items-center gap-3 text-center">
              <p className="text-[18px] leading-snug">You have not lived through it in this world yet.</p>
              <button type="button" onClick={onShow} className="plank min-h-[56px] rounded-[4px] border-2 border-black px-6 brightness-125">
                <Lettering text="Tell me what is coming" size={34} />
              </button>
            </div>
          ) : season.next === "winter" ? (
            <>
              {list.map((p) => (
                <Row key={p.id} prep={p} />
              ))}
              <p className="mt-auto text-[13px] text-muted">Our packing list, not a rule of the game.</p>
            </>
          ) : (
            <div className="flex flex-col gap-3 py-2 text-[18px] leading-snug">
              <p>The cold ends: bushes and crops grow again and ponds thaw.</p>
              <p>Food rots faster than in the frost, so eat what you hoarded.</p>
              <p>Good days to restock wood and grass for the next winter.</p>
              <p className="text-[14px] text-muted">Our advice, not a rule of the game.</p>
            </div>
          )}
        </div>
      </Frame>
    </main>
  );
}

function Row({ prep }: { prep: Prep }) {
  const done = prep.have >= prep.want;
  const canMake = prep.make?.length === 0;
  const short = prep.make?.map((m) => `${m.short} ${m.name ?? m.id}`).join(", ");
  return (
    <div className="flex items-center gap-3 border-b border-[#6b4a2c]/60 py-[1px]">
      <Slot id={prep.id} name={prep.what} missing={!done} size={38} />
      <div className="min-w-0 flex-1">
        <Lettering text={prep.what} size={27} className="-mb-[6px] -mt-[4px]" />
        <p className="text-[14px] leading-tight text-muted">{canMake ? "You have what it takes: craft it" : short ? `Still needs ${short}` : prep.why}</p>
      </div>
      <Lettering
        text={done ? "Ready" : canMake ? "Make it" : prep.want === 1 ? "Missing" : `${prep.have} of ${prep.want}`}
        size={30}
        className="-my-1"
        colour={done ? "#b9dd84" : canMake || prep.have > 0 ? "#ffd27a" : "#ff9b7a"}
      />
    </div>
  );
}
