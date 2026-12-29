import { useRef, type MouseEvent, type PointerEvent } from "react";

export interface Touch {
  /** One finger moved, in CSS px since the last call. */
  onMove: (dx: number, dy: number) => void;
  /** Two fingers: how much wider apart than at the last call, and the point between them, from the element's top left. It may have moved too. */
  onPinch: (factor: number, x: number, y: number, dx: number, dy: number) => void;
}
/** A finger that moved less than this is a tap, CSS px. */
const TAP = 8;

type Finger = Pick<PointerEvent, "pointerId" | "clientX" | "clientY"> & { currentTarget: Pick<Element, "setPointerCapture" | "getBoundingClientRect"> };

/** One finger moves the map, two zoom it. Spread the result on the element, which needs `touch-none`. */
export function useTouch(touch: Touch) {
  const latest = useRef(touch);
  latest.current = touch;
  const handlers = useRef<ReturnType<typeof touchHandlers>>(undefined);
  return (handlers.current ??= touchHandlers(() => latest.current));
}

export function touchHandlers(options: () => Touch) {
  const fingers = new Map<number, { x: number; y: number }>();
  let moved = false;
  const middle = () => {
    const [a, b] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  const end = (e: Pick<PointerEvent, "pointerId">) => void fingers.delete(e.pointerId);
  return {
    onPointerDown(e: Finger) {
      if (fingers.size === 0) moved = false;
      if (fingers.size < 2) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    },
    onPointerMove(e: Finger) {
      const finger = fingers.get(e.pointerId);
      if (!finger) return;
      const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
      if (!moved) {
        if (fingers.size === 1 && Math.hypot(dx, dy) < TAP) return;
        moved = true;
      }
      // Only once it moves: an element that holds the finger from the start would take the tap away from a button inside it.
      e.currentTarget.setPointerCapture(e.pointerId);
      const before = fingers.size === 2 ? middle() : undefined;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!before) return options().onMove(dx, dy);
      const now = middle();
      const box = e.currentTarget.getBoundingClientRect();
      options().onPinch(now.apart / before.apart, now.x - box.left, now.y - box.top, now.x - before.x, now.y - before.y);
    },
    onPointerUp: end,
    onPointerCancel: end,
    /** The click that follows a drag is not a tap on whatever was under the finger. */
    onClickCapture(e: Pick<MouseEvent, "stopPropagation" | "preventDefault">) {
      if (!moved) return;
      moved = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
}
