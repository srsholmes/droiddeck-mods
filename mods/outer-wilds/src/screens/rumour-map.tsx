import { useSize } from "@mods/ui";
import { useMemo, useEffect, useRef, useState, type PointerEvent } from "react";
import { cover, lifted, usePictures } from "../art/pictures.tsx";
import { newest } from "../logic/log.ts";
import { cardBox, edge, glide, hit, kept, NEAR, toScreen, whole, wrap, zoomed, type Point, type View } from "../logic/map.ts";
import { seeded } from "../logic/random.ts";
import { painted, photo, star, vignette } from "../parts/paint.ts";
import type { Entry, Log } from "../protocol.ts";

const TAP = 9;

/** The rumour map on a canvas: photos on strings. It opens on the newest card and stays where a finger leaves it. */
export function RumourMap({ log, onOpen }: { log: Log; onOpen: (id: string) => void }) {
  const find = usePictures();
  const box = useRef<HTMLDivElement>(null);
  const measured = useSize(box);
  const size = useMemo(() => ({ w: measured?.width ?? 0, h: measured?.height ?? 0 }), [measured]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = newest(log.entries);
  const view = useRef<View | null>(null);
  const target = useRef<View | null>(null);
  const frame = useRef(0);
  const fingers = useRef(new Map<number, Point>());
  const walked = useRef(0);
  const [far, setFar] = useState(false);
  const near: View = { x: latest?.x ?? 0, y: latest?.y ?? 0, scale: NEAR };
  const lit = useRef(latest?.id);

  const draw = useRef(() => {});
  draw.current = () => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g || !size.w) return;
    const now = (view.current ??= near);
    const dpr = window.devicePixelRatio || 1;
    const [w, h] = [Math.round(size.w * dpr), Math.round(size.h * dpr)];
    if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size.w, size.h);
    const byId = new Map(log.entries.map((e) => [e.id, e]));
    if (latest) glow(g, toScreen(latest, now, size), cardBox(latest).w * now.scale);
    for (const link of log.links) {
      const [a, b] = [byId.get(link.from), byId.get(link.to)];
      if (a && b) arrow(g, toScreen(edge(a, b), now, size), toScreen(edge(b, a), now, size), now.scale);
    }
    // Small cards last, so none hides under a big one.
    for (const e of [...log.entries].sort((a, b) => b.size - a.size)) {
      const at = toScreen(e, now, size);
      const s = cardBox(e);
      const [cw, ch] = [s.w * now.scale, s.h * now.scale];
      if (at.x + cw < 0 || at.x - cw > size.w || at.y + ch < 0 || at.y - ch > size.h) continue;
      drawCard(g, e, find(e.pic), at, cw, ch, e === latest);
    }
  };
  const redraw = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const to = target.current;
      if (to && view.current) {
        view.current = glide(view.current, to);
        if (view.current === to) target.current = null;
        else redraw();
      }
      draw.current();
    });
  };
  const go = (to: View) => {
    target.current = kept(to, log.entries, size);
    redraw();
  };

  useEffect(() => {
    // A new discovery comes to the middle, unless the player is looking around with a finger.
    if (latest && lit.current !== latest.id) {
      lit.current = latest.id;
      if (!far && fingers.current.size === 0) return go(near);
    }
    redraw();
  });
  useEffect(() => {
    void document.fonts.ready.then(redraw);
    return () => cancelAnimationFrame(frame.current);
  }, []);

  const at = (e: PointerEvent): Point => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: PointerEvent) => {
    canvas.current?.setPointerCapture(e.pointerId);
    if (fingers.current.size === 0) walked.current = 0;
    else walked.current = TAP; // two fingers are never a tap
    fingers.current.set(e.pointerId, at(e));
    target.current = null;
  };
  const move = (e: PointerEvent) => {
    const was = fingers.current.get(e.pointerId);
    if (!was || !view.current) return;
    const is = at(e);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    walked.current += Math.hypot(is.x - was.x, is.y - was.y);
    if (walked.current < TAP) return; // was stays put, so nothing is lost when the drag begins
    fingers.current.set(e.pointerId, is);
    let next = view.current;
    if (other) {
      const by = Math.hypot(is.x - other.x, is.y - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1);
      next = zoomed(next, by, { x: (is.x + other.x) / 2, y: (is.y + other.y) / 2 }, size);
    }
    const share = other ? 2 : 1; // the middle of two fingers moves half as far
    next = { ...next, x: next.x - (is.x - was.x) / next.scale / share, y: next.y + (is.y - was.y) / next.scale / share };
    view.current = kept(next, log.entries, size);
    redraw();
  };
  const up = (e: PointerEvent) => {
    if (!fingers.current.delete(e.pointerId) || walked.current >= TAP || !view.current) return;
    const card = hit(log.entries, at(e), view.current, size);
    if (card) onOpen(card.id);
  };

  return (
    <div ref={box} className="relative h-full">
      <canvas
        ref={canvas}
        aria-label="Rumour map"
        className="melt absolute inset-0 h-full w-full"
        style={{ touchAction: "none" }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
      />
      <button
        type="button"
        onClick={() => {
          setFar(!far);
          go(far ? near : whole(log.entries, size));
        }}
        className="shade-text absolute bottom-1 right-2 flex min-h-touch items-center gap-2 rounded-full bg-[rgb(8_10_20/0.72)] px-4 text-[16px]"
      >
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d={far ? "M7 1v6H1M11 17v-6h6M7 7 1 1M11 11l6 6" : "M1 7V1h6M17 11v6h-6M1 1l6 6M17 17l-6-6"} />
        </svg>
        {far ? "Newest" : "All of it"}
      </button>
    </div>
  );
}

