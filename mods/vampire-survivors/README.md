# Vampire Survivors

Bottom-screen companion for the Steam version of Vampire Survivors (1794680).

**Status: 0.1.3. Version 0.1.1 ran on the Thor on 28 December 2026** in a short run of Mad Forest: clock, level, kills, weapons, chest times and four level-ups matched the game, at 59.9 frames a second. 0.1.3 has not run there yet: it adds the rounds of an Endless run, says which chests may not drop, remembers what a reroll took away, and goes on without the cards when a game update renames them. The **Hints** switch has only been tried on a Mac. Not tried in the game: evolving a weapon, opening a chest, Endless, and late runs with hundreds of enemies.

## Screenshots

Taken with **Hints** on, as installed.

<img src="docs/screenshots/both-screens.jpg" alt="Vampire Survivors on both screens: a level-up above, what each choice needs to evolve below" width="480">

<img src="docs/screenshots/build.jpg" alt="The build: which weapons can evolve and what they need" width="400">

## What it shows

- **Build:** your weapons and passives with their levels, the slots, the clock, level, kills and gold.
- **Level up:** comes up by itself with the game's level-up screen: the same cards, and the level each would bring.
- **Setup:** how far the connection got, the log file, and the switch for hints.

**Hints** are on. Turn them off in Setup to see only what the game itself shows. They add:

- **Build:** what your weapons can evolve into, what is still missing, and whether something is ready. If it is: when the next boss chest comes that can do it.
- **Level up:** where each card leads, and one marked when it clearly helps most. That mark is our opinion, not the game's.
- **Ahead:** a countdown to the next chest that can evolve, and the chests and swarms of the coming minutes.

An evolution you have never had shows as **?** until you tap it. Results the game hides are never listed. In co-op it follows player one.

It only reads. It changes nothing in the game, your save or your achievements.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game. Made for build 27500607. The game part finds everything by name, so most updates should not matter; the page says when nobody has checked your version, and the log names what it could not find.
- No mod loader. Another mod that also needs `version.dll` cannot be used together with this one.

## Install

1. Back up your save: copy the folder `steamapps/compatdata/1794680/pfx/drive_c/users/steamuser/AppData/Roaming/Vampire_Survivors_*` somewhere safe. This path has not been checked on the Thor.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- vampire-survivors
   ```

   No terminal? Download [vampire-survivors.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/vampire-survivors.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Vampire Survivors.
4. Start the game and begin a run.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the page and `vampire-survivors-companion.log` from the game's folder. Copy the log before the next start, which empties it. An empty log means the game did not load `version.dll`.

## Undo

Turn the companion off in DroidDeck. That removes both files it added to the game's folder, `version.dll` and `vampire-survivors-companion.log`; nothing stays behind. If the game does not start at all, delete `version.dll` by hand.

## Working on it

`bun run check` in this folder. To see the page with the real art, put these files from your own install into `game-files/VampireSurvivors_Data/` (git-ignored) and run `bun scripts/render.ts <folder>`:

`resources.assets`, `sharedassets0.assets`, `globalgamemanagers.assets`, `globalgamemanagers.assets.resS`

The game part is built by `game-src/build.sh` and needs llvm-mingw. `src/game-side.test.ts` runs its reading code against a made-up game and and its `main.c` against made-up failures, and notices a forgotten build.
