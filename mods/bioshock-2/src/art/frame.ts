import type { Region } from "@mods/art";

/** The corner of the frame and the lengths of its edges, in points of the game's picture. border-image in main.css has the half of it. */
export const CORNER = 150;
const [TOP, SIDE] = [460, 250];
export const FRAME = { width: 2 * CORNER + 2 * TOP, height: 2 * CORNER + 2 * SIDE };
/** Where the frame round the game's pause menu begins on its picture, inside of the wings, and its last line. */
const [LEFT, UPPER, LOWER] = [163, 23, 1385];

/**
 * How far each part of the finished frame is from the game's one: corners as they are, plain stretches of the edges between.
 * The right half is the mirror image of the left: the game's own right side is a little wider than its corners.
 */
export const PARTS: { from: Region; to: { x: number; y: number }; flip: "" | "x" | "y" | "xy" }[] = [0, 1].flatMap((right) => {
  const flip = right ? "x" : "";
  const x = right * (FRAME.width - CORNER);
  const side = { x: LEFT, y: 174, width: CORNER, height: SIDE };
  return [
    ...[UPPER, LOWER - CORNER].flatMap((y, i) => {
      const at = i * (FRAME.height - CORNER);
      return [
        { from: { x: LEFT, y, width: CORNER, height: CORNER }, to: { x, y: at }, flip } as const,
        { from: { x: 315, y, width: TOP, height: CORNER }, to: { x: CORNER + right * TOP, y: at }, flip } as const,
      ];
    }),
    { from: side, to: { x, y: CORNER }, flip } as const,
    { from: side, to: { x, y: CORNER + SIDE }, flip: right ? "xy" : "y" } as const, // its own mirror image goes on without a seam
  ];
});

/** The game's frame, made fit for any size. */
export async function nineOf(cut: { width: number; height: number }, read: (part: Region) => Promise<Uint8ClampedArray<ArrayBuffer>>): Promise<string> {
  if (cut.width < 315 + TOP || cut.height < LOWER) throw new Error("the frame has another size");
  // half the size is plenty for a border of 28 px, and much quicker to pack
  const canvas = new OffscreenCanvas(FRAME.width / 2, FRAME.height / 2);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(0.5, 0.5);
  for (const { from, to, flip } of PARTS) {
    const piece = new OffscreenCanvas(from.width, from.height);
    piece.getContext("2d")!.putImageData(new ImageData(await read(from), from.width, from.height), 0, 0);
    ctx.save();
    ctx.translate(to.x + (flip.includes("x") ? from.width : 0), to.y + (flip.includes("y") ? from.height : 0));
    ctx.scale(flip.includes("x") ? -1 : 1, flip.includes("y") ? -1 : 1);
    ctx.drawImage(piece, 0, 0);
    ctx.restore();
  }
  // the innermost points of the sides hold specks of the picture behind the frame
  for (const x of [CORNER - 16, FRAME.width - CORNER]) ctx.clearRect(x, CORNER, 16, 2 * SIDE);
  return URL.createObjectURL(await canvas.convertToBlob({ type: "image/webp", quality: 0.9 }));
}
