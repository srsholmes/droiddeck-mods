# Celeste

Celeste has no map. Now it does: the chapter as you explored it, drawn on the bottom screen from your own game, with the strawberries you found there.

**Status: 0.1.0 ran on the Thor on 28 December 2026, at 59.9 fps.** Room, map, berries and journal matched the game, and the explored map survived the game being killed. 0.1.1 has new code for the link, and 0.1.2 no longer shows a crystal heart for Farewell, where only a fake one exists. Neither has run on the Thor, nor have the Hints switch and the large rooms that open as you walk them, only on a Mac: the page with the game's real maps and pictures, the game side with a small stand-in game. Not tried yet: a second chapter in one session, B-sides, long sessions, Farewell.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Celeste on both screens: the game above, the chapter map below, with Hints on" width="480">

<img src="docs/screenshots/berries.jpg" alt="Strawberries found and missing, by checkpoint, with Hints on" width="400">
<img src="docs/screenshots/journal.jpg" alt="The journal: strawberries and deaths by chapter, with Hints on" width="400">

## What it shows

| Screen      | Shows                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Map**     | the room you are in and the ones you have seen; drag it, or tap **All rooms**. Deaths and minutes in this room, berries, golden berry |
| **Berries** | the strawberries you found, by the sections you have been in, and the cassette, heart and golden berry once you have them             |
| **Journal** | every chapter you reached: berries, cassette, crystal hearts. The total of berries once its A-side is finished, as in the game        |
| **Setup**   | the gear: the Hints switch, and how far the link got                                                                                  |

- **Calm**: dim while you play, brighter when you pause. Nothing moves, flashes or makes a sound when you die.
- **No spoilers**: rooms you have not seen, sections ahead, chapters ahead and berries you miss stay hidden. A room larger than the screen shows as far as you have had it on screen, and false walls stay closed, also under **All rooms**.
- **Rooms from before the companion**: Celeste does not keep them. The map starts with what your save can prove (berries taken, checkpoints reached) and grows as you play. Of a large room you were in while the page was not open, it shows nothing until you are there again.
- It only reads. Nothing in your game or save changes, and it presses nothing for you.

**Hints** are off until you turn them on in Setup, and the choice is kept. They add:

- how many berries each section holds; tap one you miss to see its room. Also whether there is a cassette, heart or golden berry
- after 12 deaths in one room, a quiet **Stuck?** button with a tip for what the room is made of. Tips are our opinion, and **Offer tips** turns them off
- rooms larger than the screen in full, as soon as you enter them
- a further switch, **Show the whole map**, that opens the rooms and section names ahead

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
