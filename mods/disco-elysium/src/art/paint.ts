/** Ground painted in broad oil strokes. Our own, made on the page, so the panel is never flat, also without the game's pictures. */

type Rgb = readonly [number, number, number];
export interface Ground {
  /** Dark to light. */
  colours: readonly Rgb[];
  /** Which way the brush went, in radians. */
  angle: number;
  seed: number;
}

/** Always the same "random" numbers for one seed, so that a picture never changes between two draws. */
export function dice(seed: number): () => number {
  let state = (seed % 2147483646) + 1;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

export function paint(width: number, height: number, { colours, angle, seed }: Ground): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  if (!c) return "";
  const roll = dice(seed);
  const [first] = colours;
  c.fillStyle = `rgb(${first})`;
  c.fillRect(0, 0, width, height);
  c.lineCap = "round";
  // Broad strokes first, finer and brighter ones on top; each is a bundle of hairs.
  for (let layer = 0; layer < 3; layer++) {
    const broad = [0.16, 0.08, 0.035][layer]! * Math.max(width, height);
    const count = [26, 60, 90][layer]!;
    for (let i = 0; i < count; i++) {
      const [x, y] = [roll() * width, roll() * height];
      const turn = angle + (roll() - 0.5) * 0.9;
      const long = broad * (1.5 + roll() * 2.5);
      const light = Math.min(colours.length - 1, Math.floor(roll() * (layer + 2)));
      const [r, g, b] = colours[light]!;
      for (let hair = 0; hair < 9; hair++) {
        const off = (hair / 8 - 0.5) * broad;
        const shade = 0.82 + roll() * 0.36;
        c.strokeStyle = `rgba(${r * shade}, ${g * shade}, ${b * shade}, ${0.16 + roll() * 0.24})`;
        c.lineWidth = (broad / 9) * (0.7 + roll());
        c.beginPath();
        const [dx, dy] = [Math.cos(turn), Math.sin(turn)];
        const [sx, sy] = [x - dy * off, y + dx * off];
        c.moveTo(sx, sy);
        c.quadraticCurveTo(sx + dx * long * 0.5 + (roll() - 0.5) * broad, sy + dy * long * 0.5 + (roll() - 0.5) * broad, sx + dx * long, sy + dy * long);
        c.stroke();
      }
    }
  }
  return canvas.toDataURL("image/jpeg", 0.82);
}
