# Hades II

[← All companions](../../README.md#the-companions)

Your boons, health, doors and offers on the bottom screen while you play. It also says which door, which boon, what you are building towards and what the next boss does; a switch turns these hints off. It changes nothing in your save. If you choose it in Setup, it hides parts of the game's own display while the companion is connected.

**Status: it ran on the Thor on 29 and 31 December 2026** at 60 frames a second. Hiding money, boons, health and Magick on the game's own screen works through rooms, a fight, Death Defiance, death, pause and quitting to the title, and each part comes back when asked. Hints, doors, boons and the next boss matched the game. On 31 December the new picks, the rarities on offers and gifts without one matched the game too. Tested on another handheld but not on the Thor: the rarity of a highlighted boon when Rarify is at hand, boons from Hermes and Chaos (with what a Chaos boon gives once its curse is over), the whole fight with Hecate, the way on after it, and doors with a countdown. The other bosses were tested there on 1 January 2027, in the normal fight and from edited saves; names, health, bars and marks match the game. Four of them were beaten. Seen in part: one down to 5%, one down to 48%, and only the start of one whose health bar the game itself takes away, so those marks come from the game's files. Of the harder versions two were tested the same day: the name, the one bar for everybody in the fight, the health and the marks matched the game, one of them until it was beaten and the other down to 8%. The card before the fight still gave the usual version's health; now it says that the harder one waits. Three more were tested later that day, down to 70%, 20% and about half: names, health and marks matched, except that in a fight against two the second had no name on the page; it has one now. The last three followed the same day, from edited saves. Hecate matched until she was beaten. So did one with three health bars: pictures show the first, and for the other two the health and marks sent to the page match the game's files. Of the third only the start was seen; the game takes its health bar away there too, and the page shows none. The three before it were then fought again: two until they were beaten, after which the page went back to **Now**, and one down to 30%. Not tested: the end of that one and of the fight without a health bar. For the first second after loading, a boon can read "Unknown boon". On 1 January 2027 the fixed build ran on the Thor: doors, health, Magick, money, boons and the offers matched the game, and in a boss fight, from an edited copy of a save, the name, the marks on the health bar and the health left were the game's, at 60 frames a second. Not seen there: bosses with several health bars, and the other names of later and harder versions.

## Screenshots

Taken with **Hints** on.

<img src="docs/screenshots/both-screens.jpg" alt="Hades II on both screens: Ephyra above, its doors on a small map below" width="480">

**Choosing a door**, in the city of Ephyra: every reward at its place, and the three most useful ones numbered.

<img src="docs/screenshots/boon-choice.jpg" alt="Hades II on both screens: a choice of boons from Demeter above, the same three below with the best pick marked and why" width="480">

**Choosing a boon**: the same three choices, the best pick, and what each one does for your build.

<img src="docs/screenshots/clean-screen.jpg" alt="Hades II with money, boons, health and Magick only on the bottom screen" width="480">

**A clean game screen**: money, boons, health and Magick are only on the bottom screen. You choose that in Setup.

<img src="docs/screenshots/run.jpg" alt="The run: your boons and which gods to look for" width="400">
<img src="docs/screenshots/boss.jpg" alt="The next boss and when the fight changes" width="400">

## What it shows

- **Run:** weapon, the six slots, health, magick, Hex, Death Defiances and gold.
- **Doors:** the reward on each open door, as the game shows it. In places with more than four doors, such as the city of Ephyra, a small map with each reward at its door; without positions, a list.
- **Offer:** the choices in the game's order, with rarity, slot, what one replaces, and what a Chaos curse does.
- **Boons**, in place of Build with hints off: everything you hold, with rarity and level.
- **Boss:** during the fight, its name and health bar, with your own state below.
- **Setup:** how far the connection got, the switch for hints, and where to show things.

**Hints** are on. Turn them off in Setup to see only what the game itself shows. They add:

- **Doors:** what each open door can do for your build, and the most useful ones marked.
- **Offer:** a reason for each choice, and a best pick when one is clearly ahead. See [Picks](#picks).
- **Build:** the Duo or Legendary boon to aim for and what is still missing. It follows your weapon's Aspect and the boons you hold. A pin in the game always wins.
- **Boss:** its health as a number and where the fight changes, with tips for Hecate. A boss is named before the fight only if you have met it.
- **Run:** the boon to look for next.

**Where to show it**, in Setup, is for money, boons, and health with Magick. Each starts on **Both**.

- **Top** leaves it out of this page.
- **Bottom** hides it on the game's own screen during a run. Health and money then stay in view here, in a strip below every other screen. Everything comes back within 15 seconds when the page or DroidDeck goes away.
- **Money** takes the other resources and the rerolls with it.
- **Boons** is the column of slots on the left. Keepsake, Hex and curses stay, and so does the game's own boon list. The recharge clocks on that column go with it, and this page does not show them.
- While a boon hides your health from you, this page does not tell either.

## Picks

Every boon, Daedalus hammer, Hex and character's gift has a rating, and each of the 24 Aspects has a way to play: which boons, hammers and combos suit it. Both come from published player guides, checked against the game's own rules. Where guides are silent, the rating follows from what the choice does.

A pick weighs how strong the choice is, how well it suits your Aspect, its rarity, whether it brings a Duo or Legendary boon closer, and what you lose when it replaces something. With two choices about even, neither is marked.

Gifts and Hexes are written about less than boons, so those ratings are less certain. So are the builds for Momus, Thanatos, Hel, Shiva, Selene and Morrigan, and for Melinoë's Staff, Skull, Flames and Coat. Chaos curses have no rating, but one that costs life when you attack is never the best pick.

## Needs

DroidDeck with bottom-screen companions, and Hades II from Steam (app 1145350), Windows version. Written against Steam build 25481925. On another build the page says so and carries on.

## Install

1. **Back up your saves**: DroidDeck, Hades II's settings, **Game saves**, export.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- hades2
   ```

   No terminal? Download [hades2.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/hades2.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Hades II.
4. Start the game. The first time, DroidDeck fetches the mod loader (4 MB), so be online.

To update, do steps 2 and 3 again.

## If something fails

The waiting screen shows which step is missing. Open an issue with a picture of it and `Ship/ReturnOfModding/HadesDS-log.txt` from the game's folder. With no step ticked and no such file, the loader did not start: if another mod brought its own `Ship/d3d12.dll`, remove that file and set the companion to **Off** and on again.

## Undo

Close the game, then Hades II's settings, **Bottom-screen companion**, **Off**. `Ship/d3d12.dll` must be gone then. The folder `Ship/ReturnOfModding` may stay behind with the loader's own notes; it does nothing without that file and can be deleted.

## Working on it

- `game/plugin/main.lua` runs in the game through [Hell2Modding](https://github.com/SGG-Modding/Hell2Modding). It looks at the game a few times a second and sends what changed.
- The page, the advice and the messages are shared with Hades: [`packages/hades`](../../packages/hades). This folder holds what is only true for this game: slots, ratings, Aspects, bosses and where its pictures are.

`bun run check` and `bun run pack` here build the page and the package. The plugin needs no building.

Test the plugin in a tiny made-up game. No game files needed; CI runs it too:

```sh
uv run --with lupa python mods/hades2/tests/plugin_test.py
```

Test it against your own copy of the game's scripts (a folder with `Scripts/` and `Game/Text/en/`):

```sh
uv run --with lupa python mods/hades2/tests/real_game.py <folder> --out session.jsonl
```

Licences: [NOTICES.md](NOTICES.md).
