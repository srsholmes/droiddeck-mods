import { checks, type Group, type Hello } from "@mods/gta-de";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LeftScreen } from "./left.tsx";
import { MapScreen } from "./map.tsx";
import { SetupScreen } from "./setup.tsx";

const packages: Group = { kind: "packages", total: 100, left: 63, found: 37, items: [] };
const left = (groups?: Group[], link: "connected" | "stale" = "connected") => renderToStaticMarkup(<LeftScreen groups={groups} link={link} />);
const times = (html: string, words: string) => html.split(words).length - 1;

test("counts are promised only while they can still come", () => {
  expect(times(left(), "Not counted yet")).toBe(3);
  expect(times(left([packages]), "see Setup")).toBe(2);
  expect(times(left([]), "see Setup")).toBe(3); // given up after three failed reads
  expect(left([])).not.toContain("Not counted yet");
});

test("a map without markers says whether the game has none or they can't be read", () => {
  const map = (missing: string[]) => renderToStaticMarkup(<MapScreen player={{ x: 1, y: 2, z: 3 }} hunted={[]} missing={missing} link="connected" />);
  expect(map(["hour"])).toContain("Nothing marked");
  expect(map(["radar"])).toContain("see Setup");
  expect(map(["radar"])).not.toContain("Nothing marked");
});

const hello: Hello = { game: "gta-3", helper: "0.1.2", build: "1.0.113.21181", missing: ["pickups", "hour"] };
const setup = (link: "connected" | "stale") =>
  renderToStaticMarkup(
    <SetupScreen
      hello={hello}
      checks={checks(hello, { at: "playing" }, undefined, { player: true, status: true, blips: true, collect: true })}
      status={{ money: 1250 }}
      link={link}
      switches={[]}
    />,
  );

test("old numbers are told from live ones when the line goes quiet", () => {
  for (const page of [(link: "connected" | "stale") => left([packages], link), setup]) {
    expect(page("stale")).toContain("No signal for");
    expect(page("connected")).not.toContain("No signal for");
  }
});

test("Setup names each value that was not found once", () => {
  expect(times(setup("connected"), "pickups")).toBe(1);
  expect(times(setup("connected"), "hour")).toBe(1);
});
