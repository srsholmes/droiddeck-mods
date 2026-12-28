# Celeste

Celeste has no map. Now it does: the chapter as you explored it, drawn on the bottom screen from your own game, with the strawberries you still miss.

**Status: 0.1.0 ran on the Thor on 28 December 2026, at 59.9 fps.** Room, map, berries and journal matched the game, and the explored map survived the game being killed. 0.1.1 has new code for the link, and 0.1.2 no longer shows a crystal heart for Farewell, where only a fake one exists. Neither has run on the Thor, only on a Mac: the page with the game's real maps and pictures, the game side with a small stand-in game. Not tried yet: a second chapter in one session, B-sides, long sessions, Farewell.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Celeste on both screens: the game above, the chapter map below" width="480">

<img src="docs/screenshots/berries.jpg" alt="Strawberries found and missing, by checkpoint" width="400">
<img src="docs/screenshots/journal.jpg" alt="The journal: strawberries and deaths by chapter" width="400">

## What it shows

| Screen      | Shows                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Map**     | the room you are in and the ones you have seen; drag it, or tap **All rooms**. Deaths and minutes in this room, berries, golden berry |
| **Berries** | each section's strawberries, found and missing. Tap a missing one to see its room. Cassette, heart and golden berry, found or not     |
| **Journal** | every chapter you reached: berries, cassette, crystal hearts                                                                          |
| **Setup**   | the gear: show the whole map, offer tips, and how far the link got                                                                    |

- **Calm**: dim while you play, brighter when you pause. Nothing moves, flashes or makes a sound when you die.
- **Stuck?** After 12 deaths in one room a quiet button offers a tip for what the room is made of. Tips are our opinion.
- **No spoilers**: rooms you have not seen, sections ahead and chapters ahead stay hidden. **Show the whole map** opens the rooms and section names. A missing berry's room shows only when you tap it.
- **Rooms from before the companion**: Celeste does not keep them. The map starts with what your save can prove (berries taken, checkpoints reached) and grows as you play.
- It only reads. Nothing in your game or save changes, and it presses nothing for you.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of Celeste. Made for 1.4.0.0; in another version a part that no longer fits turns itself off, and Setup names it.
- Not together with Everest: DroidDeck can start only one of them.

## Install

1. Back up your saves: copy the folder `Saves` out of Celeste's folder.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- celeste
   ```

   No terminal? Download [celeste.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/celeste.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Celeste.
4. Start the game and enter a chapter.

To update, do steps 2 and 3 again.

It adds `DroidDeckCeleste.exe` and the folder `DroidDeckCeleste/` to the game's folder, and DroidDeck starts that program instead of `Celeste.exe`. It loads the untouched game and runs it.

## If something fails

Open an issue with a picture of the Setup screen and `DroidDeckCeleste/companion.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Turn the companion off in DroidDeck. That removes `DroidDeckCeleste.exe` and `DroidDeckCeleste/`; `Celeste.exe` was never changed.

## Working on it

`bun run check` here after every change, `bun run pack` for the package. To see the game's art in the preview, put your own copy of the game's `Content` folder in `game-files/` (git-ignored) and add `"files":true` to a fixture's `hello` line for the moment.

The game side is C#: `game-src/build.sh` says what it needs, builds the starter, and tests it with a stand-in game. Licences: [NOTICES.md](NOTICES.md).
