# Hades

[← All companions](../../README.md#the-companions)

Your boons, health, doors and offers on the bottom screen while you play. It also says which door, which boon, what you are building towards and what the boss does; a switch turns these hints off. It changes nothing in your save. If you choose it in Setup, it hides parts of the game's own display while the companion is connected.

**Status: it ran on the Thor on 28, 29 and 31 December 2026** at 59 to 60 frames a second. Hiding money, boons, health and the call on the game's own screen works through rooms, a fight, Death Defiance, death, the House, pause and quitting to the title, and each part comes back when asked. The House, run, boon list, doors, a hammer offer and pause matched the game, with **Hints** on and off. The new picks ran on 31 December 2026: a god's boon, a hammer and a Chaos offer matched the game. On 1 January 2027 all the bosses from Megaera to Hades, their health and where the fight changes, the way on after them, and a boon offer with hints off matched the game on a SteamOS handheld and a Windows PC. The card before a harder boss (Extreme Measures) now says that the harder one waits and no longer gives the usual health; seen the same day in all four regions, from edited copies of a save. In the last three, one level of Extreme Measures too low for that region still gave the usual health, as it should. The harder fights were tested that day too, one in each region, from edited copies of a save: health, bars and marks matched the game in all four. Three were fought until the boss was beaten, the one in the second region down to 8%. That fight showed that the page missed the other name some bosses get at later meetings; it has it now. Not tested in the game: the harder versions of the other two bosses that can wait in Tartarus.

## Screenshots

Taken with **Hints** on.

<img src="docs/screenshots/both-screens.jpg" alt="Hades on both screens: a chamber above, what each door can do for your build below" width="480">

<img src="docs/screenshots/boon-choice.jpg" alt="Hades on both screens: a choice of three boons from Poseidon above, the same three below with the best pick marked and why" width="480">

**Choosing a boon**: the same three choices, the best pick, and what each one does for your build.

<img src="docs/screenshots/clean-screen.jpg" alt="Hades with money, boons, health and the call only on the bottom screen" width="480">

**A clean game screen**: money, boons, health and the call are only on the bottom screen. You choose that in Setup.

<img src="docs/screenshots/run.jpg" alt="The run: your boons and which gods to look for" width="400">
<img src="docs/screenshots/build.jpg" alt="The recommended combo and the boon to get next" width="400">

## What it shows

- **Run:** weapon, your five slots, health, Call, Death Defiances and Obols.
- **Doors:** the reward on each open door, as the game shows it.
- **Offer:** the three choices in the game's order, with rarity, slot and what one would replace.
- **Boons**, in place of Build with hints off: everything you hold, with rarity and level. Also shown when you pause.
- **Boss:** during the fight, the name and health bar, with your own state below.
- **Setup:** how far the connection got, the switch for hints, and where to show things.

**Hints** are on. Turn them off in Setup to see only what the game itself shows. They add:

- **Doors:** what each open door can do for your build.
- **Offer:** a reason for each choice, and a best pick when one is clearly ahead. See [Picks](#picks).
- **Build:** the Duo or Legendary boon to aim for and what is still missing. It follows your weapon's Aspect and the boons you hold. Also shown when you pause.
- **Boss:** its health as a number and where the fight changes, with tips for Megaera. Before the fight it names a boss only if you have met it; which Fury it is shows once her door is open.
- **Run:** the boon to look for next.

**Where to show it**, in Setup, is for money, boons, and health with the Call. Each starts on **Both**.

- **Top** leaves it out of this page.
- **Bottom** hides it on the game's own screen during a run. Health and money then stay in view here, in a strip below every other screen. Everything comes back within 15 seconds when the page or DroidDeck goes away.
- **Money** takes the other resources and the rerolls with it.
- **Boons** is the column of slots on the left. The keepsake, a companion and boons without a slot stay, and so does the game's own boon list.
- **Health** takes armour, Death Defiances and the Call with it. Cast ammo stays.

## Picks

Every boon and Daedalus hammer has a rating, and each of the 24 Aspects has a way to play: which boons, hammers and combos suit it. Both come from published player guides, checked against the game's own rules. Where guides are silent, the rating follows from what the choice does.

A pick weighs how strong the choice is, how well it suits your Aspect, its rarity, whether it brings a Duo or Legendary boon closer, and what you lose when it replaces something. With two choices about even, neither is marked.

Boons that defend, and the build for Zagreus' spear, are the least certain. So are the combos for Rama and Zagreus' fists. Chaos curses have no rating, but one that costs life when you attack or brings more foes is never the best pick.

## Needs

DroidDeck with bottom-screen companions, and Hades from Steam (app 1145360), Windows version. Written against Steam build 10929685; the waiting screen shows your build beside it.

## Install

1. **Back up your saves**: DroidDeck, Hades' settings, **Game saves**, export.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- hades
   ```

   No terminal? Download [hades.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/hades.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Hades.
4. Start the game.

To update, turn the companion **off** first, then do steps 2 and 3 again. Has the game been updated since you turned it on? Then follow [Updates](#updates) first.

## If something fails

The waiting screen shows which step is missing. Open an issue with a picture of it and `HadesDS.log` from the game's folder. Without that file, Steam started the game without our launcher.

## Undo

Close the game, then Hades' settings, **Bottom-screen companion**, **Off**. That puts the game's own `RoomManager.lua` back. `HadesDS.log` may stay in the game's folder and can be deleted, as can `HadesDS-hide.lua` after a crash.

## Updates

**Turn the companion off before** a game update, before Steam verifies files, and before importing a new version of this package. Then turn it on again.

**Updated already?** The page then says "The mod does not answer", and turning the companion off puts the old script over the new one. So:

1. Turn the companion **off**.
2. In Steam, **verify the game's files** and wait until it is done.
3. Turn the companion **on** again.

**Reinstalled DroidDeck, or cleared its data, while the companion was on?** DroidDeck has then forgotten what it changed. With the companion off, delete the folder `Content/Mods/HadesDS` in the game's folder and verify the files in Steam before you turn it on.

## How it works

1. DroidDeck copies the game's `Content/Scripts/RoomManager.lua` aside and puts a two-line stub in its place, which loads that copy and then `Exporter.lua`.
2. `Exporter.lua` looks at the game ten times a second and prints one line of JSON per topic when it changes, and again about every ten seconds in case a line got lost. It replaces no game function and uses only locals (the game saves stray globals). After three errors in a row it stops for good.
3. `HadesDS.exe` starts the untouched `Hades.exe` beside it, reads what it prints and passes our lines to DroidDeck. One thread only empties the pipe, so the game never waits for the network. It writes `HadesDS.log` in the game's folder.
4. The other way round, `HadesDS.exe` puts the parts you want on the bottom only into `HadesDS-hide.lua` in the game's folder: known words, nothing else. `Exporter.lua` looks at it twice a second and makes those parts invisible; the game goes on drawing them. The file goes when the page or the link does. After three errors in a row only the hiding stops, and everything is shown again.

The page, the advice and the messages are shared with Hades II: [`packages/hades`](../../packages/hades).

## Working on it

```sh
LLVM_MINGW=<folder> mods/hades/game-src/build.sh              # game/bin/HadesDS.exe; built with llvm-mingw 20261104
uv run --with lupa python mods/hades/tests/run.py             # launcher, exporter on Lua 5.1 to 5.3, install and undo
uv run --with lupa python mods/hades/tests/run.py --scripts <game>/Content/Scripts    # also your own copy of the scripts
python3 mods/hades/tests/launcher_test.py mods/hades          # the built HadesDS.exe itself; needs wine and mingw-w64, runs in CI
```

The version is in `companion.json`, `Exporter.lua` and `launcher.c`; the install test checks that they and the built program agree. `bun run check` and `bun run pack` here build the page and the package.

Licences: [NOTICES.md](NOTICES.md).
