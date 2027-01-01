import { useSize } from "@mods/ui";
import { useEffect, useRef, useState } from "react";
import { Pic } from "../art/pictures.tsx";
import { PLACE_WORDS } from "../data/words.ts";
import { initial } from "../logic/names.ts";
import { layOut, walked, type Spot } from "../logic/map.ts";
import type { MapNode } from "../protocol.ts";

const [STEP, EDGE, SPOT] = [62, 34, 48];

/** The way through this crusade on parchment, from the bottom up. It opens where you are. */
export function CrusadeMap({ nodes }: { nodes: MapNode[] }) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  const [choice, choose] = useState<{ on: string; i: number }>();
  const on = nodes.map((n) => `${n.x} ${n.y} ${n.state}`).join();
  const picked = choice?.on === on ? choice.i : undefined; // after the next step the map says where you are again
  const pick = (i: number | undefined) => choose(i === undefined ? undefined : { on, i });
  const { spots, width, height } = layOut(nodes, size?.width ?? 0, size?.height ?? 0, STEP, EDGE);
  const here = spots.find((s) => s.node.state === "here");
  const [across, at] = [here?.x, here?.y];
  useEffect(() => {
    const el = box.current;
    if (el && at !== undefined) el.scrollTo(across! - el.clientWidth / 2, at - el.clientHeight * 0.72);
  }, [across, at, height, size !== undefined]); // the list has its height only once it was measured
  const one = nodes[picked ?? -1] ?? here?.node;
  return (
    <section className="paper flex min-h-0 w-[230px] shrink-0 flex-col px-2 pb-1 pt-2 max-[480px]:w-full max-[480px]:min-h-[180px] max-[480px]:flex-[0.7]">
      <div ref={box} className="fade-list relative min-h-0 flex-1 overflow-x-auto">
        {size && (
          <div className="relative" style={{ width, height }}>
            <svg className="absolute inset-0 h-full w-full" aria-hidden>
              {spots.flatMap((s) => s.node.to.map((n) => <Way key={`${s.i} ${n}`} from={s} to={spots[n]} />))}
            </svg>
            {spots.map((s) => (
              <Place key={s.i} spot={s} picked={s.i === picked} onPick={() => pick(s.i === picked ? undefined : s.i)} />
            ))}
          </div>
        )}
      </div>
      <p className="h-6 shrink-0 truncate text-center text-[18px] font-extrabold">{one && title(one, picked === undefined || one === here?.node)}</p>
    </section>
  );
}

function title(node: MapNode, here: boolean): string {
  const word = node.kind ? (PLACE_WORDS[node.kind] ?? "Special place") : "Not known yet";
  return here ? `You are here: ${word}` : word;
}

function Way({ from, to }: { from: Spot; to: Spot | undefined }) {
  if (!to) return null;
  const done = walked(from.node, to.node);
  const open = from.node.state === "here";
  const d = `M${from.x} ${from.y}C${from.x} ${(from.y + to.y) / 2} ${to.x} ${(from.y + to.y) / 2} ${to.x} ${to.y}`;
  return (
    <path
      d={d}
      fill="none"
      strokeLinecap="round"
      stroke={done ? "#b3202a" : open ? "#3a1518" : "#8d6540"}
      strokeWidth={done || open ? 5 : 3}
      strokeDasharray={done ? undefined : "2 9"}
    />
  );
}

function Place({ spot: { node, x, y }, picked, onPick }: { spot: Spot; picked: boolean; onPick: () => void }) {
  // Dark like the signs in the game: its pictures for them are nearly white.
  const look = {
    here: "border-[#e0323d] bg-[#2a0f13] shadow-[0_0_0_4px_rgb(179_32_42/0.35)]",
    next: "border-[#b3202a] bg-[#3a1518]",
    done: "border-[#8d6540] bg-[#6d4a33] opacity-60",
    later: "border-[#8d6540] bg-[#6d4a33]",
  }[node.state];
  return (
    <button
      type="button"
      aria-label={title(node, node.state === "here")}
      aria-pressed={picked}
      data-icon
      onClick={onPick}
      className="absolute grid place-items-center"
      style={{ left: x - SPOT / 2, top: y - SPOT / 2, width: SPOT, height: SPOT }}
    >
      <span className={`grid h-10 w-10 place-items-center rounded-full border-[3px] ${look} ${picked ? "outline outline-[3px] outline-[#b3202a]" : ""}`}>
        <Pic
          name={node.pic}
          className="h-8 w-8"
          instead={<b className="font-display text-[22px] leading-none text-[#fff3d6]">{node.kind ? initial(PLACE_WORDS[node.kind] ?? "?") : "?"}</b>}
        />
      </span>
    </button>
  );
}
