/** The scenes behind the pages: a landscape for each chapter, drawn here and not taken from the game. */
type Rgb = readonly [number, number, number];
interface Mood {
  sky: readonly [Rgb, Rgb, Rgb];
  /** The nearest ground; what is far away takes on the colour of the sky. */
  ground: Rgb;
  light: Rgb;
  /** Where the light stands, in parts of the width and height. */
  at: readonly [number, number];
  shape: "pines" | "blocks" | "mounds" | "crags" | "towers" | "teeth" | "puffs";
}

const LIGHT: readonly Mood[] = [
  { sky: [[46, 78, 74], [132, 150, 92], [236, 205, 122]], ground: [20, 33, 25], light: [255, 233, 160], at: [0.72, 0.3], shape: "pines" }, // prettier-ignore
  { sky: [[52, 44, 58], [128, 84, 82], [219, 160, 128]], ground: [34, 22, 28], light: [255, 214, 184], at: [0.25, 0.28], shape: "blocks" }, // prettier-ignore
  { sky: [[44, 62, 82], [112, 138, 152], [222, 222, 204]], ground: [27, 36, 46], light: [250, 248, 226], at: [0.6, 0.24], shape: "mounds" }, // prettier-ignore
  { sky: [[42, 14, 16], [138, 40, 22], [250, 138, 46]], ground: [28, 9, 10], light: [255, 176, 72], at: [0.5, 0.72], shape: "crags" }, // prettier-ignore
  { sky: [[62, 52, 44], [160, 122, 78], [240, 198, 128]], ground: [37, 28, 22], light: [255, 226, 164], at: [0.32, 0.34], shape: "towers" }, // prettier-ignore
  { sky: [[22, 24, 32], [66, 70, 84], [156, 150, 146]], ground: [13, 14, 19], light: [226, 220, 210], at: [0.5, 0.36], shape: "teeth" }, // prettier-ignore
  { sky: [[116, 84, 140], [212, 134, 168], [255, 214, 198]], ground: [70, 38, 78], light: [255, 238, 214], at: [0.68, 0.3], shape: "puffs" }, // prettier-ignore
];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * t) as unknown as Rgb;
const css = (c: Rgb, alpha = 1) => `rgb(${c.map(Math.round).join(" ")} / ${alpha})`;
/** The dark world: the same land at night, under a red moon. */
const night = (m: Mood): Mood => ({
  ...m,
  sky: [mix(m.sky[0], [8, 7, 16], 0.82), mix(m.sky[1], [34, 14, 30], 0.78), mix(m.sky[2], [122, 34, 38], 0.74)],
  ground: mix(m.ground, [5, 4, 9], 0.75),
  light: [255, 116, 88],
});

