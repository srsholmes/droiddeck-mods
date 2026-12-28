import { Pic } from "../parts/pics.tsx";
import { useTopic } from "../companion.ts";
import { complete, rows, type Row } from "../logic/journal.ts";
import { Note, Paper } from "../parts/paper.tsx";
import { useSettings } from "../settings.ts";
import { Shape } from "../parts/shapes.tsx";

const HEARTS = ["text-[#2f7fe0]", "text-berry", "text-gold"]; // A, B and C-side, as the game colours them

/**
 * As in the game's own journal, a cassette and the hearts of opened sides have a place there from the start. The total of
 * berries it tells only once the A-side is finished; before that it is a hint, and so is that nothing is left.
 *
 * The save at a glance. What is not found is an outline; what is not unlocked is not mentioned.
 */
export function JournalScreen({ current }: { current: number | undefined }) {
  const journal = useTopic("journal");
  const { hints } = useSettings();
  if (useTopic("status")?.parts.journal === "off")
    return (
      <Note title="The journal is switched off">
        <p>This part does not work with this version of the game. Setup says why.</p>
      </Note>
    );
  if (!journal)
    return (
      <Note title="Your journal">
        <p>Pick a save in the game, and it opens here.</p>
      </Note>
    );
  return (
    <div className="flex h-full flex-col gap-2 p-2 pb-[62px]">
      <header className="glass flex h-[44px] items-center justify-around px-1 font-display text-[18px] min-[460px]:text-[21px]">
        <Total pic="collectables/strawberry" shape="berry" n={journal.berries} label="strawberries" />
        {journal.cassettes > 0 && <Total pic="collectables/cassette" shape="tape" n={journal.cassettes} label="cassettes" />}
        {journal.hearts > 0 && <Total pic="collectables/heartgem/0/spin00" shape="heart" n={journal.hearts} label="crystal hearts" />}
        {journal.goldens > 0 && <Total pic="collectables/goldberry" shape="berry" n={journal.goldens} label="golden berries" />}
        <Total pic="collectables/skullblue" shape="skull" n={journal.deaths} label="deaths" />
      </header>
      <Paper className="min-h-0 flex-1 px-4 py-2">
        <ul className="list h-full">
          {rows(journal).map((row) => (
            <Line key={row.id} row={row} sides={journal.sides} hints={hints} here={row.id === current} />
          ))}
        </ul>
      </Paper>
    </div>
  );
}

function Line({ row, sides, hints, here }: { row: Row; sides: number; hints: boolean; here: boolean }) {
  if (row.name === undefined)
    return (
      <li className="flex h-[52px] items-center gap-3 text-paper-muted">
        <Pic name="areas/lock" size={44} className="opacity-60">
          <Shape name="lock" size={26} />
        </Pic>
        Not reached yet
      </li>
    );
  const told = hints || row.done[0] === true;
  const opened = Math.min(sides, row.hearts.length);
  return (
    <li
      className={`flex h-[52px] items-center gap-2 border-b-2 min-[460px]:gap-2.5 border-dotted border-paper-ink/20 last:border-0 ${here ? "-mx-2 rounded-lg bg-paper-ink/10 px-2" : ""}`}
    >
      <span className="relative">
        <Pic name={row.emblem ?? ""} size={46}>
          <Shape name="peak" size={28} />
        </Pic>
        {told && complete(row, sides) && (
          <span
            role="img"
            aria-label="all found"
            className="absolute -bottom-0.5 -right-1 grid h-[20px] w-[20px] place-items-center rounded-full border-2 border-paper-ink bg-[#4aa36a] text-white"
          >
            <Shape name="check" size={13} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 font-display text-[18px] leading-[1.05] min-[460px]:text-[19px]">{row.name}</span>
      {(row.total > 0 || !told) && (
        <span role="img" aria-label={`${row.berries}${told ? ` of ${row.total}` : ""} strawberries`} className="flex shrink-0 items-center gap-1 text-[18px]">
          <Pic name="collectables/strawberry" size={28}>
            <Shape name="berry" size={20} className="text-berry" />
          </Pic>
          {row.berries}
          {told && `/${row.total}`}
        </span>
      )}
      <span className="flex shrink-0 min-[460px]:w-[126px] items-center justify-end gap-1">
        {row.hearts.length > 1 && <Mark pic="collectables/cassette" shape="tape" got={row.cassette} label="cassette" />}
        {row.hearts.slice(0, opened).map((got, i) => (
          <Mark key={i} pic={`collectables/heartgem/${i}/spin00`} shape="heart" colour={HEARTS[i]} got={got} label={`heart ${"ABC"[i]}`} />
        ))}
      </span>
    </li>
  );
}

const Mark = ({
  pic,
  shape,
  got,
  label,
  colour = "text-paper-ink",
}: {
  pic: string;
  shape: "tape" | "heart";
  got: boolean;
  label: string;
  colour?: string | undefined;
}) => (
  <span role="img" aria-label={`${label}: ${got ? "found" : "not found"}`} className="grid h-[30px] w-[29px] place-items-center">
    {got ? (
      <Pic name={pic} size={29}>
        <Shape name={shape} size={22} className={colour} />
      </Pic>
    ) : (
      <Pic name={pic} size={29} className="ghost">
        <Shape name={shape} size={22} line />
      </Pic>
    )}
  </span>
);

const Total = ({ pic, shape, n, label }: { pic: string; shape: "berry" | "tape" | "heart" | "skull"; n: number; label: string }) => (
  <span role="img" aria-label={`${n} ${label}`} className="flex items-center gap-1 min-[460px]:gap-1.5">
    <Pic name={pic} size={32}>
      <Shape name={shape} size={24} />
    </Pic>
    {n}
  </span>
);
