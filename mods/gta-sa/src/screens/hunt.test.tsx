import type { Group, Player } from "@mods/gta-de";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { HuntScreen } from "./hunt.tsx";

const oysters: Group = { kind: "oysters", total: 50, left: 1, items: [[100, -2500, -10]] };
const page = (groups: Group[], missing: string[], me?: Player, show = true) =>
  renderToStaticMarkup(<HuntScreen groups={groups} missing={missing} me={me} show={show} onShow={() => {}} />);

test("with no place outside known yet, the list says how to get one", () => {
  expect(page([oysters], [])).toContain("Step out");
  expect(page([oysters], [], { x: 1, y: 2, z: 3 })).not.toContain("Step out");
  expect(page([oysters], [], undefined, false)).not.toContain("Step out");
});

test("counts are promised only while they can still come", () => {
  expect(page([], ["pickups"])).toContain("Nothing to count yet"); // the tags are still being looked up
  for (const gone of [
    ["pickups", "tags"],
    ["radar", "pickups", "tag-count"],
  ]) {
    expect(page([], gone)).toContain("Setup says why");
    expect(page([], gone)).not.toMatch(/Nothing to count yet|Step out/);
  }
});
