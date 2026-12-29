// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { pickups } from "../data/kinds.ts";
import { leftHere, readIcons, shown, withoutHints } from "../logic/icons.ts";
import type { Pins } from "../parts/map-canvas.ts";
import { MapScreen } from "./map.tsx";

/** Stands for the canvas: how many icons it was given that the player's map does not show. */
vi.mock("../parts/map-view.tsx", () => ({
  MapView: ({ pins }: { pins: Pins }) => <i>unknown places: {pins.icons.filter((i) => !i.icon.known).length}</i>,
}));
/** There is no canvas here to draw rooms on. */
vi.mock("../parts/map-canvas.ts", () => ({ drawnRooms: () => [{}], paintedRooms: () => [{}] }));
const lines = readFileSync(join(import.meta.dirname, "../../fixtures/map.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l));
const topic = (t: string) => lines.find((l) => l.t === t);
const art = { url: () => undefined, picture: () => undefined } as never;
const page = (hints: boolean, icons = topic("icons")) =>
  renderToStaticMarkup(
    <MapScreen
      art={art}
      paintings={new Map()}
      area="sunkenGlades"
      place={topic("place")}
      world={topic("world")}
      seen={topic("seen")}
      icons={icons}
      goal={topic("goal")}
      have={topic("have")}
      hints={hints}
      onHints={() => {}}
      note={undefined}
      broken={false}
      dim={false}
    />,
  );
const every = readIcons(topic("icons").areas[0].list);
const labels = (html: string) => [...html.matchAll(/aria-label="([^"]*: \d+ [^"]*)"/g)].map((m) => m[1]);
const count = (kind: number, known: boolean) => every.filter((i) => i.kind === kind && !i.taken && (!known || i.known)).length;

test("the made-up area has things the player has not found", () => expect(every.some((i) => i.pickup && !i.taken && !i.known)).toBe(true));

test("without hints the strip counts only what is on the player's map", () => {
  expect(labels(page(false))).toEqual(pickups.map((p) => `${p.many}: ${count(p.kind, true)} on your map`));
  expect(page(false)).toMatch(/unknown places: (<!-- -->)?0</);
});

test("without hints no unknown place can be lit, not even by asking for all", () => {
  for (const { kind } of pickups) expect(shown(withoutHints(every), kind, true).every((s) => s.icon.known)).toBe(true);
});

test("without hints an area with nothing left looks like one with things not found yet", () => {
  const areas = (keep: (flags: number) => boolean) => ({
    areas: topic("icons").areas.map((a: { id: string; list: number[][] }) => ({ ...a, list: a.list.filter((i) => keep(i[3]!)) })),
  });
  const [unfound, done] = [
    page(
      false,
      areas((f) => f !== 2),
    ),
    page(
      false,
      areas((f) => f === 1),
    ),
  ];
  expect(unfound).toEqual(done);
  expect(done).toContain("Hints are off");
});

test("with hints everything left is counted", () => {
  expect(labels(page(true))).toEqual(pickups.map((p) => `${p.many}: ${count(p.kind, false)} left`));
  expect(leftHere(every).length).toBeGreaterThan(0);
  expect(page(true)).not.toContain("Hints are off");
});
