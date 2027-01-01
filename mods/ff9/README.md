# Final Fantasy IX

[← All companions](../../README.md#the-companions)

A DroidDeck bottom-screen companion for the Steam version (app 377840) with [Memoria](https://github.com/Albeoris/Memoria).

**Status: 0.1.8. The Boost tab ran on the Thor on 30 December 2026:** Speed, No random fights and Constant fights work, and the buttons grey out where the game can't take them. **0.1.7 ran there on 29 December** with Memoria v2026.10.31, Moguri, the 2K videos and the HD chocographs: world map, party and story place match the game, the **Hints** and **Best move** switches work both ways, and the frame rate is the same as without it. Ordinary fights were tried there on 28 December. The first start copies the game's pictures, once. **On 1 January 2027, with edited copies of a save:** two bosses, one early and one from the middle of the game (name, level, weaknesses, steals, whose turn it is, and the page after a win and after a fight the story ends); the Blood Sword against the undead, where Attack heals the enemy and the page never suggests it; the equipment of a later party member; and the boosters **Battle help** and **9999 damage**. Not tried yet: a boss from late in the game, one that can't be hurt, a place that turns weapon strength around, and the other boosters.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Final Fantasy IX on both screens: a fight above, the enemy's weakness and what is left to steal below, with Hints on" width="480">

The fight above is with **Hints on**.

<img src="docs/screenshots/party.jpg" alt="What each piece of gear still teaches Vivi" width="400">
<img src="docs/screenshots/now.jpg" alt="Who has nearly learned something" width="400">
<img src="docs/screenshots/boost.jpg" alt="The Boost tab with Speed switched on" width="400">

## What it shows

As it opens, the page tells only what the game has shown you or lists in its own menus:

- **In a fight:** the enemies by name with a picture, and everyone's MP, Trance gauge and whether they are ready.
- **Outside a fight:** the ability each person is closest to learning. **Party** shows the AP for everything you wear.
- **Setup:** the hints switch, and how the connection is doing.

Turn on **Hints** on Setup, or tap "Hints are off" in a fight, to add:

- **In a fight:** the enemy's level and weaknesses, which ailments work, what is left to steal with its odds for one try, and tips for some bosses. Setup can leave the tips out, or let them say how a fight ends.
- **Best move**, off until you switch it on too, next to the enemy or on Setup: what to do now. While somebody's command menu is open that is what this person can do best: steal, a spell, or a plain Attack when nothing beats it. Attack is worked out by the weapon's own rule, and does half from the back row. Otherwise it is the cheapest attack of the whole party that does the job. Friendly monsters, who want an item, get no best move.
- **Party:** what to put on to learn something new, and what is safe to swap.

## Boost

The **Boost** tab has the boosters of the game and of Memoria as buttons. Everything is off when the game starts, nothing happens without a tap, and the tab turns gold and says **On** while something is.

- **Speed**, as many times as `SpeedFactor` in `Memoria.ini` says, 3 unless you changed it.
- **Battle help** (HP, MP, ATB and Trance stay full; not where the game forbids it) and **9999 damage**.
- **No random fights**, or **Constant fights**: one after a few steps.
- **Friendly only** and **Ragtime only**: no other random fights than these.
- **Quick talk**: conversations go on by themselves. Memoria only allows it with `TurboDialog = 1` under `[Control]` in `Memoria.ini`.

**Abilities**, **Level 99** and **Gil** change your party for good, so they are in your next save. A tap only opens the game's own question on the top screen, with "no" chosen. The first two also unlock Steam achievements. What you do with any booster on counts for achievements as always.

The buttons work without switching cheats on in `Memoria.ini`. The companion never writes to that file, to your saves or to the game's files.

## Needs

- Memoria installed in the game. It handles both ways Memoria stores elements (up to 2026-10-31, and since v2026.11.09), but only the 2026-10-31 build was checked against its real files.
- Moguri is optional.

## Install

1. Back up `Memoria.ini` from the game's folder, and your save: `steamapps/compatdata/377840/pfx/drive_c/users/steamuser/AppData/LocalLow/SquareEnix/FINAL FANTASY IX/Steam/EncryptedSavedData`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ff9
   ```

   No terminal? Download [ff9.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ff9.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Final Fantasy IX.
4. Start the game. Memoria's launcher finds the companion and switches it on by itself.
5. Press Play. On the first start the pictures are copied from your own game, about 14 short stops of the game, 1.5 seconds apart on the title screen. Staying there for half a minute gets them all; otherwise the rest follows in loading screens, fades and menus, and while you walk about: one short stop every 20 seconds at most, which can show. Later starts copy nothing.

To update, do steps 2 and 3 again.

If the page says **Turn it on once**, the companion is switched off in Memoria: tick **DroidDeck Companion** in the launcher's **Mod Manager**.

## If something fails

Open an issue with a picture of the page and `DroidDeckCompanion/companion/companion.log` from the game's folder. Copy the log before the next start, which empties it. `not started yet` in it means that Memoria did not load the companion.

## Undo

1. Untick **DroidDeck Companion** in Mod Manager.
2. Turn the companion off in DroidDeck. This removes its folder from the game.

Its name may stay in `Memoria.ini`, where it does nothing.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK and your own copy of the game's `Managed` folder. A test fails if the DLLs do not match their source.

GPL-3.0, see [LICENSE](LICENSE) and [NOTICES.md](NOTICES.md).
