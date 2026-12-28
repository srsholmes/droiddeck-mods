import { useSize } from "@mods/ui";
import { useMemo, useRef } from "react";
import { Canvas, contain, usePictures, type Picture } from "../art/pictures.tsx";
import { useTopic } from "../companion.ts";
import { Arc, FUEL, HEALTH, OXYGEN } from "../parts/frame.tsx";
import { clock } from "../logic/warnings.ts";
import { lander, painted, suitOutline } from "../parts/paint.ts";
import type { Ship } from "../protocol.ts";
import { useSettings } from "../settings.ts";

/** What to repair before walking out, and what is left in the tanks. */
export function ShipScreen({ ship }: { ship: Ship }) {
  const box = useRef<HTMLDivElement>(null);
  const measured = useSize(box);
  const size = useMemo(() => ({ w: measured?.width ?? 0, h: measured?.height ?? 0 }), [measured]);
  const find = usePictures();
  const suit = useTopic("suit");
  const time = useTopic("clock")?.seconds;
  const settings = useSettings();
  const lost = ship.state === "lost";
  const tall = size.h > size.w;
  const d = tall ? size.w * 0.5 : Math.min(size.h * 0.86, size.w * 0.4);
  return (
    <div ref={box} className={`shade-text relative flex h-full ${tall ? "flex-col" : ""}`}>
      <section className={`relative z-10 flex min-h-0 min-w-0 flex-col pl-4 pt-1 ${tall ? "order-2 flex-1 pr-4" : "w-[37%]"}`}>
        <h1 className="font-display text-[24px]">Ship</h1>
        {lost ? (
          <p className="mt-1 text-[17px]">Broken beyond repair, for now.</p>
        ) : ship.damaged.length === 0 ? (
          <p className="mt-1 text-[17px]">Nothing broken.</p>
        ) : (
          <ul className="fade-list min-h-0 flex-1 pb-5 pt-2 text-[17px]">
            {ship.damaged.map((d, i) => (
              <li key={i} className="pb-2 font-bold leading-tight text-accent">
                <span className="[overflow-wrap:anywhere]">{d.name}</span>
                <span className="mt-1 block h-1.5 w-28 rounded-full bg-accent/25">
                  <i className="block h-full rounded-full bg-accent" style={{ width: `${(d.repaired ?? 0) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        )}
        {!lost && ship.reactor && <p className="pb-1 text-[16px] font-bold leading-tight text-accent">Leave it before the reactor goes.</p>}
        {!lost && ship.noPower && <p className="pb-1 text-[16px] leading-tight">No power.</p>}
      </section>
      <section style={tall ? { height: d } : undefined} className={`relative ${tall ? "order-1 flex-none" : "flex-1"}`}>
        {size.w > 0 && (
          <Canvas
            w={d * 1.9}
            h={d * 1.12}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            draw={(g, w, h) => paintShip(g, w, h, find("ui:ship") ?? painted("lander", 512, 512, (p) => lander(p, 512)), lost ? {} : ship, lost)}
          />
        )}
      </section>
      <section
        className={`relative z-10 flex shrink-0 gap-1 pr-4 pt-1 text-[16px] ${tall ? "order-3 items-center justify-between pb-1 pl-4" : "w-[25%] flex-col pl-3"}`}
      >
        {!lost && <Tanks title="Its tanks" oxygen={ship.oxygen} fuel={ship.fuel} />}
        {!tall && size.w > 0 && (
          <Canvas
            w={76}
            h={Math.max(0, Math.min(86, size.h - 230))}
            className="opacity-90"
            draw={(g, w, h) => {
              const own = find("ui:suit");
              // The game's drawing has a wide empty edge.
              if (own)
                g.drawImage(
                  own,
                  own.naturalWidth * 0.2,
                  own.naturalHeight * 0.17,
                  own.naturalWidth * 0.6,
                  own.naturalHeight * 0.71,
                  (w - h * 0.88) / 2,
                  0,
                  h * 0.88,
                  h,
                );
              else
                contain(
                  g,
                  painted("suit", 256, 256, (p) => suitOutline(p, 256)),
                  (w - h) / 2,
                  0,
                  h,
                );
            }}
          />
        )}
        {suit && <Tanks title={suit.wearing ? "Your suit" : "Suit off"} oxygen={suit.oxygen} fuel={suit.fuel} health={suit.health} />}
      </section>
      {settings.clock && time !== undefined && (
        <p className={`absolute text-[17px] ${tall ? "right-4 top-1" : "bottom-1 left-4"}`}>
          Awake for <b>{clock(time)}</b>
        </p>
      )}
    </div>
  );
}

function Tanks({ title, oxygen, fuel, health }: { title: string; oxygen: number | undefined; fuel: number | undefined; health?: number | undefined }) {
  const rows = [
    ["Oxygen", oxygen, OXYGEN],
    ["Fuel", fuel, FUEL],
    ["Health", health, HEALTH],
  ] as const;
  return (
    <div>
      <h2 className="font-display text-[19px]">{title}</h2>
      {rows.map(
        ([name, value, color]) =>
          value !== undefined && (
            <p key={name} className="flex items-center gap-2" style={{ color }}>
              <Arc value={value} color={color} size={22} />
              {name}
            </p>
          ),
      )}
    </div>
  );
}

/** The game's own ship sign, standing on the ground at night: lit by a fire from the right, with a lamp behind its window. */
function paintShip(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  sign: Picture,
  tanks: { oxygen?: number | undefined; fuel?: number | undefined },
  lost: boolean,
) {
  const d = (h / 1.12) * 0.88;
  const [x, y] = [(w - d) / 2, (h - d) / 2];
  // Its light ends inside the canvas.
  const fire = { x: x + d * 0.72, y: h * 0.55 };
  const reach = Math.min(w - fire.x, fire.y);
  const glow = g.createRadialGradient(fire.x, fire.y, 4, fire.x, fire.y, reach);
  glow.addColorStop(0, lost ? "rgba(150,110,120,0.45)" : "rgba(255,150,70,0.8)");
  glow.addColorStop(1, "rgba(247,127,53,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#1d1a28";
  g.beginPath();
  g.ellipse(w / 2, y + d * 0.985, d * 0.72, d * 0.06, 0, 0, 7);
  g.fill();

  const lamp = g.createRadialGradient(w / 2, y + d * 0.565, 2, w / 2, y + d * 0.565, d * 0.18);
  lamp.addColorStop(0, lost ? "#2c3045" : "#fff2c0");
  lamp.addColorStop(1, lost ? "#1a1d2e" : "#f59b35");
  g.fillStyle = lamp;
  g.beginPath();
  g.arc(w / 2, y + d * 0.565, d * 0.16, 0, 7);
  g.fill();

  const px = Math.round(d * 2.5);
  const own = document.createElement("canvas");
  own.width = own.height = px;
  const p = own.getContext("2d");
  if (!p) return;
  contain(p, sign, 0, 0, px);
  p.globalCompositeOperation = "source-in";
  const wood = p.createLinearGradient(0, px * 0.2, px, px * 0.75);
  if (lost) {
    wood.addColorStop(0, "#23263a");
    wood.addColorStop(1, "#5a5060");
  } else {
    wood.addColorStop(0, "#3a2b3a");
    wood.addColorStop(0.45, "#8f5238");
    wood.addColorStop(0.8, "#e08a48");
    wood.addColorStop(1, "#ffc98c");
  }
  p.fillStyle = wood;
  p.fillRect(0, 0, px, px);
  p.globalCompositeOperation = "source-atop";
  // Planks and seams.
  p.strokeStyle = "rgba(30,16,22,0.35)";
  p.lineWidth = px * 0.006;
  for (let i = 1; i < 14; i++) {
    p.beginPath();
    p.moveTo((px * i) / 14, 0);
    p.quadraticCurveTo((px * i) / 14 + (i - 7) * px * 0.012, px * 0.5, (px * i) / 14, px);
    p.stroke();
  }
  const under = p.createLinearGradient(0, px * 0.3, 0, px);
  under.addColorStop(0, "rgba(10,12,30,0)");
  under.addColorStop(1, "rgba(10,12,30,0.4)");
  p.fillStyle = under;
  p.fillRect(0, 0, px, px);
  g.shadowColor = "rgba(0,0,0,0.6)";
  g.shadowBlur = 14;
  g.drawImage(own, x, y, d, d);
  g.shadowColor = "transparent";

  // The tanks around the hull, like the gauges in the helmet.
  g.lineCap = "butt";
  const arc = (value: number | undefined, color: string, r: number) => {
    if (value === undefined) return;
    const [low, high] = [Math.PI * 0.8, Math.PI * 1.32];
    g.lineWidth = 7;
    g.strokeStyle = color;
    g.globalAlpha = 0.25;
    g.beginPath();
    g.arc(w / 2, h / 2, r, low, high);
    g.stroke();
    g.globalAlpha = 1;
    g.beginPath();
    g.arc(w / 2, h / 2, r, low, low + (high - low) * value);
    g.stroke();
  };
  arc(tanks.oxygen, OXYGEN, d * 0.655);
  arc(tanks.fuel, FUEL, d * 0.6);
}
