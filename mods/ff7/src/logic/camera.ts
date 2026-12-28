import type { Bytes } from "./bytes.ts";

export type Point = readonly [number, number, number];
/** A spot of the field on the painting, in painting pixels from its middle. Nothing when it is behind the camera. */
export type Project = (p: Point) => { x: number; y: number } | undefined;

const CAMERA = 38;

/** Nothing when the field has more than one camera: wrong markers are worse than none. */
export function readCamera(b: Bytes | undefined): Project | undefined {
  if (!b || b.length < CAMERA) return undefined;
  for (let at = CAMERA; at + CAMERA <= b.length; at += CAMERA) for (let i = 0; i < CAMERA; i++) if (b.u8(at + i) !== b.u8(i)) return undefined;
  const axes = [0, 6, 12].map((o) => [b.s16(o), b.s16(o + 2), b.s16(o + 4)] as const);
  const at = [b.s32(20), b.s32(24), b.s32(28)] as const;
  const zoom = b.u16(36);
  if (!zoom || axes.some((a) => a.every((n) => n === 0))) return undefined;
  return (p) => {
    const [x, y, z] = axes.map((a, i) => (a[0] * p[0] + a[1] * p[1] + a[2] * p[2]) / 4096 + at[i]!) as [number, number, number];
    return z > 0 ? { x: (x * zoom) / z, y: (y * zoom) / z } : undefined;
  };
}

/** The same spots, seen from the middle of the picture as it was cut. */
export function fromMiddleOf(picture: { x: number; y: number }, project: Project): Project {
  return (p) => {
    const at = project(p);
    return at && { x: at.x - picture.x, y: at.y - picture.y };
  };
}
