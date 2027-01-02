import gaffer from "../art/gaffer.webp";
import type { Spot3 } from "../logic/place.ts";
import type { Sort } from "../logic/quiz.ts";
import { SORT } from "./sort-icon.tsx";

/** What stands on the map at a place. `open`: its card is open. */
export type Stamp = { at: Spot3 } & (
  | { kind: "area"; name: string }
  | { kind: "stop"; name: string; open: boolean }
  | { kind: "way" | "shop" | "quest"; open: boolean }
  /** A spot of the quiz, or without `sort` several that lie close together. */
  | { kind: "spot"; sort: Sort | undefined; done: number; of: number; open: boolean; name: string | undefined }
  | { kind: "offer"; open: boolean }
  /** `up`: px it is drawn higher, so that a spot under it stays readable. */
  | { kind: "target"; tracked: boolean; label: string; open: boolean; up: number }
  /** `under`: its name hangs below the place. */
  | { kind: "pin"; name: string; under: boolean }
);
type Pen = CanvasRenderingContext2D;

const INK = "#191410";
const CREAM = "#fff3d6";
const OPEN = "#fff6df";
const WHEEL = "M-12 0A12 12 0 0 1 12 0A12 12 0 0 1-12 0Z";
const BOARD = "M0-42L11-27L9-14V14A9 9 0 0 1-9 14V-14L-11-27Z";
const PIN = "M0 29C-3 20-16 13-16-1A16 16 0 0 1 16-1C16 13 3 20 0 29Z";
const BUBBLE = "M-9-13H9A5 5 0 0 1 14-8V3A5 5 0 0 1 9 8H3L0 18-3 8H-9A5 5 0 0 1-14 3V-8A5 5 0 0 1-9-13Z";
const DROP = "M0-24L13-7.5A15 15 0 1 1-13-7.5Z";
const POST = "M-12-15H12L15-12V13H2V20H-2V13H-15V-12Z";
const STAR = "M0-12L3.4-4.6 11.4-3.7 5.5 1.7 7.1 9.6 0 5.6-7.1 9.6-5.5 1.7-11.4-3.7-3.4-4.6Z";
const SIGN = {
  way: ["#3f9ab0", "M-8 0H7M1-6L7 0L1 6"],
  shop: ["#e9dfc8", "M-9-3L-7-8H7L9-3ZM-7-2V8H7V-2"],
  quest: ["#c98bd0", "M0-9V2M0 7V8"],
} as const;

const FACE = '"Barlow Condensed", "Arial Narrow", sans-serif';
const MARKER = '"Grandstander", "Barlow Condensed", sans-serif';
let tape: HTMLImageElement | undefined;
/** Letters and the tape have to be there before they can be painted. */
export async function ready(): Promise<void> {
  const image = (tape ??= Object.assign(new Image(), { src: gaffer }));
  await Promise.allSettled([document.fonts.load(`700 21px ${FACE}`), document.fonts.load(`700 21px ${MARKER}`), image.decode()]);
}

const turned = (pen: Pen, degrees: number) => pen.rotate((degrees * Math.PI) / 180);
/** Everything in `how` happens around this place and leaves nothing behind. */
function at(pen: Pen, x: number, y: number, how: () => void, scale = 1) {
  pen.save();
  (pen.translate(x, y), pen.scale(scale, scale));
  how();
  pen.restore();
}
function shape(pen: Pen, d: string, fill: string | undefined, stroke?: string, width = 0) {
  const path = new Path2D(d);
  if (fill) ((pen.fillStyle = fill), pen.fill(path));
  if (stroke) ((pen.strokeStyle = stroke), (pen.lineWidth = width), pen.stroke(path));
}
/** What a sign throws on the ground. */
function shade(pen: Pen, d: string, turn = 0) {
  at(pen, 2, 3.5, () => {
    (turned(pen, turn), (pen.lineJoin = "round"));
    ((pen.globalAlpha = 0.2), shape(pen, d, "#000", "#000", 7));
    ((pen.globalAlpha = 0.4), shape(pen, d, "#000", "#000", 3.5));
  });
}
/** A blurred shadow as in CSS. Its numbers do not follow the scale of the pen. */
function blur(pen: Pen, colour: string, x: number, y: number, soft: number) {
  const k = pen.getTransform().a;
  ((pen.shadowColor = colour), (pen.shadowOffsetX = x * k), (pen.shadowOffsetY = y * k), (pen.shadowBlur = soft * k));
}
const sharp = (pen: Pen) => (pen.shadowColor = "transparent");
function box(pen: Pen, x: number, y: number, wide: number, high: number, round: number, fill: string) {
  (pen.beginPath(), pen.roundRect(x, y, wide, high, round));
  ((pen.fillStyle = fill), pen.fill());
}
/** Around a box, that far outside. */
function outline(pen: Pen, x: number, y: number, wide: number, high: number, round: number, off: number) {
  const o = off + 1.5;
  (pen.beginPath(), pen.roundRect(x - o, y - o, wide + 2 * o, high + 2 * o, round + o));
  ((pen.strokeStyle = OPEN), (pen.lineWidth = 3), pen.stroke());
}
/** A line of letters with its middle at this height. */
function letters(pen: Pen, text: string, x: number, middle: number, colour: string) {
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText(text);
  ((pen.fillStyle = colour), pen.fillText(text, x, middle + (up - down) / 2));
}
function short(pen: Pen, text: string, most: number): string {
  if (pen.measureText(text).width <= most) return text;
  let n = text.length;
  while (n > 1 && pen.measureText(`${text.slice(0, n).trimEnd()}…`).width > most) n--;
  return `${text.slice(0, n).trimEnd()}…`;
}

