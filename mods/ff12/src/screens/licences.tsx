import { useDrag, useSize } from "@mods/ui";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { useTopic } from "../companion.ts";
import { boardCorner, buyable, kindOf, listed, rules, type Square } from "../logic/licences.ts";
import { known } from "../logic/party.ts";
import { useArtFailure, useLibrary } from "../parts/art.tsx";
import { Nothing } from "../parts/nothing.tsx";
import { nameOf, PeopleTabs } from "../parts/people.tsx";
import { Sign } from "../parts/sign.tsx";
import { useSettings } from "../settings.ts";

const NONE: number[][] = [];
/** Px a square, near. A finger hits it. */
const NEAR = 48;
const BARS = {
  taken: "Someone else has it, and it goes to one person only.",
  three: "Three quickenings are the most one person can have.",
  esper: "This esper has not been won yet.",
  unknown: "The game has a rule for it that this page doesn’t know.",
  second: "The second board has not opened yet.",
} as const;
const SAY = {
  owned: "Owned",
  buy: "Can be bought now",
  dear: "Not enough LP yet",
  barred: "Can’t be bought",
  closed: "Out of reach",
} as const;

/** One person's board as it stands: what is owned, and what the LP would buy now. */
export function LicencesScreen() {
  const build = useTopic("build");
  const nodes = useTopic("licences")?.nodes;
  const party = useTopic("party")?.members;
  const leader = party?.find((m) => m.leader)?.id;
  const library = useLibrary();
  const failure = useArtFailure();
  const { hints } = useSettings();
  const [chosen, choose] = useState<number>();
  const [second, flip] = useState(false);
  const [shows, show] = useState<"near" | "whole" | "list">("near");
  const [tapped, tap] = useState<{ board: number; at: string }>();
  const ids = known(build?.members.map((m) => m.id) ?? [], build?.members, party);
  const who = [chosen, leader, ids[0]].find((id) => id !== undefined && ids.includes(id));
  const open = build?.members.find((m) => m.id === who);
  const job = open && (second ? (open.jobs[1] ?? open.jobs[0]) : open.jobs[0]);
  const board = job === undefined ? undefined : library?.boards[job];
  const squares = useMemo(() => {
    const all = build && nodes && open && board ? rules(build, nodes, open.id).squares(board) : [];
    // the game itself does not show these before their time
    return hints ? all : all.map((s): Square => (s.bar === "esper" || s.bar === "second" ? { ...s, state: "closed", bar: undefined, kept: true } : s));
  }, [build, nodes, open, board, hints]);
  const counts = useMemo(
    () => new Map(build && nodes && library ? build.members.map((m) => [m.id, buyable(build, nodes, library.boards, m.id)]) : []),
    [build, nodes, library],
  );
  const press = useCallback(
    (s: Square) => {
      if (job !== undefined) tap({ board: job, at: `${s.x},${s.y}` });
      show("near");
    },
    [job],
  );
  if (!build || !open) return <Nothing title="No licences yet" text="The boards show once a save is loaded." />;

  const names = library?.names;
  const nameOfSquare = (s: Square) => names?.licences.get(s.node) ?? "A licence";
  const square = tapped && tapped.board === job ? squares.find((s) => `${s.x},${s.y}` === tapped.at) : undefined;
  const offers = listed(squares);
  return (
    <main className="absolute inset-0 flex flex-col gap-2 p-2.5">
      <PeopleTabs
        ids={ids}
        open={open.id}
        names={names}
        onOpen={(id) => (choose(id), flip(false), tap(undefined))}
        note={(id) => (counts.get(id) ? `${counts.get(id)} to buy` : undefined)}
      />
      {job === undefined ? (
        <div className="relative flex-1">
          <Nothing title="No board chosen yet" text={`${nameOf(open.id, names)} picks one in the game’s Licenses menu.`} />
        </div>
      ) : (
        <>
          <div className="flex gap-1.5">
            {open.jobs.map((j, i) => (
              <button
                key={j}
                type="button"
                aria-label={i ? "Second board" : "First board"}
                aria-pressed={j === job}
                onClick={() => (flip(i === 1), tap(undefined))}
                className={`plate press min-h-touch min-w-0 flex-1 px-2 ${j === job ? "plate-lit" : ""}`}
              >
                <span className="block text-[18px] leading-[18px]">{library?.jobs[j] ?? `Board ${j + 1}`}</span>
              </button>
            ))}
            <p className="plate grid min-w-[80px] place-items-center px-1 text-[18px]">
              <span>
                <span className="struck title text-[22px]">{open.lp}</span> LP
              </span>
            </p>
            {(
              [
                ["whole", "Whole", "The whole board"],
                ["list", "List", "What you can buy"],
              ] as const
            ).map(([key, words, label]) => (
              <button
                key={key}
                type="button"
                aria-label={label}
                aria-pressed={shows === key}
                onClick={() => show(shows === key ? "near" : key)}
                className={`plate press min-h-touch min-w-[58px] px-1 text-[18px] ${shows === key ? "plate-lit" : ""}`}
              >
                {words}
              </button>
            ))}
          </div>
          {!board ? (
            <div className="relative flex-1">
              <Nothing
                title="The board isn’t here"
                text={
                  library || failure
                    ? "It could not be read from the game’s files. Setup says why."
                    : "It comes with the game’s files. The first time, copying them takes a moment."
                }
              />
            </div>
          ) : shows === "list" ? (
            <section className="plate min-h-0 flex-1 px-1.5 py-1">
              {offers.length ? (
                <ul className="scroll fades h-full">
                  {offers.map((s) => (
                    <li key={s.node}>
                      <button
                        type="button"
                        onClick={() => (tap({ board: job, at: `${s.x},${s.y}` }), show("near"))}
                        className="press flex min-h-touch w-full items-center gap-3 border-b border-[#c9995022] px-2 text-left"
                      >
                        <Sign of="kinds" name={kindOf(nodes?.[s.node]?.[1])} size={28} />
                        <span className={`min-w-0 flex-1 truncate ${s.state === "dear" ? "soft" : ""}`}>{nameOfSquare(s)}</span>
                        <span className={`tabular-nums ${s.state === "dear" ? "text-muted" : "text-good"}`}>
                          {s.later && <span className="soft">maybe later · </span>}
                          {s.state === "dear" ? `${s.cost - open.lp} LP short` : `${s.cost} LP`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="soft grid h-full place-items-center px-6 text-center">Nothing beside your licences is left to buy on this board.</p>
              )}
            </section>
          ) : (
            <>
              <BoardView
                key={`${open.id} ${job}`}
                squares={squares}
                nodes={nodes ?? NONE}
                hints={hints}
                open={square}
                whole={shows === "whole"}
                onTap={press}
              />
              <p className="plate flex min-h-[40px] items-center gap-2.5 px-3 leading-[20px]">
                {square ? (
                  <>
                    <Sign of="tiles" name={square.state} size={26} />
                    <span className="min-w-0 flex-1">
                      {square.state === "closed" && !hints ? (square.kept ? "Not shown yet" : "Buy a licence beside it to see it") : nameOfSquare(square)}
                      {(square.state !== "closed" || hints) && (
                        <span className="soft">
                          {" "}
                          · {square.bar ? BARS[square.bar] : square.state === "buy" && square.later ? "May open only later in the story" : SAY[square.state]}
                        </span>
                      )}
                    </span>
                    {square.state !== "owned" && (square.state !== "closed" || hints) && <span className="text-accent">{square.cost} LP</span>}
                  </>
                ) : (
                  <Legend />
                )}
              </p>
            </>
          )}
        </>
      )}
    </main>
  );
}

function Legend() {
  return (
    <span className="flex w-full items-center justify-between text-[16px] portrait:text-[14px]">
      {(
        [
          ["owned", "owned"],
          ["buy", "can buy"],
          ["dear", "too few LP"],
          ["barred", "not allowed"],
        ] as const
      ).map(([state, words]) => (
        <span key={state} className="flex items-center gap-1.5 whitespace-nowrap">
          <Sign of="tiles" name={state} size={24} />
          {words}
        </span>
      ))}
    </span>
  );
}

/** Drag to look around. A tap on the whole board goes near that place. */
const BoardView = memo(function BoardView({
  squares,
  nodes,
  hints,
  open,
  whole,
  onTap,
}: {
  squares: Square[];
  nodes: readonly (readonly number[])[];
  hints: boolean;
  open: Square | undefined;
  whole: boolean;
  onTap: (s: Square) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  const [middle, look] = useState<{ x: number; y: number }>();
  const lies = size && boardCorner(squares, size, whole ? undefined : NEAR, middle ?? open);
  const drag = useDrag({
    onMove: (dx, dy) => {
      if (!lies || !size || whole) return;
      const held = {
        x: (size.width / 2 - lies.x) / lies.scale - 0.5,
        y: (size.height / 2 - lies.y) / lies.scale - 0.5,
      };
      look({ x: held.x - dx / lies.scale, y: held.y - dy / lies.scale });
    },
  });
  return (
    <section className="plate min-h-0 flex-1 p-1.5">
      <div ref={box} data-clip className="relative h-full touch-none overflow-hidden rounded" {...drag}>
        {lies && (
          <div className="absolute left-0 top-0" style={{ transform: `translate(${lies.x}px, ${lies.y}px)` }}>
            {squares.map((s) => {
              const known = s.state !== "closed" || hints;
              const px = lies.scale;
              return (
                <button
                  key={`${s.x},${s.y}`}
                  type="button"
                  aria-label={SAY[s.state]}
                  onClick={() => {
                    if (whole) look({ x: s.x, y: s.y });
                    onTap(s);
                  }}
                  className="absolute"
                  style={{
                    left: s.x * px,
                    top: s.y * px,
                    width: px,
                    height: px,
                  }}
                >
                  <Sign of="tiles" name={s.state} size={px} className="absolute left-0 top-0" />
                  {known && !whole && (
                    <Sign
                      of="kinds"
                      name={kindOf(nodes[s.node]?.[1])}
                      size={px * 0.56}
                      className={`absolute left-[21%] top-[20%] ${s.state === "owned" || s.state === "buy" ? "" : "opacity-60"}`}
                    />
                  )}
                  {s === open && <span className="absolute inset-0 rounded-[6px] shadow-[0_0_0_2px_#fff6d8,0_0_12px_3px_#ffd98a]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
});
