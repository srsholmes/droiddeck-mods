import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export interface Size {
  width: number;
  height: number;
}

/**
 * The inner size of an element in whole CSS px, kept up to date; undefined until it is on the page. Measured before the
 * first paint, so a map does not jump. For the pixels of a canvas multiply by devicePixelRatio yourself.
 */
export function useSize(ref: RefObject<Element | null>): Size | undefined {
  const [size, set] = useState<Size>();
  const watched = useRef<{ el: Element; stop: () => void }>(undefined);
  // On every draw: the element may appear later than the component, or be another one.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === (watched.current?.el ?? null)) return;
    watched.current?.stop();
    watched.current = undefined;
    if (!el) return set(undefined);
    let was: Size | undefined;
    const read = () => {
      const { clientWidth: width, clientHeight: height } = el;
      if (width !== was?.width || height !== was.height) set((was = { width, height }));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    watched.current = { el, stop: () => observer.disconnect() };
  });
  useEffect(() => () => watched.current?.stop(), []);
  return size;
}
