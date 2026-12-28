import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { useGameFile, useTopic } from "../companion.ts";
import { EVENTS } from "../data/words.ts";
import { useLive } from "../live.ts";
import { clampCenter, isNewMap, piecesInView, USUAL_ZOOM, wayTo, ZOOMS, type Point } from "../logic/map.ts";
import { Pic, useFilesOpen } from "../pictures.tsx";
import type { Me, World } from "../protocol.ts";
import { useSize } from "../use-size.ts";

/** What the player explored, always open, always around the player unless dragged away. */
export function MapScreen({ me, world }: { me: Me | undefined; world: World | undefined }) {
  const map = useTopic("map");
  const town = useLive("town");
  const status = useTopic("status");
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const [zoomAt, setZoomAt] = useState(USUAL_ZOOM);
  const [away, setAway] = useState<Point>();
  const drag = useRef<{ from: Point; center: Point } | undefined>(undefined);
  const folder = useGameFile("DroidDeckTerraria/map/");
  const files = useFilesOpen();
  const zoom = ZOOMS[zoomAt]!;
  const center = clampCenter(away ?? me ?? world?.home ?? { x: 0, y: 0 }, world);
  const place = (p: Point): CSSProperties => ({ left: Math.round(w / 2 + (p.x - center.x) * zoom), top: Math.round(h / 2 + (p.y - center.y) * zoom) });
  const inView = (p: Point) => Math.abs(p.x - center.x) * zoom < w / 2 + 20 && Math.abs(p.y - center.y) * zoom < h / 2 + 20;

  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { from: { x: e.clientX, y: e.clientY }, center };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.from.x;
    const dy = e.clientY - d.from.y;
    if (!away && Math.hypot(dx, dy) < 8) return; // a tap, not a drag
    setAway(clampCenter({ x: d.center.x - dx / zoom, y: d.center.y - dy / zoom }, world));
  };
  const up = () => void (drag.current = undefined);

  const off = status?.parts.map === "off";
  return (
    <div className="rim h-full p-1">
      <div
        ref={ref}
        data-clip
        className="relative h-full touch-none overflow-hidden rounded"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <div className="absolute inset-0 bg-[rgb(8_9_28/0.22)]" />
        {map &&
          files &&
          w > 0 &&
          piecesInView(map, center, zoom, w, h).map((piece) => (
            <img
              key={piece.key}
              src={folder + piece.file}
              alt=""
              draggable={false}
              className="absolute max-w-none [image-rendering:pixelated]"
              style={{ ...place(piece), width: map.size * zoom, height: map.size * zoom }}
              // A piece that is just being replaced: the next version comes within seconds.
              onError={(e) => (e.currentTarget.style.visibility = "hidden")}
              onLoad={(e) => (e.currentTarget.style.visibility = "")}
            />
          ))}
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_34px_6px_rgb(4_5_20/0.7)]" />
        {w > 0 && (
          <>
            {world && inView(world.home) && <Mark style={place(world.home)} pic="UI/SpawnPoint" bare />}
            {world?.bed && inView(world.bed) && <Mark style={place(world.bed)} pic="UI/SpawnBed" bare />}
            {town?.people.map(
              (p) =>
                p.x !== undefined &&
                p.y !== undefined &&
                inView({ x: p.x, y: p.y }) && <Mark key={p.type} style={place({ x: p.x, y: p.y })} pic={`NPC_Head_${p.head}`} bare />,
            )}
            {me?.death && inView(me.death) && <Mark style={place(me.death)} pic="MapDeath" text={me.dead ? "You died here" : ""} />}
            {me && !me.dead && <You style={place(me)} />}
          </>
        )}
        <Buffs me={me} />
        <div className="absolute inset-x-0 top-1.5 flex flex-col items-center gap-1.5">
          {world?.events
            .filter((e) => EVENTS[e] && !EVENTS[e].quiet)
            .map((e) => (
              <p key={e} className={`panel ${EVENTS[e]!.bad ? "red" : ""} px-3 py-1 font-display text-[18px]`}>
                {EVENTS[e]!.name}
                {world.invasionLeft !== undefined &&
                  ["goblins", "frost-legion", "pirates", "martians"].includes(e) &&
                  `: ${Math.round(world.invasionLeft)}% left`}
              </p>
            ))}
        </div>
        <Foot me={me} lost={status?.parts.me === "off"} off={off} files={files} fresh={map !== undefined && isNewMap(map)} waiting={map === undefined} />
        <div className="absolute bottom-1.5 right-1.5 flex flex-col gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
          <Button label="Closer" off={zoomAt === ZOOMS.length - 1} onClick={() => setZoomAt((z) => Math.min(ZOOMS.length - 1, z + 1))}>
            <path d="M12 4v16M4 12h16" />
          </Button>
          <Button label="Wider" off={zoomAt === 0} onClick={() => setZoomAt((z) => Math.max(0, z - 1))}>
            <path d="M4 12h16" />
          </Button>
          <Button label="Back to me" lit={away !== undefined} onClick={() => setAway(undefined)}>
            <circle cx="12" cy="12" r="6" />
            <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** What matters most right now, in one line at the bottom. */
