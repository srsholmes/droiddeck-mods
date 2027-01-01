import type { TopicData } from "@mods/kit";
import { useSize, type Size } from "@mods/ui";
import { memo, useMemo, useRef, useState, type ReactNode } from "react";
import { painting } from "../data/places.ts";
import type { Party } from "../logic/battle.ts";
import {
  comingFrom,
  explored,
  frame,
  freeCorner,
  heading,
  kept,
  markerRoom,
  route,
  shape,
  turned,
  waysTo,
  type Corner,
  type Frame,
  type Point,
  type Shape,
} from "../logic/map.ts";
import { nextPrimer, placeName, primersHere } from "../logic/place.ts";
import { listTreasures, taken, type Treasure } from "../logic/treasure.ts";
import { Painting, Pic, useTables, usePicture } from "../parts/art.tsx";
import { Bar, Panel, Tag } from "../parts/bar.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { useSettings } from "../parts/settings.ts";
import type { protocol } from "../protocol.ts";

type Data<K extends "map" | "here" | "seen" | "chests"> = TopicData<typeof protocol, K> | undefined;
type Mesh = Extract<Data<"map">, { ready: true }>;
type Mark = NonNullable<Data<"here">>["marks"][number];

interface Props {
  room: number;
  area: string | undefined;
  map: Data<"map">;
  here: Data<"here">;
  seen: Data<"seen">;
  chests: Data<"chests">;
  party: Party | undefined;
  story: number;
  broken: boolean;
}

export function MapScreen({ room, area, map, here, seen, chests, party, story, broken }: Props) {
  const tables = useTables();
  const { hints, ahead } = useSettings();
  const { title, part } = placeName(room, area);
  const mesh = map?.ready && map.room === room ? map : undefined;
  /* what was told about another room is not true here */
  const bits = seen?.room === room ? seen.bits : "";
  const marks = here?.room === room ? here.marks : [];
  const found = mesh && chests?.room === room ? chests.list : undefined;
  const fog = useMemo(() => (mesh?.fog ? explored(mesh.fog, bits) : undefined), [mesh, bits]);
  const shown = (p: { x: number; z: number }) => !fog || fog.seen(p.x, p.z);
  const all = listTreasures(found ?? [], tables, shown);
  const treasures = hints ? all : taken(all);
  const items = finds(treasures, hints ? party : undefined, room, ahead, story);
  /* nothing to list: the map gets the space, and one line in a corner says so */
  const note = !hints || items.length || !found ? undefined : found.length ? "Chests show up once you have been near" : "No chests to show";
  return (
    <main className="absolute inset-0 flex flex-col">
      <Painting
        place={painting(room)}
        shade="linear-gradient(#070d24c0 0,#070d2466 22%,#070d2440 60%,#070d24d8 90%)"
        className={mesh ? "brightness-[.66] saturate-110" : "brightness-90"}
      />
      <Bar look="dark" dark={330} className="z-[5] mx-2 mt-2 h-12 shrink-0">
        <h1 className="say min-w-0 truncate pl-3 text-[26px] leading-[30px]">{title}</h1>
        {part && <span className="say ml-auto shrink-0 pl-2 pr-5 text-[17px] portrait:hidden">{part}</span>}
      </Bar>
      {mesh ? (
        <Area key={room} mesh={mesh} marks={marks} fog={fog} treasures={treasures} paint={painting(room)} note={note} hints={hints} />
      ) : (
        <p className="say relative flex-1 p-5 text-[22px] text-muted">
          {broken ? "The map of this area could not be read." : map?.room === room && !map.ready && map.none ? "The game has no map here." : "Loading the map"}
        </p>
      )}
      {!mesh && !hints && <HintsOff className="relative self-start" />}
      {items.length > 0 && <Found items={items} />}
    </main>
  );
}

