import { edge, inView, labelSpot, spread, toMap, toScreen, type View } from "@mods/hollow/map";
import type { Mark } from "@mods/hollow/marks";
import { useTouch } from "@mods/hollow/touch";
import { useMapView } from "@mods/hollow/view";
import { useSize } from "@mods/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePictures, type Picture } from "../art/pictures.tsx";
import type { Kind } from "../logic/finds.ts";
import { QUILL } from "../parts/ornaments.tsx";
import type { MapState } from "../protocol.ts";

interface Props {
  map: MapState;
  zone: string | undefined;
  /** Where the player is, when it may be shown. */
  me: { x: number; y: number } | undefined;
  shade: { x: number; y: number } | undefined;
  /** Missing things to mark, when the player asked for it. */
  spots: { kind: Kind; x: number; y: number }[];
  /** The player's own. */
  marks: readonly Mark[];
  /** A finger was held on the map, or tapped it. unit: a CSS px in map units. Missing: marks cannot be kept. */
  onHold: ((at: Mark) => void) | undefined;
  onTap: ((at: Mark, unit: number) => void) | undefined;
  /** The player moved the map by hand. */
  onMoved: () => void;
  /** The whole map is shown, so the area's big title would be in the way. */
  onWhole: (whole: boolean) => void;
  /** A place to look at instead of the player. A new object goes there again. */
  look: { x: number; y: number } | undefined;
  /** The player wants to be followed again. */
  onBack: () => void;
}

const MARK: Record<Kind, string> = { grub: "#9be28a", shard: "#f3f6ff", vessel: "#8fd0ff" };

/** The kingdom, drawn on a canvas: it follows the player until a finger moves it. */
export function MapView({ map, zone, me, shade, spots, marks, onHold, onTap, onMoved, onWhole, look, onBack }: Props) {
  const find = usePictures();
  const box = useRef<HTMLDivElement>(null);
  const measured = useSize(box);
  const size = useMemo(() => ({ w: measured?.width ?? 0, h: measured?.height ?? 0 }), [measured]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { view, free, whole, step, back, onMove, onPinch } = useMapView({
    rooms: map.rooms,
    size,
    zone,
    me,
    look,
    shown: [map, zone, me, shade, spots, marks, find],
    draw() {
      const el = canvas.current;
      const g = el?.getContext("2d");
      if (!el || !g || !size.w) return;
      const dpr = window.devicePixelRatio || 1;
      if (el.width !== Math.round(size.w * dpr)) el.width = Math.round(size.w * dpr);
      if (el.height !== Math.round(size.h * dpr)) el.height = Math.round(size.h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(g, view.current, size, { map, zone, me, shade, spots, marks, whole }, find);
    },
  });
  useEffect(() => {
    onWhole(whole);
    return () => onWhole(false);
  }, [whole]);

  const [finger, setResting] = useState<{ x: number; y: number }>();
  const at = (x: number, y: number) => toMap(view.current, size, x, y);
  const touch = useTouch({
    // Further out a finger covers a whole area.
    onHold: onHold && !whole ? (x, y) => onHold(at(x, y)) : undefined,
    onTap: (x, y) => !whole && onTap?.(at(x, y), 1 / view.current.scale),
    onHolding: setResting,
    onMove(dx, dy) {
      if (!whole) onMoved(); // the tip that follows is of no use where a mark cannot be left
      onMove(dx, dy);
    },
    onPinch,
  });

  return (
    <div ref={box} data-clip className="absolute inset-0">
      <canvas ref={canvas} role="img" aria-label="Map" className="fade-map h-full w-full touch-none" {...touch} />
      {finger && <Ring {...finger} />}
      <div className="absolute bottom-[52px] right-2 flex flex-col gap-2">
        {(free || look) && (
          <RoundButton
            label="Back to me"
            onClick={() => {
              back();
              onBack();
            }}
          >
            <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
            <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
          </RoundButton>
        )}
        <RoundButton label={whole ? "Closer" : "Further out"} onClick={step}>
          <circle cx="10.500" cy="10.500" r="6.500" />
          <path d={`M15.500 15.500L21 21M7.500 10.500h6${whole ? "M10.500 7.500v6" : ""}`} />
        </RoundButton>
      </div>
    </div>
  );
}

/** Fills around a finger that is about to leave a mark, wide enough to see past a thumb. */
function Ring({ x, y }: { x: number; y: number }) {
  return (
    <svg aria-hidden viewBox="0 0 72 72" className="pointer-events-none absolute h-[72px] w-[72px]" style={{ left: x - 36, top: y - 36 }}>
      <circle cx="36" cy="36" r="34" fill="none" stroke="rgb(255 206 110 / .25)" strokeWidth="3" />
      <circle className="ring" cx="36" cy="36" r="34" fill="none" stroke="#ffce6e" strokeWidth="3" transform="rotate(-90 36 36)" />
    </svg>
  );
}

function RoundButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-12 w-12 place-items-center rounded-full border border-accent/40 bg-ground/75 text-ink"
    >
      <svg aria-hidden viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round">
        {children}
      </svg>
    </button>
  );
}

