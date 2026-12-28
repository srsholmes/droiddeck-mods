// @vitest-environment happy-dom
import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { useDrag, useSize, type Size } from "./index.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => vi.unstubAllGlobals());

test("the size is there from the first paint, follows the element, and lets go of it", () => {
  let now = { width: 538, height: 405 };
  const watching = new Map<Element, () => void>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      el: Element | undefined;
      constructor(readonly fn: () => void) {}
      observe = (el: Element) => void watching.set((this.el = el), this.fn);
      disconnect = () => void watching.delete(this.el!);
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => now.width);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(() => now.height);
  const seen: (Size | undefined)[] = [];
  function Map_({ ready }: { ready: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    seen.push(useSize(ref));
    return ready ? <div ref={ref} /> : <p>loading</p>;
  }
  const root = createRoot(document.createElement("div"));
  act(() => root.render(<Map_ ready={false} />));
  expect(seen.at(-1)).toBeUndefined();
  act(() => root.render(<Map_ ready />)); // the element comes later than the component
  expect(seen.at(-1)).toEqual(now);
  const draws = seen.length;
  act(() => watching.forEach((fn) => fn()));
  expect(seen).toHaveLength(draws); // the same size: nothing to draw
  now = { width: 405, height: 538 };
  act(() => watching.forEach((fn) => fn()));
  expect(seen.at(-1)).toEqual(now);
  act(() => root.render(<Map_ ready={false} />));
  expect([seen.at(-1), watching.size]).toEqual([undefined, 0]);
  act(() => root.render(<Map_ ready />));
  act(() => root.unmount());
  expect(watching.size).toBe(0);
});

test("a tap is not a drag, a drag is not a tap, and a second finger does nothing", () => {
  const log: string[] = [];
  function Pan() {
    const drag = useDrag({ onMove: (dx, dy) => log.push(`${dx},${dy}`), onEnd: () => log.push("end") });
    return (
      <div id="pan" {...drag}>
        <button onClick={() => log.push("tap")}>pin</button>
      </div>
    );
  }
  const host = document.body.appendChild(document.createElement("div"));
  act(() => createRoot(host).render(<Pan />));
  const pan = host.querySelector<HTMLElement>("#pan")!;
  const button = host.querySelector("button")!;
  const held: number[] = [];
  pan.setPointerCapture = (id) => void held.push(id);
  const send = (type: string, x: number, y: number, pointerId = 1) =>
    act(() => void button.dispatchEvent(new PointerEvent(`pointer${type}`, { bubbles: true, clientX: x, clientY: y, pointerId })));
  const said = () => log.splice(0);

  send("down", 100, 100);
  send("move", 105, 105);
  send("up", 105, 105);
  act(() => button.click());
  expect([said(), held]).toEqual([["tap"], []]);

  send("down", 100, 100);
  send("move", 104, 100);
  send("down", 300, 300, 2);
  send("move", 350, 300, 2);
  send("up", 350, 300, 2);
  send("move", 110, 100);
  send("move", 111, 103);
  send("up", 111, 103);
  act(() => button.click());
  expect([said(), held]).toEqual([["10,0", "1,3", "end"], [1]]);

  send("move", 200, 200); // no finger down
  act(() => button.click());
  expect(said()).toEqual(["tap"]);

  send("down", 0, 0);
  send("move", 20, 0);
  send("cancel", 20, 0);
  send("down", 0, 0); // a new touch, though no click came after the last one
  send("up", 0, 0);
  act(() => button.click());
  expect(said()).toEqual(["20,0", "end", "tap"]);
});
