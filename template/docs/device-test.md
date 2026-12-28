# Test on the Thor

What ran so far is in the README's status line. Stop at the first step that fails.

## 1. Back up the save

Copy the save's folder somewhere safe: write its path here. Then play in a spare save slot.

## 2. Install

1. Close the game. Add `my-game-<version>.ddcompanion` in DroidDeck and turn it on for My Game.
2. Start the game as always. It must appear as before.

## 3. Check, in this order

|     | Do                    | Should happen                                           |
| --- | --------------------- | ------------------------------------------------------- |
| 1   | Wait at the title     | The game runs as before. Setup shows the game's version |
| 2   | Load a save           | Run shows the same health and gold as the game          |
| 3   | Watch the game        | Same speed as without the companion, no stutter         |
| 4   | Bottom screen off, on | It comes back by itself                                 |
| 5   | Quit the game         | Steam shows Play again. The page waits for the game     |

**Freezes or stutters?** Turn the companion off, that is the most important result.

## 4. If something fails

Send a picture of the Setup screen and the file `mods/my-game-companion/companion.log` from the game's folder. Copy it before the next start, which empties it.

## 5. Turn it off

1. Close the game and turn the companion off in DroidDeck.
2. `mods/my-game-companion` must be gone from the game's folder.
3. Start the game once: it runs as before, with your save as you left it.
