import { join } from "node:path";
import { parseLine } from "@mods/kit";
import { loadProtocol } from "./manifest.ts";

/** Fixture names, sorted. fixtures/<name>.jsonl: one message per line, plus optional {"wait": ms} and {"tap": "button text"} lines. */
export async function fixtureNames(dir: string): Promise<string[]> {
  const names = await Array.fromAsync(new Bun.Glob("*.jsonl").scan(join(dir, "fixtures")));
  return names.map((n) => n.replace(/\.jsonl$/, "")).sort();
}

export async function checkFixtures(dir: string): Promise<string[]> {
  const protocol = await loadProtocol(dir);
  const names = await fixtureNames(dir);
  const problems = names.length ? [] : ["no fixtures/*.jsonl"];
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
