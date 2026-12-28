import { useSize } from "@mods/ui";
import { useMemo, useRef, type MouseEvent } from "react";
import { Canvas, contain, usePictures } from "../art/pictures.tsx";
import { labels, layout, named, SUN, wanderers } from "../logic/sky.ts";
import { lander, painted, sun as paintSun } from "../parts/paint.ts";
import type { Log, Sky } from "../protocol.ts";
import { drawPlanet } from "../parts/pieces.tsx";

const FONT = `20px "Federo", "Noto Sans", sans-serif`;
let ruler: CanvasRenderingContext2D | null | undefined;
const width = (text: string) => {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return text.length * 10;
  ruler.font = FONT;
  return ruler.measureText(text).width;
};

/** Where the planets the log knows are right now. Tap one for its cards. */
export function SkyScreen({ sky: sent, log, onPlanet }: { sky: Sky; log: Log; onPlanet: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const measured = useSize(box);
  const size = useMemo(() => ({ w: measured?.width ?? 0, h: measured?.height ?? 0 }), [measured]);
  const find = usePictures();
  const sky = useMemo(() => named(sent, log), [sent, log]);
  const seen = useRef(new Map<string, [number, number]>());
  const scene = useMemo(() => layout(sky, size, wanderers(seen.current, sky)), [sky, size]);
  const name = (id: string) => log.bodies.find((b) => b.id === id)?.name ?? "";
  const tap = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const near = scene.globes.map((g) => ({ g, d: Math.hypot(g.x - (e.clientX - r.left), g.y - (e.clientY - r.top)) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 34) onPlanet(near.g.id);
  };

  const draw = (g: CanvasRenderingContext2D, w: number, h: number) => {
    const { sun } = scene;
    const light = g.createRadialGradient(sun.x, sun.y, SUN * 0.8, sun.x, sun.y, w * 0.48);
    light.addColorStop(0, "rgba(255,150,60,0.85)");
    light.addColorStop(0.3, "rgba(220,95,45,0.38)");
    light.addColorStop(1, "rgba(120,50,60,0)");
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(243,222,190,0.42)";
    g.lineWidth = 1.4;
    for (const o of scene.orbits) {
      g.beginPath();
      g.ellipse(sun.x, sun.y, o.rx, o.ry, 0, 0, 7);
      g.stroke();
    }
    contain(g, find("ui:sun") ?? painted("sun", 256, 256, (p) => paintSun(p, 256)), sun.x - SUN, sun.y - SUN, SUN * 2);
    // The further down, the nearer to us.
    for (const globe of [...scene.globes].sort((a, b) => a.y - b.y)) {
      const body = log.bodies.find((b) => b.id === globe.id);
      drawPlanet(g, find(body?.pic), globe.id, body?.state === "heard", globe.x, globe.y, globe.r, Math.atan2(sun.y - globe.y, sun.x - globe.x));
    }
    g.lineWidth = 2.4;
    const marks = [scene.me, scene.ship].filter((p) => p !== undefined);
    if (scene.ship) {
      const { x, y } = scene.ship;
      disc(g, x, y, 12, "#0c1222", "#F3EBDD");
      contain(g, find("ui:ship") ?? painted("lander", 128, 128, (p) => lander(p, 128)), x - 8, y - 8, 16);
    }
    if (scene.me) {
      disc(g, scene.me.x, scene.me.y, 9, "#FF9133", "#0c1222");
      g.fillStyle = "#0c1222";
      g.beginPath();
      g.arc(scene.me.x, scene.me.y, 3, 0, 7);
      g.fill();
    }
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 4;
    g.strokeStyle = "rgba(8,10,22,0.85)";
    const write = (text: string, x: number, y: number, align: CanvasTextAlign, color: string) => {
      g.textAlign = align;
      g.strokeText(text, x, y);
      g.fillStyle = color;
      g.fillText(text, x, y);
    };
    g.font = FONT;
    const widths = Object.fromEntries(scene.globes.map((o) => [o.id, width(name(o.id))]));
    for (const l of labels(scene.globes, widths, { w, h }, marks)) write(name(l.id), l.x, l.y, l.align, "#F3EBDD");
  };

  return (
    <div ref={box} className="relative h-full" onClick={tap} data-clip>
      {size.w > 0 && <Canvas w={size.w} h={size.h} className="melt absolute inset-0" draw={draw} />}
      <p className="shade-text absolute left-4 top-1 font-display text-[24px]">Planets now</p>
      <p className="shade-text absolute bottom-1 left-4 flex items-center gap-4 text-[16px]">
        {scene.me ? (
          <span className="flex items-center gap-2 font-bold text-accent">
            <i className="h-3.5 w-3.5 rounded-full border-[4px] border-accent bg-ground" />
            {scene.together ? "You, at your ship" : "You"}
          </span>
        ) : (
          <span className="text-muted">You are not on the map</span>
        )}
      </p>
      <span className="sr-only">{log.bodies.map((b) => b.name).join(", ")}</span>
    </div>
  );
}

function disc(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, line: string) {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = line;
  g.stroke();
}
