/** x and y in turn. */
export type Shape = number[];
export interface Box {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

export function inside(shape: Shape, x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = shape.length - 2; i < shape.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [shape[j]!, shape[j + 1]!, shape[i]!, shape[i + 1]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

/** The smallest box around these shapes and points, or undefined when there is nothing. */
export function boxAround(shapes: Shape[]): Box | undefined {
  const box = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
  for (const shape of shapes)
    for (let i = 0; i < shape.length; i += 2) {
      box.left = Math.min(box.left, shape[i]!);
      box.right = Math.max(box.right, shape[i]!);
      box.bottom = Math.min(box.bottom, shape[i + 1]!);
      box.top = Math.max(box.top, shape[i + 1]!);
    }
  return box.left <= box.right ? box : undefined;
}
