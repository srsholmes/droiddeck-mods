import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import * as v from "valibot";
import type { Protocol } from "@mods/kit";

const LOCAL = /^(tcp|ws):\/\/127\.0\.0\.1:(\d+)$/;
const relative = v.pipe(
  v.string(),
  v.check((p) => !p.startsWith("/") && !p.split(/[\\/]/).includes(".."), "must stay inside the folder"),
);

const manifestSchema = v.looseObject({
  format: v.literal(1),
  id: v.pipe(v.string(), v.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)),
  name: v.pipe(v.string(), v.minLength(1)),
  version: v.pipe(v.string(), v.regex(/^\d+\.\d+\.\d+$/)),
  author: v.string(),
  description: v.string(),
  games: v.pipe(v.array(v.object({ steam: v.pipe(v.number(), v.integer(), v.minValue(1, "set the Steam app id")) })), v.minLength(1)),
  page: v.literal("page/index.html"),
  /** Left out by a companion that only reads the game's files: DroidDeck then opens no connection. */
  link: v.optional(
    v.looseObject({
      listen: v.optional(v.pipe(v.string(), v.regex(LOCAL))),
      connect: v.optional(v.pipe(v.string(), v.regex(LOCAL))),
      token: v.optional(v.boolean()),
    }),
  ),
  install: v.optional(
    v.looseObject({
      files: v.optional(v.array(v.object({ from: relative, to: relative }))),
      downloads: v.optional(
        v.array(v.looseObject({ url: v.pipe(v.string(), v.startsWith("https://")), sha256: v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/)) })),
      ),
    }),
  ),
  permissions: v.array(v.picklist(["commands", "game-files:read"])),
});

export async function loadProtocol(dir: string): Promise<Protocol> {
  const mod = await import(join(dir, "src/protocol.ts"));
  if (!mod.protocol) throw new Error('src/protocol.ts must export "protocol"');
  return mod.protocol;
}

type Link = { listen?: string; connect?: string; token?: boolean };

export function linkProblems(link: Link | undefined, permissions: string[]): string[] {
  if (!link) return permissions.includes("game-files:read") ? [] : ['link: missing. Only a page with "game-files:read" can do without one'];
  const problems: string[] = [];
  if (!link.listen === !link.connect) problems.push('link: set exactly one of "listen" and "connect"');
  if (link.listen) {
    const port = Number(LOCAL.exec(link.listen)?.[2]);
    if (port < 20000 || port > 29999) problems.push("link.listen: use a port from 20000 to 29999");
    if (!link.token) problems.push("link.token: set true, or any app on the device can feed the page");
  }
  return problems;
}

export async function checkManifest(dir: string): Promise<string[]> {
  const parsed = v.safeParse(manifestSchema, JSON.parse(await readFile(join(dir, "companion.json"), "utf8")));
  if (!parsed.success) return parsed.issues.map((i) => `${v.getDotPath(i) ?? "(file)"}: ${i.message}`);
  const m = parsed.output;
  const problems: string[] = [];
  problems.push(...linkProblems(m.link, m.permissions));
  for (const f of m.install?.files ?? [])
    if (!existsSync(join(dir, f.from))) problems.push(`install.files: ${f.from} does not exist (build the game side first?)`);
  const hasCommands = Object.keys((await loadProtocol(dir)).commands).length > 0;
  if (hasCommands !== m.permissions.includes("commands")) {
    problems.push(
      hasCommands ? 'permissions: the protocol has commands, so add "commands"' : 'permissions: the protocol has no commands, so remove "commands"',
    );
  }
  return problems;
}
