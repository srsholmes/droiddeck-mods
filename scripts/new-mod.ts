// bun run new <id> "<Game Name>" <steam app id> <port>: copies template/ to mods/<id>.
import { cp, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const [id = "", name = "", steam = "", port = ""] = process.argv.slice(2);
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || !name || !/^\d+$/.test(steam) || !/^2\d{4}$/.test(port)) {
  console.error('usage: bun run new <id> "<Game Name>" <steam app id> <port 20000-29999>');
  process.exit(2);
}
const dir = join(root, "mods", id);
if (existsSync(dir)) throw new Error(`mods/${id} already exists`);
for (const other of await readdir(join(root, "mods"))) {
  const file = Bun.file(join(root, "mods", other, "companion.json"));
  if ((await file.exists()) && (await file.text()).includes(`127.0.0.1:${port}`)) throw new Error(`port ${port} is taken by mods/${other}`);
}
await cp(join(root, "template"), dir, { recursive: true, filter: (p) => !/\/(node_modules|dist)$/.test(p) });
await cp(join(dir, "game/mods/my-game-companion"), join(dir, `game/mods/${id}-companion`), { recursive: true });
await Bun.$`rm -r ${join(dir, "game/mods/my-game-companion")}`;
for (const file of await Array.fromAsync(new Bun.Glob("**/*.{json,ts,tsx,css,html,md,txt}").scan(dir))) {
  const path = join(dir, file);
  const text = await Bun.file(path).text();
  await Bun.write(
    path,
    text
      .replaceAll("my-game", id)
      .replaceAll("My Game", name)
      .replace('"steam": 480', `"steam": ${steam}`)
      .replace("(480)", `(${steam})`)
      .replace(":20000", `:${port}`)
      .replace("../tsconfig.base.json", "../../tsconfig.base.json"),
  );
}
await Bun.$`bun fmt ${dir}`.quiet();

// its row in the README's table, sorted by folder
const readme = join(root, "README.md");
const lines = (await Bun.file(readme).text()).split("\n");
const end = lines.indexOf("<!-- prettier-ignore-end -->");
const picture = `<a href="mods/${id}"><img src="mods/${id}/docs/screenshots/both-screens.jpg" alt="${name} on both screens" width="220"></a>`;
const row = `| ${picture} | **[${name}](mods/${id})**<br>What it shows | \`${id}\` |`;
const later = lines.findIndex((line, i) => i < end && line.startsWith('| <a href="mods/') && line > row);
lines.splice(later < 0 ? end : later, 0, row);
await Bun.write(readme, lines.join("\n"));

console.log(`mods/${id} is ready, with a row in README.md. Next: bun install, then cd mods/${id} && bun run check`);
