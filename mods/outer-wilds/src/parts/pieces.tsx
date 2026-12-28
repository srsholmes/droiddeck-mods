import { Canvas, contain, cover, lifted, usePictures } from "../art/pictures.tsx";
import { painted, photo, planet, vignette } from "./paint.ts";
import type { Entry } from "../protocol.ts";

/** The game's "!" and "*", in its colours. */
export const Unread = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0" role="img" aria-label="Not read in the ship yet">
    <circle cx="10" cy="10" r="10" fill="#101826" />
    <path d="M10 4v7.500M10 14.200v1.800" stroke="#9DFCA9" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
export const More = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0" role="img" aria-label="More to explore">
    <path d="M10 0 12.400 7.600 20 10l-7.600 2.400L10 20l-2.400-7.600L0 10l7.600-2.400Z" fill="#FF9133" />
  </svg>
);

/** The photo of a card in its coloured frame, or a dashed frame with a question mark for a place only heard of. */
export function Photo({ entry, w, h, tilt = 0 }: { entry: Entry; w: number; h: number; tilt?: number }) {
  const find = usePictures();
  if (entry.state === "heard")
    return (
      <span
        className="grid shrink-0 place-items-center border-2 border-dashed bg-[#0d1a30]/85 font-bold text-ink/80"
        style={{ width: w, height: h, borderColor: entry.color, fontSize: h * 0.5 }}
      >
        ?
      </span>
    );
  const own = find(entry.pic);
  const picture = own ? lifted(own) : painted(`photo ${entry.id}`, 480, 480, (g) => photo(g, 480, 480, entry.id));
  return (
    <span
      className="block shrink-0 border-[3px] shadow-[0_4px_14px_rgb(0_0_0/0.65)]"
      style={{ width: w, height: h, borderColor: entry.color, transform: `rotate(${tilt}deg)` }}
    >
      <Canvas
        w={w - 6}
        h={h - 6}
        draw={(g, cw, ch) => {
          cover(g, picture, 0, 0, cw, ch);
          vignette(g, cw, ch);
        }}
      />
    </span>
  );
}

/** A planet lit from the side the sun is on. Grey while it is only heard of, as on the game's planet page. */
export function drawPlanet(
  g: CanvasRenderingContext2D,
  picture: ReturnType<ReturnType<typeof usePictures>>,
  id: string,
  grey: boolean,
  x: number,
  y: number,
  r: number,
  sunAt: number,
) {
  const from = picture ?? painted(`planet ${id}`, 256, 256, (p) => planet(p, 256, id));
  const d = Math.ceil(r * 2 * (window.devicePixelRatio || 1));
  const own = document.createElement("canvas");
  own.width = own.height = d;
  const p = own.getContext("2d");
  if (!p) return;
  if (grey) p.filter = "grayscale(1)";
  contain(p, from, 0, 0, d);
  p.filter = "none";
  p.globalCompositeOperation = "source-atop";
  const [lx, ly] = [d / 2 + Math.cos(sunAt) * d * 0.42, d / 2 + Math.sin(sunAt) * d * 0.42];
  const light = p.createRadialGradient(lx, ly, d * 0.05, lx, ly, d * 0.98);
  light.addColorStop(0, "rgba(255,214,150,0.42)");
  light.addColorStop(0.32, "rgba(255,190,120,0)");
  light.addColorStop(0.58, "rgba(8,10,28,0.28)");
  light.addColorStop(1, "rgba(6,8,22,0.88)");
  p.fillStyle = light;
  p.fillRect(0, 0, d, d);
  g.drawImage(own, x - r, y - r, r * 2, r * 2);
}

export function Globe({ id, pic, grey, size }: { id: string; pic: string | undefined; grey: boolean; size: number }) {
  const picture = usePictures()(pic);
  return <Canvas w={size} h={size} className="shrink-0" draw={(g) => drawPlanet(g, picture, id, grey, size / 2, size / 2, size / 2, -2.4)} />;
}
