# Grand Theft Auto: San Andreas - The Definitive Edition

Bottom-screen companion for the Steam version (1547000).

**Status: 0.1.0, never run on the Thor.** It was built and checked on a Mac: with the real game files, but with a made-up running game. What to check first: [docs/device-test.md](docs/device-test.md).

## What it shows

- **Map:** the whole of San Andreas with you on it, the game's own markers, and one place to go with its distance: your waypoint, or the mission's marker. With the police after you it points to the nearest Pay 'n' Spray.
- **Status:** money, health, armour, wanted level, time, and every weapon with its bullets.
- **Hunt:** how many tags, snapshots, horseshoes and oysters are left. Their places stay hidden until you turn on "Show me where".
- **Setup:** how far the start got, what works, and what the reading costs.

Map, icons, paintings and letters come from your own game's files. If they can't be read, the page draws its own simpler ones and Setup says why.

## Good to know

- The whole map is visible from the start, also what the story has not opened yet.
- Hunt counts what is in the world now. Early in a story that can be fewer than the game has.
- Only the Steam version. Another build works as far as its values are found; Setup lists what is missing.

## Install

1. **Back up your save**, see [docs/device-test.md](docs/device-test.md).
2. Close the game, add `gta-sa-0.1.0.ddcompanion` in DroidDeck and turn it on for the game.
3. Start the game from Steam as always. The Rockstar launcher opens as before.

`GTASADS.exe` starts the game, then reads it from outside. It can't write to the game, the launcher or your saves, it loads nothing into them, and it is no mod loader. It is for the single-player game; there is no online part.

## Undo

Close the game and turn the companion off in DroidDeck. The swap is undone and the `GTASADS` folder is deleted. If the folder is still there, delete it by hand; no game file is in it.

## Not in it yet

District names, mission names, gang territory, the 100 % list, a trail of your last drive.

## Working on it

`bun run check` here, `bunx vitest run mods/gta-sa packages/gta-de` from the root (the helper's tests need a C compiler), and `game-src/build.sh` after a change to `game-src/` or `packages/gta-de/native/` (needs mingw-w64). For the preview with the game's art put your own `map.bin` and `art.bin` into `game-files/GTASADS/`. Plan and reviews: [docs/](docs/plan.md). The code shared with the other two games: [packages/gta-de](../../packages/gta-de/README.md). Sources and licences: [NOTICES.md](NOTICES.md).
