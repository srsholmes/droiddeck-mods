// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { pickups } from "../data/kinds.ts";
import { leftHere, type MapIcon, readIcons, shown, withoutHints } from "../logic/icons.ts";
import { MapScreen } from "./map.tsx";

/** Stands for the canvas: how many icons it was given that the player's map does not show. */
vi.mock("../parts/map-view.tsx", () => ({
  MapView: ({ icons }: { icons: { icon: MapIcon }[] }) => <i>unknown places: {icons.filter((i) => !i.icon.known).length}</i>,
}));
const lines = readFileSync(join(import.meta.dirname, "../../fixtures/map-without-pictures.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l));
const topic = (t: string) => lines.find((l) => l.t === t);
const art = { url: () => undefined, picture: () => undefined } as never;
const page = (hints: boolean) =>
  renderToStaticMarkup(
    <MapScreen
      art={art}
      area={1}
      place={topic("place")}
      outline={topic("outline")}
      rooms={topic("rooms")}
      icons={topic("icons")}
      hints={hints}
      onHints={() => {}}
      painting={false}
      note={undefined}
      dim={false}
    />,
  );
const every: MapIcon[] = readIcons(
  topic("icons").list,
  topic("outline").rooms.map((r: number[]) => r.map((n) => n / 10)),
  topic("rooms").seen,
);
const labels = (html: string) => [...html.matchAll(/aria-label="([^"]*: \d+ [^"]*)"/g)].map((m) => m[1]);

test("the made-up area has things the player has not found", () => expect(every.some((i) => i.pickup && !i.taken && !i.known)).toBe(true));

test("without hints the strip counts only what is on the player's map", () => {
  const onMap = pickups.flatMap((p) => {
    const n = every.filter((i) => i.known && i.pickup && !i.taken && p.kinds.includes(i.kind)).length;
    return n ? [`${p.many}: ${n} on your map`] : [];
  });
  expect(labels(page(false))).toEqual(onMap);
  expect(page(false)).toMatch(/unknown places: (<!-- -->)?0</);
});

test("without hints no unknown place can be lit, not even by asking for all", () => {
  const icons = withoutHints(every);
  for (let row = 0; row < pickups.length; row++) expect(shown(icons, row, true).every((s) => s.icon.known)).toBe(true);
});

test("with hints everything left is counted", () => {
  const left = leftHere(every);
  expect(labels(page(true))).toEqual(left.map((l) => `${pickups[l.row]!.many}: ${l.left} left`));
  expect(page(true)).not.toContain("Hints are off");
});
