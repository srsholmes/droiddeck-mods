# Session: Skate Sim

[← All companions](../../README.md#the-companions)

![Session: Skate Sim on the top screen; below it the companion with the city from above, the skater and the way to the next mission](docs/screenshots/both-screens.jpg)

Bottom-screen companion for the Steam version of Session: Skate Sim (861650).

**Status: 0.3.1 ran on the Thor in the real game, in Philadelphia and San Francisco.** Made for the build of September 2026 (25126913).

## What it shows

Three pages, and Setup behind the wheel:

- **Map.** The whole level from above, all of it from the start: houses with their shadows, streets, squares, lawns, trees and fountains, and what is skated in detail the closer you get, such as steps, ledges, benches and rails. Houses and trees turn see-through when you come close. You are on it, with where you are going and the way you came. One finger moves it, two zoom from the whole city to one staircase, and the round button follows you again.
  - **Your missions** are on it: the one you track in red with a star, a line to it, and an arrow with the distance when it is off the screen; the others with their number on the Tasks page. Tap one for what to do next. Small bubbles are missions that somebody here has for you and you don't have yet.
  - **Trick spots**, once you ask for them: what it is (steps, rail, ledge, manual, bank), how many of its tricks you did, and close up an arrow from where one takes off to where one has to come down.
  - Named places, ways to other levels, and the skate shop. The names of whole squares and parks are written large, for finding your way; they stand at the game's own stops and say nothing about where a spot is. The pin button marks the place where you stand, with a name from a list.
  - A level is read at every visit: one to three minutes while you skate. The map of the last visit shows at once until then. Where it takes long you see what there is so far, and Setup says when reading has to wait. Levels others made work too; of a very large one the smallest things are left out.
- **Tasks.** Your missions as the game tells them, with every step, and where they take place. The tracked one is first. Below them, what people in this level have to give.
- **Spots.** A quiz. The game knows tricks that somebody once did at the real place, and counts when you do one too. How much is told is up to you, here or in Setup:
  - **Hidden**: only how many spots and tricks there are. This is how it starts.
  - **Show spots**: where they are, and "3 of 10 done. Can you do the rest?" The game's names for spots often tell the trick or who did it; those words are left out.
  - **Reveal tricks**: who did what, and in which video. Each spot also has a button that reveals only its own.

  What you did is always told in full at a spot that is shown, and when you do another one, the page says so. Only the levels in New York, San Francisco and Philadelphia have such tricks; the page says so for the others. Some have no place in the game's list: they are together under "Lines, anywhere".

There are no scores and no advice. The page keeps the levels it read, your pins, and what it was last told about missions and tricks, so that you can look with the game closed. When it gets too much, the levels you have not been in for longest go first. Missions from last time say that they are. **Clear maps and pins** in Setup empties it all; what a running game tells is then kept again.

It only reads. It changes nothing in the game, your saves or your achievements. If DroidDeck is not listening, the game goes on as always.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game (app 861650). A version nobody has checked is said in Setup.
- No mod loader. It replaces no file of a mod, and the launch options stay as they are, `-dx11` too.

## Install

1. Back up your saves: copy `steamapps/compatdata/861650/pfx/drive_c/users/steamuser/AppData/Local/SessionGame/Saved/SaveGames` somewhere safe.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- session
   ```

   No terminal? Download [session.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/session.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Session.
4. Start the game and skate.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the Setup page (the wheel) and `SESSIONDS/SESSIONDS.log` from the game's folder. Copy it before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. Steam then starts `SessionGame.exe` itself again, and the folder `SESSIONDS` is removed.

## Working on it

`bun run check` in this folder. `bun scripts/fixtures.ts` writes the made-up situations in `fixtures/`, `bun scripts/art.ts` paints the wall, the paper and the tape, `bun scripts/render.ts <folder>` makes a picture of every screen.

The game part is a helper that DroidDeck starts in place of `SessionGame.exe`. It starts the game and reads its memory from outside. Everything it knows about the game is in `game-src/fields.h`. It is built by `game-src/build.sh` and needs mingw-w64. `src/game-side.test.ts` runs it against a made-up game and notices a forgotten build.

Licences: [NOTICES.md](NOTICES.md).
