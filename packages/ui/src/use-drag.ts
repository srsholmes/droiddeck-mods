import { useRef, type MouseEvent, type PointerEvent } from "react";

interface Drag {
  /** A finger that moved less than this, in CSS px, is a tap. */
  threshold?: number;
  /** How far the finger went since the last call, in CSS px. The first call has all of the way so far. */
  onMove: (dx: number, dy: number) => void;
  /** The finger is up again after a drag. Not called for a tap. */
  onEnd?: () => void;
}

/**
 * Dragging with one finger; a second one is left out. Spread the result on the element, which needs `touch-none`:
 *   <div className="touch-none" {...useDrag({ onMove: (dx, dy) => pan(dx, dy) })}>
 * Buttons inside it keep working: a tap reaches them, and letting go of a drag does not press them.
 */
export function useDrag(drag: Drag) {
  const latest = useRef(drag);
  latest.current = drag;
  const handlers = useRef<ReturnType<typeof dragHandlers>>(undefined);
  return (handlers.current ??= dragHandlers(() => latest.current));
}

type Finger = Pick<PointerEvent, "pointerId" | "clientX" | "clientY"> & { currentTarget: Pick<Element, "setPointerCapture"> };

export function dragHandlers(options: () => Drag) {
  let finger: { id: number; x: number; y: number; moved: boolean } | undefined;
  let dragged = false;
  const end = (e: Pick<PointerEvent, "pointerId">) => {
    if (finger?.id !== e.pointerId) return;
    const { moved } = finger;
    finger = undefined;
    if (moved) options().onEnd?.();
  };
  return {
    onPointerDown(e: Finger) {
      if (finger) return;
      dragged = false;
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove(e: Finger) {
      if (finger?.id !== e.pointerId) return;
      const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
      const { threshold = 8, onMove } = options();
      if (!finger.moved) {
        if (Math.hypot(dx, dy) < threshold) return;
        // Only now: an element that holds the finger from the start would take the tap away from a button inside it.
        e.currentTarget.setPointerCapture(e.pointerId);
        dragged = true;
      }
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: true };
      onMove(dx, dy);
    },
    onPointerUp: end,
    onPointerCancel: end,
    /** The click that follows a drag is not a tap on whatever was under the finger. */
    onClickCapture(e: Pick<MouseEvent, "stopPropagation" | "preventDefault">) {
      if (!dragged) return;
      dragged = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
}