function Foot({ me, lost, off, files, fresh, waiting }: { me: Me | undefined; lost: boolean; off: boolean; files: boolean; fresh: boolean; waiting: boolean }) {
  let pic: string | undefined;
  let text: string | undefined;
  if (me?.dead) [pic, text] = ["MapDeath", me.respawn ? `You died. Back in ${me.respawn}` : "You died"];
  else if (lost) text = "Your place cannot be read any more: see More";
  else if (off) text = "The map is switched off: see More";
  else if (!files) text = "The game’s folder cannot be read, so there is no map";
  else if (waiting) text = "Drawing your map";
  else if (me?.death) [pic, text] = ["MapDeath", `You died ${wayTo(me, me.death)}`];
  else if (fresh) text = "Explore, and your map grows here";
  if (!text) return null;
  return (
    <p className={`panel ${me?.dead ? "red" : ""} absolute bottom-1.5 left-1.5 mr-[60px] flex items-center gap-2 px-3 py-1.5 text-[17px]`}>
      {pic && <Pic name={pic} size={20} />}
      {text}
    </p>
  );
}

/** Effects on the player, harmful ones first and framed in red. */
function Buffs({ me }: { me: Me | undefined }) {
  if (!me?.buffs.length) return null;
  const list = [...me.buffs].sort((a, b) => Number(b.bad) - Number(a.bad)).slice(0, 6);
  return (
    <div className="absolute left-1.5 top-1.5 flex flex-col gap-1">
      {list.slice(0, 4).map((b) => (
        <span key={b.id} role="img" aria-label={b.name} className="flex items-center gap-1.5 text-[15px]">
          <span className={`rounded shadow-[0_0_0_2px_#0b0c1e] ${b.bad ? "outline outline-2 outline-[#ff6a5c]" : ""}`}>
            <Pic name={`Buff_${b.id}`} size={28}>
              <i className={`h-6 w-6 rounded ${b.bad ? "bg-danger" : "bg-panel"}`} />
            </Pic>
          </span>
          <span className={b.bad ? "text-[#ffb0a4]" : ""}>
            {b.seconds === undefined ? "" : b.seconds >= 60 ? `${Math.floor(b.seconds / 60)}m` : `${b.seconds}s`}
          </span>
        </span>
      ))}
    </div>
  );
}

function Mark({ style, pic, text, bare = false }: { style: CSSProperties; pic: string; text?: string; bare?: boolean }) {
  return (
    <span className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={style}>
      {text && <span className="absolute bottom-full whitespace-nowrap text-[15px]">{text}</span>}
      <Pic name={pic} size={bare ? 24 : 26} style={{ filter: "drop-shadow(0 0 1px #000) drop-shadow(0 2px 3px rgb(0 0 0 / .8))" }}>
        <i className={`h-3.5 w-3.5 rounded-full border-2 border-ground ${bare ? "bg-ink" : "bg-accent"}`} />
      </Pic>
    </span>
  );
}

const You = ({ style }: { style: CSSProperties }) => (
  <span role="img" aria-label="You" className="pointer-events-none absolute grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center" style={style}>
    <i className="ring absolute inset-0 rounded-full border-2 border-accent" />
    <i className="h-4 w-4 rounded-full border-[3px] border-white bg-[#ff9d2e] shadow-[0_0_0_2px_#0b0c1e,0_0_14px_4px_rgb(255_190_80/0.8)]" />
  </span>
);

const Button = ({
  label,
  lit = false,
  off = false,
  onClick,
  children,
}: {
  label: string;
  lit?: boolean;
  off?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    disabled={off}
    onClick={onClick}
    className={`panel ${lit ? "gold" : ""} grid h-11 w-11 place-items-center disabled:opacity-50`}
  >
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6 fill-none stroke-white stroke-[3] [filter:drop-shadow(0_1px_0_#0b0c1e)_drop-shadow(0_0_1px_#0b0c1e)]"
      strokeLinecap="round"
    >
      {children}
    </svg>
  </button>
);
