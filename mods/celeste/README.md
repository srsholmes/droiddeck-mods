# Celeste companion

Celeste has no map. Now it does: the chapter as you explored it, drawn on the bottom screen from your own game, with the strawberries you still miss.

**It has never run on the Thor or with the real game.** Checked on a Mac: the page with the game's real maps and pictures, the game side with a small stand-in game. Follow [docs/device-test.md](docs/device-test.md) the first time.

| Screen      | Shows                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Map**     | the room you are in and the ones you have seen; drag it, or tap **All rooms**. Deaths and minutes in this room, berries, golden berry |
| **Berries** | each section's strawberries, found and missing. Tap a missing one to see its room. Cassette, heart and golden berry, found or not     |
| **Journal** | every chapter you reached: berries, cassette, crystal hearts                                                                          |
| Settings    | show the whole map, offer tips, and how far the connection got                                                                        |

- **Calm**: dim while you play, brighter when you pause. Nothing moves, flashes or makes a sound when you die.
- **Stuck?** After 12 deaths in one room a quiet button offers a tip for what the room is made of. Tips are our opinion.
- **No spoilers**: rooms you have not seen, sections ahead and chapters ahead stay hidden. **Show the whole map** opens the rooms and section names. A missing berry's room shows only when you tap it.
- **Rooms from before the companion**: Celeste does not keep them. The map starts with what your save can prove (berries taken, checkpoints reached) and grows as you play.
- It only reads. Nothing in your game or save changes, and it presses nothing for you.

## Install and undo

Turn the companion on in DroidDeck. It adds `DroidDeckCeleste.exe` and the folder `DroidDeckCeleste/` to the game's folder, and DroidDeck starts that program instead of `Celeste.exe`. It loads the untouched game and runs it. Turn the companion off and both are gone.

It does not use Everest and does not work together with it: DroidDeck can start only one of them.

After a game update it keeps working, or the part that no longer fits turns itself off and Settings names it.

## Working on it

`bun run check` here after every change. To see the game's art in the preview, put your own copy of the game's `Content` folder in `game-files/` (git-ignored) and add `"files":true` to a fixture's `hello` line for the moment.

The game side is C#: `game-src/build.sh` says what it needs, builds the starter, and tests it with a stand-in game. How and why it works this way: [docs/plan.md](docs/plan.md).
