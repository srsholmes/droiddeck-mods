import { useEffect, useRef, useState, type PointerEvent } from "react";
import { usePictures, type Picture } from "../art.tsx";
import type { Kind } from "../logic/finds.ts";
import { dragged, edge, glide, inView, kept, labelSpot, resting, scales, spread, toScreen, whole as fitted, type View } from "../logic/map.ts";
import type { MapState } from "../protocol.ts";
import { useSize } from "../use-size.ts";

interface Props {
  map: MapState;
  zone: string | undefined;
  /** Where the player is, when it may be shown. */
  me: { x: number; y: number } | undefined;
  shade: { x: number; y: number } | undefined;
  /** Missing things to mark, when the player asked for it. */
  spots: { kind: Kind; x: number; y: number }[];
  /** The whole map is shown, so the area's big title would be in the way. */
  onWhole: (whole: boolean) => void;
}

const MARK: Record<Kind, string> = { grub: "#9be28a", shard: "#f3f6ff", vessel: "#8fd0ff" };

/** The kingdom, drawn on a canvas: it follows the player until a finger moves it. */
export function MapView({ map, zone, me, shade, spots, onWhole }: Props) {
  const find = usePictures();
  const [box, size] = useSize<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [step, setStep] = useState(0);
  const [free, setFree] = useState(false);
  const steps = scales(map.rooms, size);
  const far = step >= steps.length - 1;
  const all = far ? fitted(map.rooms, size) : undefined;
  const scale = steps[step] ?? steps.at(-1)!;
  const home = all ?? me ?? resting(map.rooms, zone) ?? { x: 0, y: 0 };
  useEffect(() => {
    onWhole(far);
    return () => onWhole(false);
  }, [far]);
  const view = useRef<View>({ ...home, scale });
  const finger = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const draw = useRef(() => {});

  draw.current = () => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g || !size.w) return;
    const dpr = window.devicePixelRatio || 1;
    if (el.width !== Math.round(size.w * dpr)) el.width = Math.round(size.w * dpr);
    if (el.height !== Math.round(size.h * dpr)) el.height = Math.round(size.h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(g, { ...view.current, scale }, size, { map, zone, me, shade, spots, whole: far }, find);
  };

  // Follow: glide to the player, then rest. Nothing runs while nothing moves.
  useEffect(() => {
    let frame = 0;
    let before = performance.now();
    const tick = (now: number) => {
      if (!free) {
        const next = glide(view.current, home, now - before);
        view.current = { x: next.x, y: next.y, scale };
        before = now;
        if (!next.there) frame = requestAnimationFrame(tick);
      }
      draw.current();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [home.x, home.y, free, scale, size, map, zone, shade, spots, find, me]);

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (finger.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    if (!f.moved && Math.hypot(dx, dy) < 8) return;
    finger.current = { ...f, x: e.clientX, y: e.clientY, moved: true };
    view.current = kept(dragged({ ...view.current, scale }, dx, dy), map.rooms);
    if (free) requestAnimationFrame(() => draw.current());
    else setFree(true);
  };
  const up = () => void (finger.current = null);

  return (
    <div ref={box} data-clip className="absolute inset-0">
      <canvas
        ref={canvas}
        role="img"
        aria-label="Map"
        className="fade-map h-full w-full touch-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <div className="absolute bottom-9 right-2 flex flex-col gap-2">
        {free && (
          <RoundButton label="Back to me" onClick={() => setFree(false)}>
            <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
            <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
          </RoundButton>
        )}
        <RoundButton label={far ? "Closer" : "Further out"} onClick={() => setStep(far ? 0 : step + 1)}>
          <circle cx="10.500" cy="10.500" r="6.500" />
          <path d={`M15.500 15.500L21 21M7.500 10.500h6${far ? "M10.500 7.500v6" : ""}`} />
        </RoundButton>
      </div>
    </div>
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
  { map, zone, me, shade, spots, whole }: Omit<Props, "onWhole"> & { whole: boolean },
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
      return wanted && seen ? [{ ...label, ...p, w: g.measureText(label.name).width + 8, h: 18 }] : [];
    });
    for (const label of spread(names)) {
      const p = { x: Math.min(size.w - label.w / 2, Math.max(label.w / 2, label.x)), y: Math.max(18, label.y) };
      g.lineWidth = 4;
      g.strokeStyle = "rgb(5 7 15 / .85)";
      g.strokeText(label.name, p.x, p.y - 4);
      g.fillStyle = label.zone === zone ? "#fff" : "#b0bede";
      g.fillText(label.name, p.x, p.y - 4);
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
