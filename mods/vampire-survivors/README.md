# Vampire Survivors companion

For the bottom screen while you play Vampire Survivors:

- **Build:** what your weapons can evolve into, what is still missing, and whether something is ready. If it is: when the next boss chest comes that can do it.
- **Level up:** comes up by itself with the game's level-up screen. The same cards, each with where it leads, and one marked when it clearly helps most. That mark is our opinion, not the game's.
- **Ahead:** a countdown to the next chest that can evolve, and the chests and swarms of the coming minutes.

An evolution you have never had shows as **?** until you tap it. Results the game hides are never listed.

It only reads. It changes nothing in the game, your save or your achievements. In co-op it follows player one.

**It runs on the Thor** (0.1.1, tested 28 December 2026 in a short run of Mad Forest). Evolving a weapon, opening a chest, and runs with hundreds of enemies are not tested yet. See [docs/device-test.md](docs/device-test.md).

## Install and undo

1. Import the `.ddcompanion` file in DroidDeck and turn it on for Vampire Survivors.
2. Start the game as always.

Turning it off removes both files it added: `version.dll` and `vampire-survivors-companion.log`.

## After a game update

The game part finds everything by name, so most updates should not matter. The page says when nobody has checked your version, and what it could not find.

## Working on it

`bun run check` in this folder. To see the page with the real art, put these files from your own install into `game-files/VampireSurvivors_Data/` (git-ignored) and run `bun scripts/render.ts <folder>`:

`resources.assets`, `sharedassets0.assets`, `globalgamemanagers.assets`, `globalgamemanagers.assets.resS`

The game part is built by `game-src/build.sh` and needs llvm-mingw. `src/game-part.test.ts` runs its reading code against a made-up game and notices a forgotten build. How it works and why: [docs/plan.md](docs/plan.md).
