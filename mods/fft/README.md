# FINAL FANTASY TACTICS - The Ivalice Chronicles

Bottom-screen companion for the enhanced version on Steam (1004640).

**Status: 0.1.2. 0.1.1 had its first run on the Thor on 2026-12-28; what 0.1.2 changed has only been tested on a Mac.** The start, portraits, turn order, health, conditions and jobs matched the game in the first story battle, at 60 frames a second. In 0.1.1 a won battle went back to the Party page. Random battles and long sessions are not tested yet. What to check first: [docs/device-test.md](docs/device-test.md).

## What it shows

- **Battle:** every enemy next to the unit whose turn it is: health, how the star signs match, and how often a plain attack lands from the front, the side and the back. The best match is chosen for you; tap another. The top line shows the next turns and the spells about to land.
- **Party:** each character's job tree with levels, which job opens next and what is missing.
- **Setup:** which parts work, and why one doesn't.

Names and portraits come from your own game's files and are read while you play. If that fails, the page shows job names and initials instead.

"Best match" means the best pair of star signs, then the lowest health. It knows nothing of distance, height or your ability.

## Needs

- DroidDeck with bottom-screen companions.
- The game's build 1.5.2 (Steam build 24304444). On any other build it says so and reads nothing.

## Install

1. **Back up your save**, see [docs/device-test.md](docs/device-test.md).
2. Close the game, add `fft-0.1.2.ddcompanion` in DroidDeck and turn it on for the game. Your launch options stay as they are.
3. Start the game from Steam as always.

`FFTDS.exe` starts the game, then reads it from outside. It can't write to the game or your saves, and it is no mod loader.

## Not in it yet

- Poaching, steal chances, missable things, and the hit chance of a chosen ability.
- The classic version of the game.
- Names in other languages: they are always English.

## Undo

Close the game and turn the companion off in DroidDeck. The swap is undone and the `FFTDS` folder is deleted. If the folder is still in the game's folder, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, `bunx vitest run mods/fft` from the root (the reader's tests need clang), and `game-src/build.sh` after a change to `game-src/` (needs mingw-w64). Plan and reviews: [docs/](docs/plan.md). Sources and licences: [NOTICES.md](NOTICES.md).