function paint(
  g: CanvasRenderingContext2D,
  view: View,
  size: { w: number; h: number },
  { map, zone, me, shade, spots, marks, whole }: Pick<Props, "map" | "zone" | "me" | "shade" | "spots" | "marks"> & { whole: boolean },
  find: (name: string) => Picture | undefined,
) {
  g.clearRect(0, 0, size.w, size.h);
  const near = view.scale >= 40;
  const at = (p: { x: number; y: number }) => toScreen(view, size, p.x, p.y);
  if (me && near) {
    const p = at(me);
    const light = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, 120);
    light.addColorStop(0, "rgb(206 222 255 / .34)");
    light.addColorStop(1, "rgb(206 222 255 / 0)");
    g.fillStyle = light;
    g.fillRect(0, 0, size.w, size.h);
  }

  for (const room of map.rooms) {
    if (!inView(view, size, room)) continue;
    const p = at(room);
    const [w, h] = [room.w * view.scale, room.h * view.scale];
    const [x, y] = [p.x - w / 2, p.y - h / 2];
    const picture = find(room.pic);
    // Other areas step back a little, so this one reads first.
    g.globalAlpha = (room.zone === zone || !near ? 1 : 0.62) * (room.full ? 1 : 0.75);
    if (picture) {
      g.drawImage(picture.image, picture.x, picture.y, picture.w, picture.h, x, y, w, h);
      continue;
    }
    g.beginPath();
    g.roundRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), Math.min(8, w / 4, h / 4));
    g.strokeStyle = g.fillStyle = room.color;
    g.lineWidth = near ? 2 : 1;
    if (!room.full) g.setLineDash([4, 4]);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha *= 0.22;
    g.fill();
  }
  g.globalAlpha = 1;

  const icon = (name: string, x: number, y: number, tall: number) => {
    const picture = find(name);
    if (!picture) return false;
    const s = tall / picture.h;
    g.drawImage(picture.image, picture.x, picture.y, picture.w, picture.h, x - (picture.w * s) / 2, y - tall / 2, picture.w * s, tall);
    return true;
  };
  const dot = (x: number, y: number, r: number, fill: string) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.strokeStyle = "#05070f";
    g.lineWidth = 2;
    g.fill();
    g.stroke();
  };

  if (near)
    for (const pin of map.pins) {
      const p = at(pin);
      if (p.x < -20 || p.x > size.w + 20 || p.y < -20 || p.y > size.h + 20) continue;
      if (!icon(`pin:${pin.kind}`, p.x, p.y, view.scale > 60 ? 34 : 26)) letter(g, p.x, p.y, pin.kind);
    }

  for (const spot of spots) {
    const p = at(spot);
    dot(p.x, p.y, near ? 7 : 3.5, MARK[spot.kind]);
  }
  for (const mark of marks) {
    const p = at(mark);
    if (whole) {
      dot(p.x, p.y, 3.5, "#ffce6e");
      continue;
    }
    quill(g, p.x, p.y, find("ui:quill"));
  }

  if (!near) {
    g.font = "600 16px Cinzel, serif";
    g.textAlign = "center";
    const names = map.labels.flatMap((label) => {
      const spot = labelSpot(map.rooms, label.zone);
      if (!spot || !label.name) return [];
      const p = at(spot);
      // The whole kingdom has no room for every name; closer by, this area's name is the title already.
      const wanted = label.zone === zone ? whole : view.scale > 16;
      const seen = p.x > 0 && p.x < size.w && p.y > (whole ? 0 : 60) && p.y < size.h;
      if (!wanted || !seen) return [];
      const w = g.measureText(label.name).width + 8;
      return [{ ...label, x: Math.min(size.w - w / 2, Math.max(w / 2, p.x)), y: p.y, w, h: 18 }];
    });
    for (const label of spread(names, 18)) {
      g.lineWidth = 4;
      g.strokeStyle = "rgb(5 7 15 / .85)";
      g.strokeText(label.name, label.x, label.y - 4);
      g.fillStyle = label.zone === zone ? "#fff" : "#b0bede";
      g.fillText(label.name, label.x, label.y - 4);
    }
  }

  if (shade) {
    const out = edge(view, size, shade.x, shade.y, 46);
    const p = out ?? at(shade);
    if (!icon("ui:shade", p.x, p.y, near ? 36 : 26)) {
      dot(p.x, p.y, 13, "#dfe8ff");
      dot(p.x, p.y, 10, "#05070f");
      g.fillStyle = "#fff";
      for (const eye of [-4, 4]) g.fillRect(p.x + eye - 1.5, p.y - 2, 3, 4);
    }
    if (out) {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(out.angle);
      g.beginPath();
      g.moveTo(30, 0);
      g.lineTo(21, -7);
      g.lineTo(21, 7);
      g.fillStyle = "#fff";
      g.fill();
      g.restore();
    }
  }
  if (me) {
    const p = at(me);
    const light = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34);
    light.addColorStop(0, "rgb(255 255 255 / .85)");
    light.addColorStop(1, "rgb(255 255 255 / 0)");
    g.fillStyle = light;
    g.fillRect(p.x - 34, p.y - 34, 68, 68);
    if (!icon("ui:knight", p.x, p.y, near ? 40 : 28)) dot(p.x, p.y, 8, "#fff");
  }
}