/** The paths, and what stands on them. */
function Area({
  mesh,
  marks,
  fog,
  treasures,
  paint,
  note,
  hints,
}: {
  mesh: Mesh;
  marks: Mark[];
  fog: ReturnType<typeof explored> | undefined;
  treasures: Treasure[];
  paint: string | undefined;
  note: string | undefined;
  hints: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  const [whole, setWhole] = useState(false);
  const s = useMemo(() => shape(mesh), [mesh]);
  const turn = useMemo(() => turned(mesh.angle), [mesh]);
  const at = (m: { x: number; z: number }) => turn(m.x, m.z);
  const you = marks.find((m) => m.kind === "you");
  const youAt = you && at(you);
  const facing = you?.face === undefined ? undefined : heading(you.face, mesh.angle);
  /* the way is worked out once for each goal; walking only follows it */
  const goals = marks.filter((m) => m.kind === "goal").map(at);
  const goalKey = JSON.stringify(goals);
  const ways = useMemo(() => (JSON.parse(goalKey) as Point[]).map((goal) => ({ goal, ways: waysTo(s, goal) })), [s, goalKey]);
  const way =
    hints &&
    youAt &&
    ways
      .map((w) => route(s, w.ways, youAt, w.goal))
      .filter((l) => l.length)
      .sort((a, b) => length(a) - length(b))[0];
  const f = size && frame(s, size.width - TAB, size.height, 14, youAt, whole);
  const tap = f && (!f.whole || whole);
  const say = hints ? note && { w: note.length * 8 + 14, h: 28 } : { w: 120, h: 44 };
  const corner = say && f && size && freeCorner(s, f, size.width, size.height, say);
  const put = (p: Point): Point => (f ? [p[0] * f.scale + f.x, p[1] * f.scale + f.y] : p);
  const clear = useMemo(() => fog && strips(fog, turn), [fog, turn]);
  return (
    <div ref={box} data-clip className="relative min-h-0 flex-1 overflow-hidden" onClick={() => setWhole(!whole)}>
      {f && size && (
        <>
          <Paths s={s} f={f} clear={clear} paint={paint} />
          {way && <Dots line={way.map(put)} clear={clear} f={f} />}
          {marks.map(
            (m, i) =>
              (m.kind === "save" || m.kind === "exit" || m.kind === "spot") &&
              (!fog || fog.seen(m.x, m.z)) && <Place key={i} mark={m} size={size} put={(x, z) => put(turn(x, z))} />,
          )}
          {treasures.map((t, i) => (
            <Pin key={i} treasure={t} p={put(at(t))} />
          ))}
          {goals.map((g, i) => (
            <Goal key={i} p={put(g)} from={way && ways[i]?.goal === way.at(-1) ? comingFrom(way, g, 40 / f.scale) : undefined} to={g} size={size} />
          ))}
          {youAt && <You p={kept(put(youAt), size.width - TAB, size.height, markerRoom(facing))} turn={facing} who={you?.who} />}
          {tap && <p className="say absolute bottom-1 right-2 text-[16px] text-muted">{whole ? "Tap for closer" : "Tap for all of it"}</p>}
          {note && <p className={`say pointer-events-none absolute text-[16px] text-muted ${CORNER[(!tap && corner) || "bottom left"]}`}>{note}</p>}
          {!hints && <HintsOff className={`absolute ${CORNER[(!tap && corner) || "bottom left"]}`} />}
        </>
      )}
    </div>
  );
}

/** The chosen tab's point reaches this far over the map. */
const TAB = 14;

const CORNER: Record<Corner, string> = {
  "bottom left": "bottom-1 left-2.5",
  "bottom right": "bottom-1 right-4",
  "top left": "left-2.5 top-1",
  "top right": "right-4 top-1",
};

const length = (line: Point[]) => line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1]) : 0), 0);

/** The explored squares as one path in turned field units. */
function strips(fog: ReturnType<typeof explored>, turn: (x: number, z: number) => Point): string {
  return (
    fog
      .strips()
      .map(
        (q) =>
          `M${q
            .map(([x, z]) =>
              turn(x, z)
                .map((n) => n.toFixed(1))
                .join(" "),
            )
            .join("L")}Z`,
      )
      .join("") || "M0 0"
  );
}

const PAD = 40;

