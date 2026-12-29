import { useSize } from "@mods/ui";
import { useRef, useState } from "react";
import { Pic } from "../art/pictures.tsx";
import { ring, sorted, type Kind, type Slot, type Tool } from "../logic/crest.ts";
import { Diamond, Fleur } from "../parts/ornaments.tsx";
import type { Crest } from "../protocol.ts";

const SLOT = 50;
const COLOR: Record<Kind, string> = { red: "226 98 88", blue: "118 168 236", yellow: "238 206 104", skill: "232 224 236" };
const WORD: Record<Kind, string> = { red: "Red tool", blue: "Blue tool", yellow: "Yellow tool", skill: "Silk skill" };

/**
 * The crest that is worn with what is in it, every tool owned, and what the chosen one does.
 * @param first Chosen when the screen opens.
 */
export function CrestScreen({ crest, first, fresh }: { crest: Crest; first: string | undefined; fresh: ReadonlySet<string> }) {
  const [chosen, choose] = useState(first);
  const tools = sorted(crest.tools);
  const shown = tools.find((t) => t.id === chosen);
  const worn = new Set(crest.slots.map((s) => s.tool));
  const extra = crest.slots.filter((s) => s.extra);
  const pick = (id: string | undefined) => () => choose(id === chosen ? undefined : id);
  return (
    <div className="flex h-full landscape:flex-row portrait:flex-col">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col px-2 pt-2">
        <CrestRing crest={crest} chosen={chosen} pick={pick} />
        {extra.length > 0 && (
          <div className="flex shrink-0 justify-center gap-2 pt-1">
            {extra.map((s, i) => (
              <Socket key={i} slot={s} tool={crest.tools.find((t) => t.id === s.tool)} on={s.tool !== undefined && s.tool === chosen} onClick={pick(s.tool)} />
            ))}
          </div>
        )}
      </div>
      <div className="flex min-h-0 min-w-0 flex-[1.15] flex-col px-2 pt-2">
        <section className="flex max-h-[56%] shrink-0 flex-col items-center text-center">
          <h1 className="font-display text-[22px] font-semibold leading-tight">{shown?.name ?? crest.name}</h1>
          {shown && (
            <p className="text-[17px] font-bold" style={{ color: `rgb(${COLOR[shown.kind]})` }}>
              {[WORD[shown.kind], worn.has(shown.id) && "equipped", shown.most !== undefined && `${shown.left ?? 0} of ${shown.most} left`]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
          <p className="fade-list min-h-0 overflow-y-auto py-2 text-[17px] leading-snug">{shown?.text ?? crest.text}</p>
        </section>
        <Fleur className="mx-auto w-44 shrink-0" />
        <div className="fade-list min-h-0 flex-1 overflow-y-auto py-2">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] justify-items-center gap-y-1.5">
            {tools.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-label={t.name}
                aria-pressed={t.id === chosen}
                onClick={pick(t.id)}
                className={`relative grid min-h-touch min-w-touch place-items-center rounded-full border-b-2 ${t.id === chosen ? "bg-[radial-gradient(closest-side,rgb(var(--accent)/.55),transparent)]" : ""} ${worn.has(t.id) ? "opacity-45" : ""}`}
                style={{ borderColor: `rgb(${COLOR[t.kind]} / .7)` }}
              >
                <ToolPicture tool={t} size={42} />
                {fresh.has(t.id) && <Diamond className="absolute right-0.5 top-0.5" />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CrestRing({ crest, chosen, pick }: { crest: Crest; chosen: string | undefined; pick: (id: string | undefined) => () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  const { art, slots } = ring(crest, size?.width ?? 0, size?.height ?? 0, SLOT);
  const side = art ? Math.max(art.w, art.h) : 0;
  return (
    <div ref={box} className="relative min-h-0 flex-1" role="group" aria-label={crest.name}>
      {art && (
        <div className="absolute opacity-60" style={{ left: art.x + (art.w - side) / 2, top: art.y + (art.h - side) / 2, width: side, height: side }}>
          <Pic name={crest.pic} size={side} />
        </div>
      )}
      {size &&
        slots.map(({ slot, x, y }, i) => (
          <div key={i} className="absolute" style={{ left: x - SLOT / 2, top: y - SLOT / 2 }}>
            <Socket
              slot={slot}
              tool={crest.tools.find((t) => t.id === slot.tool)}
              on={slot.tool !== undefined && slot.tool === chosen}
              onClick={pick(slot.tool)}
            />
          </div>
        ))}
    </div>
  );
}

function Socket({ slot, tool, on, onClick }: { slot: Slot; tool: Tool | undefined; on: boolean; onClick: () => void }) {
  const color = COLOR[slot.kind];
  return (
    <button
      type="button"
      disabled={!tool}
      aria-label={tool?.name ?? (slot.locked ? "Locked slot" : "Empty slot")}
      aria-pressed={on}
      onClick={onClick}
      className={`relative grid place-items-center rounded-full border-2 bg-ground/80 ${slot.locked ? "border-dashed opacity-50" : ""}`}
      style={{ width: SLOT, height: SLOT, borderColor: `rgb(${color} / ${tool ? 1 : 0.55})`, boxShadow: on ? `0 0 14px rgb(${color})` : undefined }}
    >
      {tool && <ToolPicture tool={tool} size={SLOT - 10} />}
      {tool?.most !== undefined && (
        <span data-over className="absolute -bottom-1.5 -right-1.5 rounded-full bg-ground px-1.5 font-display text-[15px] font-bold leading-5 tabular-nums">
          {tool.left ?? 0}
        </span>
      )}
    </button>
  );
}

/** Without the game's picture: a stone with the tool's first letter. */
function ToolPicture({ tool, size }: { tool: Tool; size: number }) {
  return (
    <Pic name={tool.pic} size={size}>
      <span
        className="grid place-items-center rounded-full font-display"
        style={{
          width: size * 0.84,
          height: size * 0.84,
          fontSize: size * 0.42,
          background: `radial-gradient(circle at 35% 30%, rgb(${COLOR[tool.kind]} / .6), rgb(var(--panel)))`,
        }}
      >
        {tool.name[0]}
      </span>
    </Pic>
  );
}