/** Paints one of them. The pen counts in px of the page and has its zero at the place. */
export function stamp(pen: Pen, s: Stamp): void {
  ((pen.lineCap = "butt"), (pen.lineJoin = "miter"), (pen.textAlign = "center"));
  pen.font = `700 21px ${FACE}`;
  if (s.kind === "area") {
    ((pen.font = `700 30px ${FACE}`), (pen.letterSpacing = "3.6px"));
    for (const [colour, y, soft] of [
      ["rgb(20 12 8 / 0.7)", 0, 16],
      ["rgb(20 12 8 / 0.9)", 1, 8],
      ["rgb(20 12 8 / 0.95)", 0, 3],
    ] as const)
      // prettier-ignore
      (blur(pen, colour, 0, y, soft), letters(pen, s.name.toUpperCase(), 0, 0, "rgb(255 246 222)"));
    return;
  }
  if (s.kind === "stop") {
    pen.font = `700 20px ${FACE}`;
    const name = short(pen, s.name, 186);
    const wide = pen.measureText(name).width + 24;
    (blur(pen, "rgb(0 0 0 / 0.7)", 2, 5, 5), box(pen, -wide / 2 - 2, -18, wide + 4, 36, 7, "#12262c"), sharp(pen));
    (box(pen, -wide / 2, -16, wide, 32, 5, "#f4ead2"), box(pen, -wide / 2 + 2, -14, wide - 4, 28, 3, "#1f6f86"));
    letters(pen, name, 0, 0, "#fffaf0");
    if (s.open) outline(pen, -wide / 2, -16, wide, 32, 5, 4);
    return;
  }
  if (s.kind === "spot") return spot(pen, s);
  if (s.kind === "pin") return pin(pen, s);
  if (s.kind === "offer")
    return at(pen, 0, -22, () => {
      shade(pen, BUBBLE);
      shape(pen, BUBBLE, "#a79bd0", s.open ? "#bedc32" : "#1c1726", s.open ? 3.6 : 2.6);
      pen.lineCap = "round";
      shape(pen, "M0-8V-1M0 3.5V4", undefined, "#1c1726", 3.8);
    });
  if (s.kind === "target") {
    const scale = s.tracked ? 52 / 38 : 1;
    const draw = () => {
      shade(pen, PIN);
      shape(pen, PIN, s.tracked ? "#d8431f" : "#f6ead0", s.open ? "#bedc32" : INK, s.open ? 4 : 2.8);
      if (s.tracked) shape(pen, STAR, CREAM);
      else ((pen.fillStyle = "#241409"), pen.fillText(s.label, 0, 6.5));
    };
    return at(pen, 0, -31 * scale - s.up, draw, scale);
  }
  const [colour, path] = SIGN[s.kind];
  at(pen, 0, -2, () => {
    shade(pen, POST);
    shape(pen, "M0 10V20", undefined, "#aab2bb", 4);
    (pen.beginPath(), pen.roundRect(-15, -15, 30, 28, 6));
    ((pen.fillStyle = colour), pen.fill());
    ((pen.strokeStyle = s.open ? OPEN : "#17130f"), (pen.lineWidth = s.open ? 3.5 : 2.5), pen.stroke());
    ((pen.lineCap = "round"), (pen.lineJoin = "round"));
    shape(pen, "M-11-12H11", undefined, "rgb(255 255 255 / 0.6)", 1.6);
    shape(pen, path, undefined, "#17130f", 3.4);
  });
}
/** Spray paint: what it is, and how many of its tricks are done. Lime when all are. Dashed for several. */
function spot(pen: Pen, { sort, done, of, open, name }: Stamp & { kind: "spot" }) {
  const [text, icon] = [`${done}/${of}`, sort ? 27 : 0];
  const wide = pen.measureText(text).width + icon + 23;
  const [left, all] = [-wide / 2, done === of];
  const [paint, ink] = all ? ["#bedc32", "#15180a"] : ["#f0b429", "#1d1405"];
  (blur(pen, "rgb(0 0 0 / 0.75)", 1, 4, 6), box(pen, left, -18, wide, 36, 18, paint), sharp(pen));
  // the light on its upper edge
  const inside = new Path2D();
  inside.roundRect(left + 2.5, -15.5, wide - 5, 31, 15.5);
  pen.save();
  pen.clip(inside);
  (pen.beginPath(), pen.rect(left, -18, wide, 36), pen.roundRect(left + 2.5, -13.5, wide - 5, 31, 15.5));
  ((pen.fillStyle = "rgb(255 255 255 / 0.45)"), pen.fill("evenodd"));
  pen.restore();
  (pen.beginPath(), pen.roundRect(left + 1.25, -16.75, wide - 2.5, 33.5, 16.75));
  ((pen.strokeStyle = sort ? "#12140c" : OPEN), (pen.lineWidth = 2.5));
  (pen.setLineDash(sort ? [] : [5, 4]), pen.stroke(), pen.setLineDash([]));
  if (sort) at(pen, left + 10.5, -11.5, () => (((pen.lineCap = "round"), (pen.lineJoin = "round")), shape(pen, SORT[sort], undefined, ink, 3.2)), 23 / 24);
  letters(pen, text, icon / 2 - 1, 0, ink);
  if (open) outline(pen, left, -18, wide, 36, 18, 2);
  if (!name) return;
  const line = short(pen, name, 190);
  (blur(pen, "rgb(0 0 0 / 0.75)", 0, 2, 4), letters(pen, line, 0, 31, "#f9efd9"));
  (blur(pen, "rgb(0 0 0 / 0.55)", 0, 1, 0), letters(pen, line, 0, 31, "#f9efd9"));
}
/** A name on tape above its place, or below when it would hide the number of a spot. */
function pin(pen: Pen, { name, under }: Stamp & { kind: "pin" }) {
  (pen.beginPath(), pen.arc(0, 0, 4, 0, 2 * Math.PI));
  ((pen.fillStyle = OPEN), pen.fill(), (pen.strokeStyle = "#17130f"), (pen.lineWidth = 2), pen.stroke());
  pen.font = `700 21px ${MARKER}`;
  const wide = pen.measureText(name).width + 28;
  at(pen, 0, under ? 37 : -37, () => {
    turned(pen, -3);
    blur(pen, "rgb(0 0 0 / 0.5)", 0, 3, 4);
    if (tape?.complete && tape.naturalWidth) pen.drawImage(tape, -wide / 2, -15, wide, 30);
    else box(pen, -wide / 2, -15, wide, 30, 0, "#d9d2c0");
    (sharp(pen), letters(pen, name, 0, 0, "#17130f"));
  });
}

