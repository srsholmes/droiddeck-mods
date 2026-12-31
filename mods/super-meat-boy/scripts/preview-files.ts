// Fills game-files/ (git-ignored) with a made-up gamedata.dat and save, so the preview has level names and A+ times.
// Nothing in it is the game's: names and times are invented. Usage, in the mod's folder: bun scripts/preview-files.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHAPTERS } from "../src/data/chapters.ts";
import { madeUpArchive } from "../src/logic/archive.fake.ts";
import { recordOf } from "../src/logic/levels.ts";

const FILES = ["Forest", "Hospital", "SaltFactory", "Hell", "Rapture", "DrFetus", "Bandage"];
const FIRST = ["Rusty", "Long", "Crooked", "Quiet", "Narrow", "Broken", "Windy", "Double", "Slippery", "Tall"];
const LAST = ["Ladder", "Corridor", "Chimney", "Shortcut", "Elevator", "Staircase", "Pendulum"];

const files = Object.fromEntries(
  CHAPTERS.map((c, i) => {
    const level = (kind: string, world: number, n: number, warp?: number) => {
      const id = recordOf({ chapter: c.number, world, level: n })!;
      return `${kind}\r\n{\r\n\tname = "${world < 2 ? `${FIRST[id % 10]} ${LAST[id % 7]}` : "some name"}";\r\n\tpar = ${world < 2 ? (8 + ((id * 37) % 90) / 5).toFixed(1) : "5.0"};\r\n\tid = ${id};\r\n${warp ? `\twarpid = ${warp};\r\n` : ""}}\r\n`;
    };
    const worlds = [0, 1].flatMap((world) =>
      Array.from({ length: c.size }, (_, n) =>
        level(world ? "altlevel" : "normlevel", world, n, c.warpZones && n % 9 === 4 ? world * 2 + (n > 9 ? 2 : 1) : undefined),
      ),
    );
    const zones = Array.from({ length: c.warpZones * 3 }, (_, n) => level(`warp${Math.floor(n / 3) + 1}level`, 2 + Math.floor(n / 3), n % 3));
    return [`Levels/${FILES[i]}.chapter`, [...worlds, ...zones].join("")];
  }),
);

const save = Buffer.alloc(7336);
[1, 0b11, 1873, 600].forEach((n, i) => save.writeUInt32LE(n, 4 * i));
for (let id = 0; id < 600; id++) save.writeFloatLE(1e8, 136 + 12 * id);
save.set([18, 3, 6, 0, 4, 0, 1], 28);
save.set([7, 0, 1, 0], 40);
for (const id of [...Array(18).keys(), 20, 21, 25, 52, 53, 54, 55, 56, 57, 58]) {
  save.writeFloatLE(6 + ((id * 53) % 97) / 5, 136 + 12 * id);
  save.writeUInt32LE(id % 3 ? 2 : 3, 140 + 12 * id);
}

const out = join(import.meta.dirname, "../game-files");
mkdirSync(join(out, "UserData"), { recursive: true });
writeFileSync(join(out, "gamedata.dat"), madeUpArchive(files));
writeFileSync(join(out, "UserData/savegame.dat"), save);