/** A pin whose picture is not there yet: its first letter in a ring. */
function letter(g: CanvasRenderingContext2D, x: number, y: number, kind: string) {
  g.beginPath();
  g.arc(x, y, 11, 0, Math.PI * 2);
  g.fillStyle = "#0b1122";
  g.strokeStyle = "#cedeff";
  g.lineWidth = 1.5;
  g.fill();
  g.stroke();
  g.fillStyle = "#fff";
  g.font = "700 13px Cinzel, serif";
  g.textAlign = "center";
  g.fillText(kind[0]!.toUpperCase(), x, y + 5);
}

/** The player's own mark: a quill with its tip on the spot, in gold light. The game's markers are round, so the shape tells them apart. */
function quill(g: CanvasRenderingContext2D, x: number, y: number, picture: Picture | undefined) {
  const tall = 34;
  g.save();
  g.shadowColor = "#ffc04a";
  g.shadowBlur = 12;
  if (picture) {
    const s = tall / Math.max(picture.w, picture.h);
    // The game's quill points to the lower right.
    g.drawImage(picture.image, picture.x, picture.y, picture.w, picture.h, x - picture.w * s, y - picture.h * s, picture.w * s, picture.h * s);
  } else {
    // Turned the same way.
    g.translate(x + 3, y - tall + 3);
    g.scale(-tall / 24, tall / 24);
    g.fillStyle = "#cfdcff";
    g.fill(new Path2D(QUILL));
  }
  g.restore();
  g.beginPath();
  g.arc(x, y, 3.5, 0, Math.PI * 2);
  g.fillStyle = "#ffd46b";
  g.fill();
}