/** You: a board from above, its nose where you are going. A wheel as long as that is unknown. */
export function you(pen: Pen, dir: number | undefined): void {
  ((pen.lineCap = "butt"), (pen.lineJoin = "round"));
  (pen.beginPath(), pen.arc(0, 0, 27, 0, 2 * Math.PI));
  ((pen.fillStyle = "rgb(255 214 130 / 0.3)"), pen.fill());
  shade(pen, dir === undefined ? WHEEL : BOARD, dir);
  if (dir === undefined) {
    shape(pen, WHEEL, CREAM, INK, 3);
    (pen.beginPath(), pen.arc(0, 0, 4.5, 0, 2 * Math.PI));
    return ((pen.fillStyle = "#d8431f"), pen.fill());
  }
  turned(pen, dir);
  shape(pen, "M0-42L11-27H-11Z", CREAM, INK, 2.5);
  (pen.beginPath(), pen.roundRect(-9, -23, 18, 46, 9));
  ((pen.fillStyle = "#d8431f"), pen.fill(), (pen.strokeStyle = CREAM), (pen.lineWidth = 3), pen.stroke());
  pen.lineCap = "round";
  shape(pen, "M-5-11H5M-5 11H5", undefined, "#2a0e06", 4.5);
  shape(pen, "M-5-15V12", undefined, "rgb(255 156 116 / 0.8)", 1.8);
}
/** Points off the screen, at the mission. */
export function arrow(pen: Pen, turn: number, text: string): void {
  at(pen, 0, -6, () => {
    shade(pen, DROP, turn);
    pen.save();
    (turned(pen, turn), (pen.lineJoin = "round"), shape(pen, DROP, "#d8431f", INK, 2.8));
    pen.restore();
    at(pen, 0, 1.5, () => shape(pen, STAR, CREAM), 0.78);
  });
  if (!text) return;
  ((pen.font = `700 19px ${FACE}`), (pen.textAlign = "center"));
  const wide = pen.measureText(text).width + 16;
  (box(pen, -wide / 2, 16, wide, 24, 6, "rgb(23 19 15 / 0.85)"), letters(pen, text, 0, 28, CREAM));
}
