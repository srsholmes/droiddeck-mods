import { expect, test } from "vitest";
import { onEdge, placeLabels, viewOf } from "./layout.ts";
import { progress } from "./progress.ts";

const panel = { width: 538, height: 405 };

test("a scene fills the panel, and a tall one follows you without leaving its edges", () => {
  const wide = viewOf(panel, { width: 592, height: 464 }, undefined);
  expect(592 * wide.scale).toBeGreaterThanOrEqual(538);
  expect(464 * wide.scale).toBeGreaterThanOrEqual(405);
  const tall = { width: 320, height: 1200 };
  const top = viewOf(panel, tall, { x: 0, y: -600 });
  expect(top.y - (1200 * top.scale) / 2).toBeCloseTo(0);
  const low = viewOf(panel, tall, { x: 0, y: 600 });
  expect(low.y + (1200 * low.scale) / 2).toBeCloseTo(405);
});

test("an exit just past the picture is marked on its edge, one far away is not moved", () => {
  const picture = { width: 320, height: 240 };
  expect(onEdge({ x: -168, y: 20 }, picture)).toEqual({ x: -155, y: 20 });
  expect(onEdge({ x: 10, y: 130 }, picture)).toEqual({ x: 10, y: 115 });
  expect(onEdge({ x: 200, y: 0 }, picture)).toEqual({ x: 200, y: 0 });
});

test("whoever stands at the bottom of a scene is above the window there", () => {
  const room = { width: 538, height: 315 };
  for (const painting of [
    { width: 480, height: 352 },
    { width: 320, height: 240 },
    { width: 320, height: 1200 },
    { width: 1200, height: 240 },
  ]) {
    const view = viewOf(room, painting, { x: 0, y: painting.height / 2 });
    expect(view.y + (painting.height / 2) * view.scale).toBeLessThanOrEqual(315.001);
  }
});

test("labels do not cover each other, and at most six are shown", () => {
  const spots = Array.from({ length: 9 }, (_, i) => ({ x: 60 + (i % 3) * 130, y: 80 + Math.floor(i / 3) * 90, text: "Exit", rank: i }));
  const boxes = placeLabels(spots, { x: 0, y: 0, width: 430, height: 405 }, []).flatMap((p) => p.label ?? []);
  expect(boxes).toHaveLength(6);
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => expect(a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height).toBe(false)),
  );
});

test("a spot in a corner with no room keeps its dot", () => {
  expect(placeLabels([{ x: 10, y: 10, text: "A long name", rank: 0 }], { x: 0, y: 0, width: 60, height: 40 }, [])[0]!.label).toBeUndefined();
});

test("shows the step that broke", () => {
  const hello = { helper: "0.1.4", supported: true, exe: "ff7_en.exe", entry: "0040b6e0", checks: 10, checksOf: 10 };
  const states = (s: Parameters<typeof progress>[0]) => progress(s).map((p) => p.state).join(" "); // prettier-ignore
  expect(states({ link: "waiting", hasParty: false })).toBe("done now later later later later");
  expect(states({ link: "port_busy", hasParty: false })).toBe("done failed later later later later");
  expect(states({ link: "connected", hello: { ...hello, supported: false }, hasParty: false })).toBe("done done failed later later now");
  expect(states({ link: "connected", hello, hasParty: true, painting: "ok", names: "ok" })).toBe("done done done done done done");
  expect(states({ link: "connected", hello, hasParty: true, painting: "no painting", names: "ok" })).toBe("done done done done failed done");
});
