import { seeded } from "../logic/random.ts";

// Our own paintings: the night behind every screen, and stand-ins for the game's pictures until the mod has copied them.
type G = CanvasRenderingContext2D;

const cache = new Map<string, HTMLCanvasElement>();

/** A painting made once and kept. */
export function painted(key: string, w: number, h: number, draw: (g: G) => void): HTMLCanvasElement {
  let canvas = cache.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
    const g = canvas.getContext("2d");
    if (g) draw(g);
    if (cache.size > 160) cache.delete(cache.keys().next().value!);
    cache.set(key, canvas);
  }
  return canvas;
}

/** A brush stroke: a long flat blob with a rough edge. */
function stroke(g: G, r: () => number, x: number, y: number, w: number, h: number) {
  const steps = 7;
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 1; i <= steps; i++) g.lineTo(x + (w * i) / steps, y - h * (0.3 + r() * 0.5) * Math.sin((Math.PI * i) / steps));
  for (let i = steps - 1; i >= 0; i--) g.lineTo(x + (w * i) / steps, y + h * (0.3 + r() * 0.5) * Math.sin((Math.PI * i) / steps));
  g.fill();
}

export function star(g: G, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4 - Math.PI / 2;
    const d = i % 2 ? r * 0.28 : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
  g.fill();
}

export function night(g: G, w: number, h: number) {
  const r = seeded("night");
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#080b18");
  sky.addColorStop(0.45, "#121a33");
  sky.addColorStop(0.82, "#2b2540");
  sky.addColorStop(1, "#4a2c33");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // Gouache: broad dry strokes of nearly the same blue.
  for (let i = 0; i < 70; i++) {
    const y = r() * h * 0.95;
    const warm = y / h;
    g.fillStyle = r() < 0.5 ? `rgba(${40 + warm * 60},${58 + warm * 12},${98 - warm * 20},${0.1 + r() * 0.12})` : `rgba(8,10,24,${0.12 + r() * 0.16})`;
    stroke(g, r, -80 + r() * w, y, 120 + r() * w * 0.6, 8 + r() * 26);
  }
  for (let i = 0; i < 130; i++) {
    const [x, y] = [r() * w, r() * h * 0.9];
    // Bright ones only near the edges: in the middle they would shine through the words.
    const near = r() > 0.6 && (x < w * 0.04 || x > w * 0.96);
    g.fillStyle = `rgba(${235 + r() * 20},${225 + r() * 20},${200 + r() * 55},${near ? 0.95 : 0.15 + r() * 0.35})`;
    if (near) star(g, x, y, 3 + r() * 3.5);
    else {
      g.beginPath();
      g.arc(x, y, 0.5 + r() * 0.8, 0, 7);
      g.fill();
    }
  }
  // A wood at the bottom, two rows deep.
  for (const [color, base, high] of [
    ["#142a2c", h - 34, 22],
    ["#0a1319", h - 22, 30],
  ] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, base + Math.sin(x / 57 + base) * 5);
    g.lineTo(w, h);
    g.fill();
    for (let x = -6; x < w; x += 9 + r() * 26) {
      if (x > w * 0.2 && x < w * 0.8 && r() < 0.7) continue;
      const t = high * (0.6 + r() * 0.8);
      for (let k = 0; k < 3; k++) {
        const [top, wide] = [base + 6 - t + k * t * 0.24, t * (0.13 + k * 0.08)];
        g.beginPath();
        g.moveTo(x, top);
        g.lineTo(x + wide, top + t * 0.42);
        g.lineTo(x - wide, top + t * 0.42);
        g.fill();
      }
    }
  }
}

/** Stand-in for a photo from the log: some landscape at night, never a real place. */
export function photo(g: G, w: number, h: number, name: string) {
  const r = seeded(name);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0b0b0c");
  sky.addColorStop(1, "#77777a");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff";
  for (let i = 0; i < 40; i++) {
    g.globalAlpha = 0.2 + r() * 0.6;
    g.fillRect(r() * w, r() * h * 0.6, 1.2, 1.2);
  }
  g.globalAlpha = 1;
  const [mx, my, mr] = [w * (0.2 + r() * 0.6), h * (0.2 + r() * 0.2), h * (0.1 + r() * 0.14)];
  const moon = g.createRadialGradient(mx - mr * 0.4, my - mr * 0.3, mr * 0.1, mx, my, mr);
  moon.addColorStop(0, "#f1f1ee");
  moon.addColorStop(1, "#6d6d6d");
  g.fillStyle = moon;
  g.beginPath();
  g.arc(mx, my, mr, 0, 7);
  g.fill();
  for (let row = 0; row < 3; row++) {
    g.fillStyle = ["#4a4a4d", "#2b2b2d", "#101011"][row]!;
    const base = h * (0.6 + row * 0.13);
    const [a, b] = [r() * 7, 1 + r() * 2];
    const rise = (x: number) => base - Math.abs(Math.sin((x / w) * b * 3 + a)) * h * 0.16;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 24) g.lineTo(x, rise(x));
    g.lineTo(w, h);
    g.fill();
    if (row !== 1) continue;
    const x = w * (0.25 + r() * 0.5);
    const kind = Math.floor(r() * 3);
    const y = rise(x) + 4;
    const s = h * 0.3;
    g.fillStyle = "#080809";
    if (kind === 0) {
      g.fillRect(x - s * 0.05, y - s, s * 0.1, s);
      g.fillRect(x - s * 0.2, y - s, s * 0.4, s * 0.09);
    } else if (kind === 1) {
      g.beginPath();
      g.moveTo(x - s * 0.5, y);
      g.lineTo(x - s * 0.5, y - s * 0.4);
      g.lineTo(x, y - s * 0.8);
      g.lineTo(x + s * 0.5, y - s * 0.4);
      g.lineTo(x + s * 0.5, y);
      g.fill();
      g.fillStyle = "#f4f2e6";
      g.fillRect(x - s * 0.1, y - s * 0.35, s * 0.2, s * 0.2);
    } else
      for (const k of [-0.35, 0, 0.3]) {
        g.beginPath();
        g.moveTo(x + k * s - s * 0.12, y);
        g.lineTo(x + k * s + s * 0.05, y - s * (0.7 + k));
        g.lineTo(x + k * s + s * 0.14, y);
        g.fill();
      }
  }
  vignette(g, w, h);
}

