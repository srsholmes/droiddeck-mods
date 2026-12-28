import { useLayoutEffect, useState, type RefObject } from "react";

/** The element's size in CSS px. `first`: what to assume before it is measured. */
export function useSize(ref: RefObject<HTMLElement | null>, first = { width: 538, height: 405 }): { width: number; height: number } {
  const [size, setSize] = useState(first);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return size;
}
