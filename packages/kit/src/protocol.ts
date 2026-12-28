import * as v from "valibot";

type Schemas = Record<string, v.GenericSchema>;

export interface Protocol<T extends Schemas = Schemas, C extends Schemas = Schemas> {
  version: number;
  /** Game to page. Every message is the full state of its topic. */
  topics: T;
  /** Page to game. Leave empty for a read-only companion. */
  commands: C;
}

/** Fields every message carries next to its topic's own fields. */
export interface Envelope {
  t: string;
  v: number;
  /** New for each game start. The page forgets everything when it changes. */
  session: string;
  seq: number;
}

export type TopicName<P extends Protocol> = keyof P["topics"] & string;
export type TopicData<P extends Protocol, K extends TopicName<P>> = v.InferOutput<P["topics"][K]>;
export type CommandName<P extends Protocol> = keyof P["commands"] & string;
export type CommandArgs<P extends Protocol, K extends CommandName<P>> = v.InferInput<P["commands"][K]>;

export function defineProtocol<const T extends Schemas, const C extends Schemas = {}>(p: { version: number; topics: T; commands?: C }): Protocol<T, C> {
  if ("beat" in p.topics) throw new Error('"beat" is the built-in heartbeat; remove it from topics');
  return { version: p.version, topics: p.topics, commands: p.commands ?? ({} as C) };
}

const envelope = v.object({ t: v.string(), v: v.number(), session: v.string(), seq: v.number() });

export type Parsed = { ok: true; env: Envelope; data: unknown } | { ok: false; error: string; topic?: string; otherVersion?: true };

/** Checks one line from the game. "beat" needs only the envelope. */
export function parseLine(protocol: Protocol, line: string): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return { ok: false, error: `not JSON: ${line.slice(0, 80)}` };
  }
  const env = v.safeParse(envelope, raw);
  if (!env.success) return { ok: false, error: `bad envelope: ${describe(env.issues)}` };
  if (env.output.v !== protocol.version)
    return { ok: false, error: `${env.output.t}: version ${env.output.v}, page expects ${protocol.version}`, topic: env.output.t, otherVersion: true };
  if (env.output.t === "beat") return { ok: true, env: env.output, data: null };
  const schema = Object.hasOwn(protocol.topics, env.output.t) ? protocol.topics[env.output.t] : undefined;
  if (!schema) return { ok: false, error: `unknown topic "${env.output.t}"`, topic: env.output.t };
  const data = v.safeParse(schema, raw);
  if (!data.success) return { ok: false, error: `${env.output.t}: ${describe(data.issues)}`, topic: env.output.t };
  return { ok: true, env: env.output, data: data.output };
}

function describe(issues: readonly v.BaseIssue<unknown>[]): string {
  return issues.map((i) => `${v.getDotPath(i) ?? "(message)"}: ${i.message}`).join("; ");
}
