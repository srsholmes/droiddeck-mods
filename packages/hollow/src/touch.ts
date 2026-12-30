import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

export interface Touch {
  /** One finger moved, in CSS px since the last call. */
  onMove: (dx: number, dy: number) => void;
  /** Two fingers: how much wider apart than at the last call, and the point between them, from the element's top left. It may have moved too. */
  onPinch: (factor: number, x: number, y: number, dx: number, dy: number) => void;
  /** A finger that went up again at the same place, from the element's top left. */
  onTap?: (x: number, y: number) => void;
  /** A finger that stayed for HOLD_MS. */
  onHold?: (x: number, y: number) => void;
  /** Where a finger rests that may become a hold, from SHOW_MS on. Undefined as soon as it does not, or did. */
  onHolding?: (at: { x: number; y: number } | undefined) => void;
}
export const HOLD_MS = 500;
export const SHOW_MS = 150;
/** A finger that moved less than this is a tap, CSS px. */
const TAP = 8;

type Finger = Pick<PointerEvent, "pointerId" | "clientX" | "clientY"> & { currentTarget: Pick<Element, "setPointerCapture" | "getBoundingClientRect"> };

/** One finger moves the map, two zoom it. Spread the result on the element, which needs `touch-none`. */
export function useTouch(touch: Touch) {
  const latest = useRef(touch);
  latest.current = touch;
  const handlers = useRef<ReturnType<typeof touchHandlers>>(undefined);
  handlers.current ??= touchHandlers(() => latest.current);
  // A finger may still rest on it when it is taken off the page.
  useEffect(() => handlers.current!.letGo, []);
  return handlers.current.on;
}

export function touchHandlers(options: () => Touch) {
  const fingers = new Map<number, { x: number; y: number }>();
  let moved = false;
  let held = false;
  let timers: ReturnType<typeof setTimeout>[] = [];
  const letGo = () => {
    if (timers.length === 0) return;
    for (const timer of timers) clearTimeout(timer);
    timers = [];
    options().onHolding?.(undefined);
  };
  const inside = (e: Finger) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const middle = () => {
    const [a, b] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  const on = {
    onPointerDown(e: Finger) {
      if (fingers.size === 0) moved = held = false;
      if (fingers.size < 2) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      letGo();
      if (fingers.size > 1) moved = true; // no tap any more, also when they go up again just like that
      if (fingers.size > 1 || !options().onHold) return;
      const at = inside(e);
      timers = [
        setTimeout(() => options().onHolding?.(at), SHOW_MS),
        setTimeout(() => {
          held = true;
          letGo();
          options().onHold?.(at.x, at.y);
        }, HOLD_MS),
      ];
    },
    onPointerMove(e: Finger) {
      const finger = fingers.get(e.pointerId);
      if (!finger) return;
      const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
      if (!moved) {
        if (fingers.size === 1 && Math.hypot(dx, dy) < TAP) return;
        moved = true;
        letGo();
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
    onPointerUp(e: Finger) {
      const alone = fingers.size === 1 && fingers.delete(e.pointerId);
      fingers.delete(e.pointerId);
      letGo();
      if (!alone || moved || held) return;
      const at = inside(e);
      options().onTap?.(at.x, at.y);
    },
    onPointerCancel(e: Pick<PointerEvent, "pointerId">) {
      fingers.delete(e.pointerId);
      if (fingers.size > 0) moved = true;
      letGo();
    },
    /** The click that follows a drag is not a tap on whatever was under the finger. */
    onClickCapture(e: Pick<MouseEvent, "stopPropagation" | "preventDefault">) {
      if (!moved) return;
      moved = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
  return { on, letGo };
}
