// Checks every line an exporter test wrote against src/protocol.ts: bun check-lines.ts <file>
import { parseLine } from "@mods/kit";
import { protocol } from "../src/protocol.ts";

const file = process.argv[2]!;
const lines = (await Bun.file(file).text()).trim().split("\n");
const seen = new Set<string>();
for (const line of lines) {
  const message = parseLine(protocol, line.replace(/^HADESDS:/, ""));
  if (!message.ok) throw new Error(`${message.error}\n in ${line.slice(0, 300)}`);
  seen.add(message.env.t);
}
const missing = Object.keys(protocol.topics).filter((t) => !seen.has(t));
if (missing.length) throw new Error(`never sent: ${missing.join(", ")}`);
console.log(`${lines.length} lines follow the protocol`);