/** Glowing glass paths over the area's own painting. Drawn again only when the area, the scale or the fog changes. */
const Paths = memo(
  function Paths({ s, f, clear, paint }: { s: Shape; f: Frame; clear: string | undefined; paint: string | undefined }) {
    const image = usePicture(paint && `place:${paint}`);
    const w = s.box.w * f.scale + 2 * PAD;
    const h = s.box.h * f.scale + 2 * PAD;
    const d = useMemo(() => {
      const p = ([x, y]: Point) => `${((x - s.box.x) * f.scale + PAD).toFixed(1)} ${((y - s.box.y) * f.scale + PAD).toFixed(1)}`;
      return s.triangles.map((t) => `M${t.map(p).join("L")}Z`).join("");
    }, [s, f.scale]);
    return (
      <svg
        width={w}
        height={h}
        className="absolute left-0 top-0 max-w-none will-change-transform"
        style={{ transform: `translate(${s.box.x * f.scale + f.x - PAD}px,${s.box.y * f.scale + f.y - PAD}px)` }}
      >
        <defs>
          <linearGradient id="path" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d9f4ff" />
            <stop offset="1" stopColor="#6fb4f2" />
          </linearGradient>
          <filter id="glow" x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox">
            <feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="wide" />
            <feGaussianBlur in="wide" stdDeviation="9" result="soft" />
            <feFlood floodColor="#58c8ff" floodOpacity=".75" />
            <feComposite in2="soft" operator="in" result="halo" />
            <feFlood floodColor="#0a1c4c" />
            <feComposite in2="wide" operator="in" result="edge" />
            <feMerge>
              <feMergeNode in="halo" />
              <feMergeNode in="edge" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="rim" x="0" y="0" width="100%" height="100%">
            <feMorphology in="SourceAlpha" operator="erode" radius="1.4" result="inner" />
            <feComposite in="SourceAlpha" in2="inner" operator="out" result="ring" />
            <feFlood floodColor="#eafaff" floodOpacity=".95" />
            <feComposite in2="ring" operator="in" result="line" />
            <feGaussianBlur in="inner" stdDeviation="5" result="blur" />
            <feComposite in="SourceAlpha" in2="blur" operator="arithmetic" k2="1" k3="-1.1" result="deep" />
            <feFlood floodColor="#06245e" floodOpacity=".75" />
            <feComposite in2="deep" operator="in" result="shade" />
            <feComposite in="shade" in2="SourceAlpha" operator="in" result="shade" />
            <feMerge>
              <feMergeNode in="shade" />
              <feMergeNode in="line" />
            </feMerge>
          </filter>
          <clipPath id="on-path">
            <path d={d} />
          </clipPath>
          {clear !== undefined && (
            <mask id="explored" maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
              <path d={clear} fill="#fff" transform={`translate(${PAD} ${PAD}) scale(${f.scale}) translate(${-s.box.x} ${-s.box.y})`} />
            </mask>
          )}
        </defs>
        <g mask={clear === undefined ? undefined : "url(#explored)"}>
          <g filter="url(#glow)">
            {/* an invisible frame, so the glow has room on every side */}
            <rect width={w} height={h} fill="none" />
            <path d={d} fill="url(#path)" stroke="url(#path)" strokeWidth="1.6" strokeLinejoin="round" />
          </g>
          {image && (
            <g clipPath="url(#on-path)">
              <image href={image} width={w} height={h} preserveAspectRatio="xMidYMid slice" opacity=".55" style={{ mixBlendMode: "multiply" }} />
            </g>
          )}
          <g filter="url(#rim)">
            <path d={d} fill="#fff" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
          </g>
        </g>
      </svg>
    );
  },
  (a, b) => a.s === b.s && a.clear === b.clear && a.paint === b.paint && a.f.scale === b.f.scale && a.f.x === b.f.x && a.f.y === b.f.y,
);

/** The gold dots to the game's own goal. Where you have not been they are left out. */
function Dots({ line, clear, f }: { line: Point[]; clear: string | undefined; f: Frame }) {
  const d = `M${line.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}`;
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_2px_2px_#000a]">
      {clear !== undefined && (
        <clipPath id="walked">
          <path d={clear} transform={`translate(${f.x} ${f.y}) scale(${f.scale})`} />
        </clipPath>
      )}
      <g clipPath={clear === undefined ? undefined : "url(#walked)"} fill="none" strokeLinecap="round" strokeDasharray="0 11">
        <path d={d} stroke="#2a1700" strokeOpacity=".55" strokeWidth="8" />
        <path d={d} stroke="#ffd768" strokeWidth="5.4" />
      </g>
    </svg>
  );
}

