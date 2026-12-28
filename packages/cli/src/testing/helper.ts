import { spawn } from "node:child_process";
import { renameSync, writeFileSync } from "node:fs";
import { createServer, type AddressInfo, type Socket } from "node:net";
import { parseLine, type Protocol } from "@mods/kit";

interface Start {
  program: string;
  /** The arguments, once the port of the stand-in for DroidDeck is known. */
  args: (port: number) => string[];
  /** All the program gets to see. DROIDDECK_COMPANION_TOKEN is "secret" unless given here. */
  env?: Record<string, string>;
  /** newest() checks each message against it. */
  protocol: Protocol;
  /** Hang up on every connection at once, as DroidDeck does with a wrong token. */
  refuse?: boolean;
}

export type Helper = Awaited<ReturnType<typeof startHelper>>;

/**
 * Runs a game side that is a program of its own against a stand-in for DroidDeck: a socket that collects its lines.
 * Give every test its own, and end it with `onTestFinished(helper.stop)`.
 */
export async function startHelper({ program, args, env = {}, protocol, refuse = false }: Start) {
  const lines: string[] = [];
  let socket: Socket | undefined;
  let connections = 0;
  let log = "";
  const server = createServer((s) => {
    socket = s;
    connections++;
    s.on("error", () => {});
    if (refuse) return void s.destroy();
    let rest = "";
    s.setEncoding("utf8").on("data", (text) => {
      const parts = (rest + text).split("\n");
      rest = parts.pop()!;
      lines.push(...parts);
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const child = spawn(program, args((server.address() as AddressInfo).port), {
    env: { DROIDDECK_COMPANION_TOKEN: "secret", ...env },
    stdio: ["ignore", "ignore", "pipe"],
  });
  child.on("error", (e) => (log += `${e.message}\n`));
  child.stderr.on("data", (text) => (log += text));
  return {
    /** Everything it sent, the token line first, over all connections. */
    lines,
    connections: () => connections,
    /** What it wrote to stderr. */
    log: () => log,
    /** Sends a line to it, as the page's commands arrive. */
    send: (text: string) => void socket?.write(`${text}\n`),
    /** Cuts the connection; the program should connect again. */
    hangUp: () => void socket?.destroy(),
    /** The newest message of a topic, or undefined. Throws when it does not match the protocol. */
    newest(topic: string): any {
      for (let i = lines.length - 1; i >= 0; i--) {
        if (!lines[i]!.includes(`"${topic}"`) || topicOf(lines[i]!) !== topic) continue;
        const parsed = parseLine(protocol, lines[i]!);
        if (!parsed.ok) throw new Error(parsed.error);
        return parsed.data;
      }
      return undefined;
    },
    stop() {
      child.kill("SIGKILL");
      socket?.destroy();
      server.close();
    },
  };
}

function topicOf(line: string): unknown {
  try {
    return JSON.parse(line).t;
  } catch {
    return undefined; // the token line may be anything
  }
}

/** Tries until `check` no longer throws, and gives back what it returned. After `ms` its last error counts. */
export async function until<T>(check: () => T | Promise<T>, ms = 8000): Promise<T> {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 40))) {
    try {
      return await check();
    } catch (e) {
      if (Date.now() > end) throw e;
    }
  }
}

/** Replaces a file in one step, so that a program watching it never reads half of it. */
export function replaceFile(path: string, data: string | Uint8Array): void {
  writeFileSync(`${path}.new`, data);
  renameSync(`${path}.new`, path);
}
