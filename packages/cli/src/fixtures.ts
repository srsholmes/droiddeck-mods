import { join } from "node:path";
import { parseLine } from "@mods/kit";
import { loadProtocol } from "./manifest.ts";

/** Fixture names, sorted. fixtures/<name>.jsonl: one message per line, plus optional {"wait": ms} and {"tap": "button text"} lines. */
export async function fixtureNames(dir: string): Promise<string[]> {
  const names = await Array.fromAsync(new Bun.Glob("*.jsonl").scan(join(dir, "fixtures")));
  return names.map((n) => n.replace(/\.jsonl$/, "")).sort();
}

export interface Variant {
  name: string;
  /** What the player chose before: storage key to value. */
  store: Record<string, unknown>;
  /** The fixtures to look at with it. */
  fixtures: string[];
}

/** fixtures/variants.json: `{"no-health": {"store": {"my-game.places": {"health": "top"}}, "fixtures": ["boss"]}}`. The same screens with other choices. */
export async function variants(dir: string): Promise<{ variants: Variant[]; problems: string[] }> {
  const file = Bun.file(join(dir, "fixtures/variants.json"));
  if (!(await file.exists())) return { variants: [], problems: [] };
  try {
    return readVariants(await file.json(), await fixtureNames(dir));
  } catch (e) {
    return { variants: [], problems: [`variants.json: ${e}`] };
  }
}

export function readVariants(raw: Record<string, Partial<Variant>>, names: readonly string[]): { variants: Variant[]; problems: string[] } {
  const problems: string[] = [];
  const found = Object.entries(raw).map(([name, { store = {}, fixtures = [] }]) => {
    if (!Object.keys(store).length) problems.push(`variants.json: "${name}" has no "store"`);
    if (!fixtures.length) problems.push(`variants.json: "${name}" has no "fixtures"`);
    for (const f of fixtures) if (!names.includes(f)) problems.push(`variants.json: "${name}" wants ${f}.jsonl, which does not exist`);
    return { name, store, fixtures: fixtures.filter((f) => names.includes(f)) };
  });
  return { variants: found, problems };
}

export async function checkFixtures(dir: string): Promise<string[]> {
  const protocol = await loadProtocol(dir);
  const names = await fixtureNames(dir);
  const problems = names.length ? (await variants(dir)).problems : ["no fixtures/*.jsonl"];
  const seen = new Set<string>();
  for (const name of names) {
    const lines = (await Bun.file(join(dir, `fixtures/${name}.jsonl`)).text()).split(/\r?\n/);
    lines.forEach((line, i) => {
      if (!line.trim() || isStep(line)) return;
      const msg = parseLine(protocol, line);
      if (msg.ok) seen.add(msg.env.t);
      else problems.push(`${name}.jsonl:${i + 1}: ${msg.error}`);
    });
  }
  for (const topic of Object.keys(protocol.topics)) if (!seen.has(topic)) problems.push(`no fixture sends the topic "${topic}"`);
  return problems;
}

/** Lines for the preview itself: {"wait": 500} pauses, {"tap": "Map"} presses the button with that text. */
export function isStep(line: string): boolean {
  try {
    const step = JSON.parse(line);
    return typeof step.wait === "number" || typeof step.tap === "string";
  } catch {
    return false;
  }
}