/** The same numbers every time, so that a scene does not change when it is drawn again. */
function dice(seed: number) {
  let s = seed * 7919 + 17;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/** Whether the land stands upright, so that the brush goes down it and not along it. */
const shape = (m: Mood) => m.shape !== "mounds" && m.shape !== "puffs";

/** Draws a chapter's land over the whole canvas. */
export function paint(ctx: CanvasRenderingContext2D, w: number, h: number, chapter: number, dark: boolean): void {
  const day = LIGHT[chapter - 1] ?? LIGHT[5]!;
  const mood = dark ? night(day) : day;
  const roll = dice(chapter);
  const [x, y] = [mood.at[0] * w, mood.at[1] * h];
  const reach = Math.max(w, h);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, css(mood.sky[0]));
  sky.addColorStop(0.45, css(mood.sky[1]));
  sky.addColorStop(0.85, css(mood.sky[2]));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const spot = (cx: number, cy: number, r: number, colour: Rgb, alpha: number) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, css(colour, alpha));
    g.addColorStop(0.4, css(colour, alpha * 0.42));
    g.addColorStop(1, css(colour, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  spot(x, y, reach * 0.62, mood.light, 0.75);
  // brushed clouds, lit from the side where the light stands
  for (let i = 0; i < 46; i++) {
    const [cx, cy, r] = [roll() * w, roll() * h * 0.62, (0.05 + roll() * 0.13) * reach];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(2.6, 0.42);
    const near = Math.max(0, 1 - Math.hypot(cx - x, cy - y) / (reach * 0.6));
    spot(0, 0, r, i % 3 ? mix(mood.sky[0], mood.sky[1], roll()) : mix(mood.sky[2], mood.light, near), 0.1 + near * 0.16);
    ctx.restore();
  }
  if (dark) {
    const r = h * 0.085;
    ctx.fillStyle = css(mix(mood.light, [255, 226, 206], 0.35));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 7; i++) spot(x + (roll() - 0.5) * r * 1.3, y + (roll() - 0.5) * r * 1.3, r * (0.2 + roll() * 0.3), [140, 40, 40], 0.35);
  }

  const LAYERS = 4;
  for (let layer = 0; layer < LAYERS; layer++) {
    const near = (layer + 1) / LAYERS;
    const foot = h * (0.5 + 0.13 * layer);
    const colour = mix(mix(mood.sky[2], mood.sky[1], 0.55), mood.ground, 0.3 + 0.7 * near);
    const lit = mix(colour, mood.light, 0.34 - 0.2 * near);
    const land = ctx.createLinearGradient(0, foot - h * 0.36, 0, h);
    land.addColorStop(0, css(lit));
    land.addColorStop(0.55, css(colour));
    land.addColorStop(1, css(mix(colour, mood.ground, 0.6)));
    ctx.fillStyle = land;
    ctx.beginPath();
    ctx.moveTo(-10, h + 10);
    outline(ctx, mood.shape, w, h, foot, 0.45 + 0.55 * near, roll);
    ctx.lineTo(w + 10, h + 10);
    ctx.closePath();
    if (mood.shape === "pines" || mood.shape === "teeth") stand(ctx, mood.shape, w, h, foot, 0.45 + 0.55 * near, roll);
    ctx.fill();
    // light on the edges that face it, then the haze between this row and the next
    ctx.save();
    ctx.clip();
    spot(x, Math.max(y, foot - h * 0.2), reach * 0.4, mood.light, 0.26 * (1 - near * 0.7));
    // strokes of a dry brush, lighter towards the light
    ctx.lineCap = "round";
    for (let i = 0; i < 420; i++) {
      const [sx, sy] = [roll() * w, foot - h * 0.4 * near + roll() * (h - foot + h * 0.4 * near)];
      const facing = Math.max(0, 1 - Math.hypot(sx - x, sy - y) / (reach * 0.7));
      const long = (0.012 + roll() * 0.05) * h * near;
      ctx.strokeStyle = roll() < 0.35 + facing * 0.4 ? css(mix(colour, mood.light, 0.5), 0.05 + facing * 0.14) : css(mood.ground, 0.16);
      ctx.lineWidth = (0.002 + roll() * 0.007) * h;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        sx + (roll() - 0.5) * long,
        sy + long * 0.5,
        sx + (roll() - 0.3) * long * (shape(mood) ? 0.5 : 2.4),
        sy + long * (shape(mood) ? 1 : 0.4),
      );
      ctx.stroke();
    }
    ctx.restore();
    if (layer < LAYERS - 1) {
      const haze = ctx.createLinearGradient(0, foot - h * 0.12, 0, foot + h * 0.2);
      haze.addColorStop(0, css(mood.sky[2], 0));
      haze.addColorStop(1, css(mix(mood.sky[2], mood.light, 0.2), dark ? 0.12 : 0.22));
      ctx.fillStyle = haze;
      ctx.fillRect(0, foot - h * 0.12, w, h);
    }
  }

  // shafts of light
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (0.12 + 0.76 * roll());
    const [half, far] = [0.02 + roll() * 0.035, reach * 1.1];
    const g = ctx.createRadialGradient(x, y, 0, x, y, far);
    g.addColorStop(0, css(mood.light, dark ? 0.09 : 0.17));
    g.addColorStop(0.8, css(mood.light, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle - half) * far, y + Math.sin(angle - half) * far);
    ctx.lineTo(x + Math.cos(angle + half) * far, y + Math.sin(angle + half) * far);
    ctx.fill();
  }
  ctx.restore();

  // dust in the air, and the tooth of the paper
  for (let i = 0; i < 60; i++) spot(roll() * w, roll() * h, (0.002 + roll() * 0.005) * reach, mood.light, 0.35 * roll());
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = roll() > 0.5 ? "rgb(255 255 255 / 0.035)" : "rgb(0 0 0 / 0.06)";
    ctx.fillRect(roll() * w, roll() * h, 1 + roll() * 3, 1 + roll() * 1.5);
  }
}

