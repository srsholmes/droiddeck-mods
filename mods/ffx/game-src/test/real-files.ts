// bun game-src/test/real-files.ts <folder with FFX_Data/ and FFX2_Data/ unpacked from your own game>
// Fills game-files/ (git-ignored) through the real art.c, so the preview shows the page as the Thor will.
import { mkdirSync, mkdtempSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { archive } from "./archive.ts";
import { Memory } from "./memory.ts";

const raw = process.argv[2];
if (!raw) throw new Error("usage: real-files.ts <unpacked game files>");
const work = mkdtempSync(join(tmpdir(), "ffx-real-"));
const cache = join(import.meta.dir, "../../game-files/FFXDS/cache");
mkdirSync(join(work, "data"));
mkdirSync(cache, { recursive: true });
for (const name of ["FFX_Data", "FFX2_Data"]) {
  const files: Record<string, Buffer> = {};
  for await (const f of new Bun.Glob("**/*").scan(join(raw, name))) {
    if (/2d\/tex|menu(_us)?\/|mface_|kernel\//.test(f) && !/worldmap|abmap/.test(f)) files[f] = Buffer.from(await Bun.file(join(raw, name, f)).arrayBuffer());
  }
  writeFileSync(join(work, `data/${name}.vbf`), archive(files));
}
for await (const f of new Bun.Glob("*.bin").scan(join(import.meta.dir, "../../game/FFXDS/cache"))) writeFileSync(join(cache, f), "");

const src = join(import.meta.dir, "..");
const helper = join(work, "helper");
const cc = Bun.spawnSync([
  "cc",
  "-std=gnu11",
  "-O2",
  "-DSETTLE_MS=100u",
  ...["test/plat_fake.c", "game.c", "link.c", "art.c"].map((f) => join(src, f)),
  "-o",
  helper,
  "-lm",
  "-lpthread",
]);
if (cc.exitCode) throw new Error(cc.stderr.toString());
const m = new Memory();
m.field(241, "Macalania Woods", [{ slot: 0, name: "Tidus", hp: 520, mp: 12 }]);
writeFileSync(join(work, "memory.new"), m.file());
renameSync(join(work, "memory.new"), join(work, "memory"));
const server = createServer((s) => {
  s.setEncoding("utf8").on("data", (d: string) => {
    const art = d.split("\n").findLast((l) => /"t":"art".*"(ready|failed)","ready"/.test(l));
    if (!art) return;
    console.log(art, work);
    child.kill();
    process.exit();
  });
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const child = Bun.spawn([helper, join(work, "memory"), work, cache, String((server.address() as { port: number }).port)], { stderr: "inherit" });