function glow(g: CanvasRenderingContext2D, at: Point, w: number) {
  const r = Math.max(60, w * 1.15);
  const light = g.createRadialGradient(at.x, at.y, r * 0.2, at.x, at.y, r);
  light.addColorStop(0, "rgba(255,140,60,0.75)");
  light.addColorStop(1, "rgba(247,127,53,0)");
  g.fillStyle = light;
  g.fillRect(at.x - r, at.y - r, r * 2, r * 2);
}

function arrow(g: CanvasRenderingContext2D, a: Point, b: Point, scale: number) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const long = Math.hypot(dx, dy);
  if (long < 4) return;
  const bend = Math.min(26, long * 0.13);
  const c = { x: (a.x + b.x) / 2 - (dy / long) * bend, y: (a.y + b.y) / 2 + (dx / long) * bend };
  g.strokeStyle = g.fillStyle = "rgba(226,220,208,0.8)";
  g.lineWidth = Math.max(1, Math.min(2.2, scale * 1.3));
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.quadraticCurveTo(c.x, c.y, b.x, b.y);
  g.stroke();
  const angle = Math.atan2(b.y - c.y, b.x - c.x);
  const head = Math.max(4, Math.min(10, scale * 6));
  g.beginPath();
  g.moveTo(b.x, b.y);
  g.lineTo(b.x - Math.cos(angle - 0.5) * head, b.y - Math.sin(angle - 0.5) * head);
  g.lineTo(b.x - Math.cos(angle + 0.5) * head, b.y - Math.sin(angle + 0.5) * head);
  g.fill();
}

function drawCard(g: CanvasRenderingContext2D, e: Entry, picture: HTMLImageElement | undefined, at: Point, w: number, h: number, latest: boolean) {
  g.save();
  g.translate(at.x, at.y);
  g.rotate((seeded(e.id)() - 0.5) * 0.05);
  const [x, y] = [-w / 2, -h / 2];
  const heard = e.state === "heard";
  const rim = Math.max(1.5, w * 0.03);
  if (w > 40) {
    g.shadowColor = "rgba(0,0,0,0.7)";
    g.shadowBlur = 12;
    g.shadowOffsetY = 4;
  }
  g.fillStyle = heard ? "rgba(13,24,46,0.94)" : e.color;
  g.fillRect(x, y, w, h);
  g.shadowColor = "transparent";
  const readable = w > 84;
  const size = Math.max(13, Math.min(17, w * 0.105));
  g.font = `700 ${size}px "Space Mono", "Noto Sans Mono", "Noto Sans", monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const lines = readable ? wrap(e.name, w - rim * 3, heard ? 3 : 2, (s) => g.measureText(s).width) : [];
  const names = lines.length * size * 1.12 + (readable ? rim * 2 : rim);
  const inner = h - rim - names;
  if (heard) {
    g.strokeStyle = e.color;
    g.lineWidth = Math.max(1.2, rim * 0.7);
    g.setLineDash([Math.max(3, w * 0.045), Math.max(2, w * 0.03)]);
    g.strokeRect(x, y, w, h);
    g.setLineDash([]);
    g.fillStyle = "rgba(226,220,208,0.75)";
    g.font = `700 ${Math.max(9, inner * 0.62)}px "Space Mono", monospace`;
    g.fillText("?", 0, y + rim + inner / 2);
    g.font = `700 ${size}px "Space Mono", "Noto Sans Mono", "Noto Sans", monospace`;
  } else {
    const from = picture ? lifted(picture) : painted(`photo ${e.id}`, 480, 480, (p) => photo(p, 480, 480, e.id));
    g.save();
    g.translate(x + rim, y + rim);
    cover(g, from, 0, 0, w - rim * 2, inner);
    if (readable) vignette(g, w - rim * 2, inner);
    g.restore();
  }
  g.fillStyle = heard ? "#F3EBDD" : ink(e.color);
  lines.forEach((line, i) => g.fillText(line, 0, h / 2 - names + rim * 0.8 + size * 1.12 * (i + 0.5)));
  if (latest) {
    g.strokeStyle = "#FF9133";
    g.lineWidth = Math.max(1.5, w * 0.014);
    g.strokeRect(x - g.lineWidth, y - g.lineWidth, w + g.lineWidth * 2, h + g.lineWidth * 2);
  }
  const mark = Math.max(6, Math.min(13, w * 0.09));
  const badge = (cx: number, paint: () => void) => {
    g.fillStyle = "#0c1222";
    g.beginPath();
    g.arc(cx, y, mark, 0, 7);
    g.fill();
    paint();
  };
  if (e.more)
    badge(x, () => {
      g.fillStyle = "#FF9133";
      star(g, x, y, mark * 0.86);
    });
  if (e.unread)
    badge(-x, () => {
      g.fillStyle = "#9DFCA9";
      g.font = `700 ${mark * 1.7}px "Space Mono", monospace`;
      g.fillText("!", -x, y + mark * 0.08);
    });
  g.restore();
}

/** Dark letters on a light frame, light ones on a dark frame. */
function ink(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return (r! * 299 + g! * 587 + b! * 114) / 1000 > 105 ? "#0c1222" : "#F3EBDD";
}