function Spot({ p, size, className = "", children }: { p: Point; size: number; className?: string; children?: ReactNode }) {
  return (
    <div
      className={`pointer-events-none absolute left-0 top-0 ${className}`}
      style={{ width: size, height: size, transform: `translate(${(p[0] - size / 2).toFixed(1)}px,${(p[1] - size / 2).toFixed(1)}px)` }}
    >
      {children}
    </div>
  );
}

function Pin({ treasure, p }: { treasure: Treasure; p: Point }) {
  const { got, icon } = treasure;
  const edge = got ? "#9aa6d8" : "#ffcf5a";
  return (
    <Spot p={p} size={38}>
      <div
        className="grid h-full w-full place-items-center rounded-full border-2 bg-[radial-gradient(circle_at_40%_30%,#35468f,#0b1434)]"
        style={{ borderColor: edge, boxShadow: `0 4px 8px #000b, 0 0 14px ${edge}88` }}
      >
        <Chest icon={icon} className={`h-[29px] ${got ? "opacity-45" : ""}`} />
      </div>
      {got && <Tick className="absolute -bottom-1 -right-1.5" />}
    </Spot>
  );
}

function Tick({ className = "" }: { className?: string }) {
  return (
    <svg width="20" height="20" className={`rounded-full bg-white shadow-[0_2px_4px_#000b] ${className}`}>
      <path d="M5 10.5l3.6 3.6L15 6.8" fill="none" stroke="#16204a" strokeWidth="2.6" />
    </svg>
  );
}

/** The game's picture of what is inside, or a plain chest of our own. */
function Chest({ icon, className = "" }: { icon: number | undefined; className?: string }) {
  const src = usePicture(icon === undefined ? undefined : `icon:${icon}`);
  if (src) return <img src={src} alt="" className={className} />;
  return (
    <svg viewBox="0 0 32 32" className={className}>
      <path d="M4 14q0-8 8-8h8q8 0 8 8z" fill="#ffcf5a" />
      <path d="M4 16h24v10H4z" fill="#d1922f" />
      <path d="M13 13h6v7h-6z" fill="#fff3c4" stroke="#5a3700" />
    </svg>
  );
}