/** The skyline of one row, from left to right. `size` is 1 for the nearest. */
function outline(ctx: CanvasRenderingContext2D, shape: Mood["shape"], w: number, h: number, foot: number, size: number, roll: () => number): void {
  const unit = h * size;
  let x = -unit * 0.1 * roll() - 10;
  ctx.lineTo(x, foot);
  while (x < w + 10) {
    if (shape === "pines") {
      x += unit * (0.05 + roll() * 0.08);
      ctx.lineTo(x, foot + unit * 0.03 * (roll() - 0.5));
    } else if (shape === "blocks") {
      const [tall, wide] = [unit * (0.12 + roll() * 0.28), unit * (0.12 + roll() * 0.14)];
      ctx.lineTo(x, foot - tall);
      const chimney = x + wide * (0.2 + roll() * 0.4);
      ctx.lineTo(chimney, foot - tall - unit * 0.012);
      ctx.lineTo(chimney, foot - tall - unit * 0.07);
      ctx.lineTo(chimney + wide * 0.12, foot - tall - unit * 0.07);
      ctx.lineTo(chimney + wide * 0.12, foot - tall);
      x += wide;
      ctx.lineTo(x, foot - tall + unit * 0.01);
      ctx.lineTo(x, foot);
      x += unit * 0.03 * roll();
    } else if (shape === "mounds" || shape === "puffs") {
      const wide = unit * (shape === "mounds" ? 0.34 + roll() * 0.3 : 0.14 + roll() * 0.16);
      const tall = shape === "mounds" ? wide * (0.4 + roll() * 0.25) : wide * (0.7 + roll() * 0.5);
      if (shape === "mounds") {
        ctx.quadraticCurveTo(x + wide * 0.32, foot - tall * 0.35, x + wide * 0.48, foot - tall);
        ctx.quadraticCurveTo(x + wide * 0.68, foot - tall * 0.3, x + wide, foot);
      } else ctx.bezierCurveTo(x - wide * 0.14, foot - tall, x + wide * 1.14, foot - tall, x + wide, foot);
      x += wide * (shape === "mounds" ? 0.9 : 0.84);
      ctx.lineTo(x, foot);
    } else if (shape === "teeth") {
      x += unit * (0.08 + roll() * 0.1);
      ctx.lineTo(x, foot + unit * 0.05 * (roll() - 0.5));
    } else if (shape === "crags") {
      const [wide, tall, lean] = [unit * (0.14 + roll() * 0.2), unit * (0.08 + roll() * 0.26), 0.25 + roll() * 0.5];
      ctx.lineTo(x + wide * lean * 0.6, foot - tall * 0.52);
      ctx.lineTo(x + wide * lean, foot - tall);
      ctx.lineTo(x + wide * (lean + 0.1), foot - tall * 0.62);
      x += wide * 0.86;
      ctx.lineTo(x, foot - tall * (0.3 + roll() * 0.14));
    } else {
      const [tall, wide] = [unit * (0.12 + roll() * 0.4), unit * (0.09 + roll() * 0.1)];
      ctx.lineTo(x, foot - tall * (0.7 + roll() * 0.3));
      ctx.lineTo(x + wide * 0.3, foot - tall * (0.8 + roll() * 0.2));
      ctx.lineTo(x + wide * 0.42, foot - tall * (0.55 + roll() * 0.2));
      ctx.lineTo(x + wide * 0.7, foot - tall * (0.7 + roll() * 0.3));
      ctx.lineTo(x + wide, foot - tall * 0.6);
      x += wide;
      ctx.lineTo(x, foot - tall * 0.3);
      x += unit * 0.03 * roll();
    }
  }
}

/** What stands on the ground of a row: trees in tiers, or thorns. Drawn the same way round as the ground, so that they add to it. */
function stand(ctx: CanvasRenderingContext2D, shape: "pines" | "teeth", w: number, h: number, foot: number, size: number, roll: () => number): void {
  const unit = h * size;
  for (let x = -unit * 0.1; x < w + unit * 0.1; x += unit * (0.035 + roll() * 0.07)) {
    const base = foot + unit * 0.05;
    if (shape === "teeth") {
      const [tall, half, lean] = [unit * (0.1 + roll() * roll() * 0.42), unit * (0.02 + roll() * 0.03), unit * (roll() - 0.5) * 0.08];
      ctx.moveTo(x - half, base);
      ctx.quadraticCurveTo(x - half * 0.3, base - tall * 0.5, x + lean, base - tall);
      ctx.quadraticCurveTo(x + half * 0.5, base - tall * 0.5, x + half, base);
      ctx.closePath();
      continue;
    }
    const [tall, half] = [unit * (0.16 + roll() * 0.26), unit * (0.035 + roll() * 0.025)];
    const tiers = 5;
    const at = (side: number, tier: number, out: number): [number, number] => [
      x + side * half * out * (0.88 + roll() * 0.24),
      base - tall * (1 - tier / tiers),
    ];
    ctx.moveTo(x - half, base);
    for (let i = tiers - 1; i > 0; i--) {
      ctx.lineTo(...at(-1, i, (i / tiers) * 0.55));
      ctx.lineTo(...at(-1, i - 0.12, i / tiers));
    }
    ctx.lineTo(x, base - tall);
    for (let i = 1; i < tiers; i++) {
      ctx.lineTo(...at(1, i - 0.12, i / tiers));
      ctx.lineTo(...at(1, i, (i / tiers) * 0.55));
    }
    ctx.lineTo(x + half, base);
    ctx.closePath();
  }
}
