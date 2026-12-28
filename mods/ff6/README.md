# Final Fantasy VI

A bottom-screen companion for FINAL FANTASY VI Pixel Remaster (Steam 1173820).

- **Map**: the room you are in, lit around the party. Chests that are still shut glow. It counts what is left in the room and in the whole place, and warns before a place closes for good. Tap the map for the whole room.
- **Fight** (comes up by itself): the enemy's HP and weaknesses, the strongest attack that hits a weakness and that somebody has the MP and the command for (it does not know about Silence and the like), and what can be stolen. Some bosses have a short tip behind a tap; the tips are our opinion, the rest is game data.
- **Magic**: what each member's esper teaches, how far along it is and how much Magic AP is left.

It only reads. It changes nothing in the game, the save or the settings, and sends nothing anywhere except to DroidDeck on the same device.

**Status: 0.1.2. Version 0.1.1 ran on the Thor on 28 December 2026**: the map follows the party, a fight shows HP, weaknesses and what can be stolen, and the map comes back after a win; 59.6 frames a second with it on. 0.1.2 itself has not run there yet. Not tried in the game: opening a chest, stealing, espers, bosses, long sessions. What to check: [docs/device-test.md](docs/device-test.md).

## Install and undo

Import the `.ddcompanion` file in DroidDeck and turn it on for the game. That puts `version.dll` and `ff6-companion.log` in the game's folder and sets `WINEDLLOVERRIDES=version=n,b`. Turning it off removes all of it. No mod loader is needed.

If you use another mod that also needs `version.dll`, the two cannot be used together.

## How it works

`version.dll` is a small library written for this companion ([game-src/](game-src)). The game loads it because Windows games look for that system library in their own folder first; it hands every real call on to the real one. It then reads the running game twice a second between two frames, through the functions the game's engine exports, and looks everything up by name. If a name is missing, that one detail is missing on the page. If the game closes within 20 seconds three times in a row, or reading keeps failing, it stops reading and the page says so.

Names, maps, portraits, enemies and backdrops are read by the page from your own copy of the game ([src/unity/](src/unity)). None of them are in this repository or in the package.

## Working on it

```
bun run check              # in this folder
bunx vitest run mods/ff6   # from the root: also runs game-src/reader.c against a made-up game (needs cc)
game-src/build.sh          # after changing game-src: needs llvm-mingw
```

The check runs without the game: `scripts/stand-in.ts` first writes made-up game files (invented names, rooms and pictures) into the git-ignored
`game-files/`, and the fixtures ask for those. `map-no-game-files` shows the page when the files can't be read. The pictures land in `dist/shots/`.

For the real look, put your game's bundles (or links to them) in `game-files/FINAL FANTASY VI_Data/StreamingAssets/aa/StandaloneWindows64/` and run
`bun scripts/render.ts <output folder>`. The made-up files lie beside them without harm. Those pictures contain the game's art: do not commit them.

English only for now: the names come from the game's English text file.