export function vignette(g: G, w: number, h: number) {
  const dark = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.55);
  dark.addColorStop(0, "rgba(0,0,0,0)");
  dark.addColorStop(1, "rgba(0,0,0,0.62)");
  g.fillStyle = dark;
  g.fillRect(0, 0, w, h);
}

const PALETTES = [
  ["#3c6f5a", "#5d9a6f", "#a9cba0"],
  ["#8a4a34", "#c06a3e", "#eab27a"],
  ["#39517f", "#5f82b5", "#b4d0e6"],
  ["#5b5070", "#877a9c", "#c9bfd6"],
  ["#2f6f73", "#4fa39c", "#b7e2d3"],
  ["#75664e", "#a08e6c", "#d8c9a4"],
] as const;

/** Stand-in for a planet: painted bands and a pale rim, coloured by its name. No light on it yet. */
export function planet(g: G, d: number, name: string) {
  const r = seeded(name);
  const [dark, mid, pale] = PALETTES[Math.floor(r() * PALETTES.length)]!;
  g.save();
  g.beginPath();
  g.arc(d / 2, d / 2, d * 0.48, 0, 7);
  g.clip();
  g.fillStyle = mid;
  g.fillRect(0, 0, d, d);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = [dark, pale, mid][i % 3]!;
    g.globalAlpha = 0.55 + r() * 0.4;
    stroke(g, r, -d * 0.2 + r() * d * 0.8, r() * d, d * (0.25 + r() * 0.6), d * (0.04 + r() * 0.1));
  }
  g.restore();
  g.strokeStyle = pale;
  g.lineWidth = d * 0.035;
  g.beginPath();
  g.arc(d / 2, d / 2, d * 0.47, 0, 7);
  g.stroke();
}

export function sun(g: G, d: number) {
  const r = seeded("sun");
  g.save();
  g.beginPath();
  g.arc(d / 2, d / 2, d * 0.48, 0, 7);
  g.clip();
  g.fillStyle = "#e2571f";
  g.fillRect(0, 0, d, d);
  for (const [color, size, n] of [
    ["#f5871f", 0.47, 40],
    ["#fdb52c", 0.41, 40],
    ["#ffe25a", 0.33, 30],
  ] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(d / 2, d / 2, d * size * 0.93, 0, 7);
    g.fill();
    for (let i = 0; i < n; i++) {
      const a = r() * 7;
      g.beginPath();
      g.ellipse(d / 2 + Math.cos(a) * d * size * 0.92, d / 2 + Math.sin(a) * d * size * 0.92, d * 0.07 * (0.5 + r()), d * 0.025, a + 1.57, 0, 7);
      g.fill();
    }
  }
  g.restore();
}

/** Stand-in for the ship: the same kind of little lander, in our own lines. White, to be lit later. */
export function lander(g: G, d: number) {
  const u = d / 100;
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineCap = g.lineJoin = "round";
  const shape = (...p: number[]) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]! * u, p[i + 1]! * u);
    g.closePath();
    g.fill();
  };
  shape(32, 12, 68, 12, 74, 26, 66, 34, 34, 34, 26, 26);
  shape(24, 36, 76, 36, 84, 50, 78, 72, 22, 72, 16, 50);
  shape(4, 38, 14, 44, 14, 60, 4, 66);
  shape(96, 38, 86, 44, 86, 60, 96, 66);
  g.lineWidth = 4 * u;
  g.beginPath();
  g.moveTo(28 * u, 72 * u);
  g.lineTo(14 * u, 92 * u);
  g.moveTo(72 * u, 72 * u);
  g.lineTo(86 * u, 92 * u);
  g.moveTo(50 * u, 72 * u);
  g.lineTo(50 * u, 90 * u);
  for (const x of [14, 50, 86]) {
    g.moveTo((x - 8) * u, 93 * u);
    g.lineTo((x + 8) * u, 93 * u);
  }
  g.stroke();
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(50 * u, 56 * u, 13 * u, 0, 7);
  g.fill();
  g.globalCompositeOperation = "source-over";
}

/** Stand-in for the suit: an outline. */
export function suitOutline(g: G, d: number) {
  const u = d / 100;
  g.strokeStyle = "#fff";
  g.lineWidth = 2.6 * u;
  g.lineJoin = "round";
  g.stroke(
    new Path2D(
      scalePath(
        "M50 6 C38 6 35 14 36 22 C37 27 40 29 40 31 L27 36 L14 58 L20 62 L34 47 L36 60 L33 94 L45 94 L50 66 L55 94 L67 94 L64 60 L66 47 L80 62 L86 58 L73 36 L60 31 C60 29 63 27 64 22 C65 14 62 6 50 6 Z",
        u,
      ),
    ),
  );
  g.stroke(new Path2D(scalePath("M42 14 L58 14 L57 23 L43 23 Z", u)));
}
const scalePath = (d: string, u: number) => d.replace(/-?\d+(\.\d+)?/g, (n) => String(Number(n) * u));