function Place({ mark, size, put }: { mark: Mark; size: Size; put: (x: number, z: number) => Point }) {
  if (mark.kind === "save") {
    const p = put(mark.x, mark.z);
    /* no half words at the edge */
    const room = p[0] > 24 && p[0] < size.width - 24 && p[1] < size.height - 38;
    return (
      <Spot p={p} size={26}>
        <div className="h-full w-full rounded-full border border-white/80 bg-[radial-gradient(circle_at_38%_28%,#fff_0_8%,#57c7ff_40%,#1137a8)] shadow-[0_0_14px_#58c8ff]" />
        {room && <span className="say absolute left-1/2 top-[24px] -translate-x-1/2 text-[16px]">Save</span>}
      </Spot>
    );
  }
  if (mark.kind === "spot")
    return (
      <Spot p={put(mark.x, mark.z)} size={24}>
        <svg viewBox="0 0 24 24" role="img" aria-label="Something to use" fill="none" strokeLinecap="round">
          <path d="M5 5l14 14M19 5L5 19" stroke="#2b0a3a" strokeWidth="8" />
          <path d="M5 5l14 14M19 5L5 19" stroke="#f06be6" strokeWidth="4.4" />
        </svg>
      </Spot>
    );
  const [a, b] = mark.line ? [put(mark.line[0], mark.line[1]), put(mark.line[2], mark.line[3])] : [put(mark.x, mark.z), put(mark.x, mark.z)];
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full">
      <path d={`M${a.join(" ")}L${b.join(" ")}`} stroke="#0a1c4c" strokeWidth="9" strokeLinecap="round" />
      <path d={`M${a.join(" ")}L${b.join(" ")}`} stroke="#8df0b8" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** The game's gold pointer beside the goal, or at the edge when the goal is out of sight. */
function Goal({ p, from, to, size }: { p: Point; from: Point | undefined; to: Point; size: Size }) {
  const inside = p[0] >= 0 && p[1] >= 0 && p[0] <= size.width && p[1] <= size.height;
  const angle = from ? Math.atan2(to[1] - from[1], to[0] - from[0]) : Math.atan2(p[1] - size.height / 2, p[0] - size.width / 2);
  const src = usePicture("pointer");
  return (
    <Spot p={kept(p, size.width - TAB, size.height, [26, 24, 26, 24])} size={46} className="drop-shadow-[0_3px_4px_#000]">
      {src ? (
        <img src={src} alt="" style={{ transform: `rotate(${angle}rad)`, opacity: inside ? 1 : 0.9 }} />
      ) : (
        <svg viewBox="0 0 46 46" style={{ transform: `rotate(${angle}rad)` }}>
          <path d="M4 17h20V8l18 15-18 15v-9H4z" fill="#ffc53d" stroke="#fff1bd" strokeWidth="2" />
        </svg>
      )}
    </Spot>
  );
}

function You({ p, turn, who }: { p: Point; turn: number | undefined; who: number | undefined }) {
  const face = usePicture(who === undefined ? undefined : `face:${who}`);
  return (
    <Spot p={p} size={46} className="transition-transform duration-500 ease-linear motion-reduce:transition-none">
      <div className="absolute inset-0 rotate-45 border-2 border-accent bg-[linear-gradient(135deg,#3d57c4,#101a4a)] shadow-[0_4px_12px_#000c]" />
      {face ? (
        <img src={face} alt="" className="absolute -left-1.5 -top-3.5 w-[58px] max-w-none drop-shadow-[0_4px_5px_#000b]" />
      ) : (
        <span className="say absolute inset-0 grid place-items-center text-[16px]">You</span>
      )}
      {/* above the portrait, or its hair hides which way is up */}
      {turn !== undefined && (
        <svg viewBox="0 0 90 90" className="absolute -left-[22px] -top-[22px] h-[90px] w-[90px] max-w-none" style={{ transform: `rotate(${turn}deg)` }}>
          <path d="M45 0l9 13H36z" fill="#ffcf5a" stroke="#2a1700" strokeWidth="1.5" />
        </svg>
      )}
    </Spot>
  );
}

/** What there is to find here. It never says that is all: about 65 of the game's treasures can't be tracked. */
function finds(treasures: Treasure[], party: Party | undefined, room: number, ahead: boolean, story: number): ReactNode[] {
  const primers = party ? primersHere(party.primers, room) : [];
  const next = party && ahead ? nextPrimer(party.primers, room, story) : undefined;
  return [
    ...treasures.map((t, i) => (
      <div key={i} className="flex items-center gap-2.5">
        <Chest icon={t.icon} className={`h-11 shrink-0 ${t.got ? "opacity-60" : ""}`} />
        <div className={t.got ? "text-muted" : ""}>
          <p className="whitespace-nowrap text-[20px] leading-[24px]">{t.text}</p>
          <p className={`text-[17px] leading-[20px] ${t.got ? "" : "text-accent"}`}>
            {t.some ? "Got this one" : t.got ? "Got it" : t.person ? "Someone has it" : "Not opened"}
          </p>
        </div>
      </div>
    )),
    ...[...primers, ...(next ? [next] : [])].map((p) => (
      <div key={p.numeral} className="flex items-center gap-2.5">
        <Pic name="icon:43" className="h-11 shrink-0" />
        <div>
          <p className="flex items-center gap-2 whitespace-nowrap text-[20px] leading-[24px]">
            {p === next && "Next: "}Primer {p.numeral} <Tag kind="tip" />
          </p>
          <p className="whitespace-nowrap text-[17px] leading-[20px] text-accent">
            {p === next && `${p.area}: `}
            {p.where}
            {p.lost && ", or lost for good"}
          </p>
        </div>
      </div>
    )),
  ];
}

function Found({ items }: { items: ReactNode[] }) {
  return (
    <Panel n={3} className="z-[5] m-1 mt-0 h-16 shrink-0">
      <div className="scroll say flex h-full items-center px-3">
        {items.map((item, i) => (
          <div key={i} className="flex h-full shrink-0 items-center" style={{ minWidth: items.length > 1 ? "42%" : undefined }}>
            {i > 0 && <i className="separator mx-3.5" />}
            {item}
          </div>
        ))}
      </div>
    </Panel>
  );
}
