# Balatro

[← All companions](../../README.md#the-companions)

A score calculator on the bottom screen: select cards, and see what they will score with everything counted, before you play them.

**Status: 0.1.0. It ran on the Thor on 29 December 2026** at 58 to 60 frames a second, with game version 1.0.1o. All nine hands played there scored what the page said, on small and big blinds and one boss (The Club), with jokers and bonus cards; the deck, the hand levels, continuing a run and turning the companion off worked too. On a Mac the calculator was compared with the game's own code: hundreds of hands with random jokers, decks, bosses, seals and editions were predicted, then played, and every one that could be known beforehand came true. On a Windows PC, on 1 January 2027, a run was played through to the win with seven boss blinds: 22 hands compared, 22 right. With luck in a hand the real score was inside the range the page gave, and the DNA joker was right too. Those were not tried on the Thor.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Balatro on both screens: a selected flush above, what it will score with two jokers below" width="480">

<img src="docs/screenshots/deck.jpg" alt="Deck: how many of each card are left" width="400">
<img src="docs/screenshots/hands.jpg" alt="Hands: level, chips and mult of each poker hand" width="400">

## What it shows

- **Score:** the cards you selected, the poker hand and its level, chips times mult, and the score. Below it what that means for the blind, and beside it everything that counts, in the game's order: cards, seals, editions, enhancements, jokers, cards you hold, and the boss.
- **Deck:** how many of each card are still in it.
- **Hands:** the level of each poker hand, what it starts from, and how often you played it.
- **Setup:** a switch for the calculator, how far the link got, versions, and the log file.

**Chance is not foretold.** A hand with Lucky Cards, Misprint or Bloodstone shows two scores: with every roll lost, and with every roll won. **Face-down cards stay secret:** with one selected, or with your jokers face down, there is no score. The Hook throws away two cards you hold before the count; the page says so, since nobody knows which.

It does not say which cards to play.

After each hand the companion compares what it said with what the hand scored. If the two differ, the page tells you.

It only reads. Your run, your profile and the game's own files are not changed. To count, it runs the game's own scoring on your cards with sounds and animations off, and puts every value back in the same moment.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of Balatro (2379780), the Windows build.
- To be online at the first start, when DroidDeck fetches [Lovely](https://github.com/ethangreen-dev/lovely-injector) (2 MB), which loads the companion.

**Other mods:** while this companion is on, the game loads only it, not the mods in your own `AppData/Roaming/Balatro/Mods`. They come back when you turn it off.

## Install

1. Back up your saves: copy `compatdata/2379780/pfx/drive_c/users/steamuser/AppData/Roaming/Balatro` from Steam's `steamapps` folder somewhere safe.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- balatro
   ```

   No terminal? Download [balatro.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/balatro.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Balatro.
4. Start the game and continue a run.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the page and `droiddeck-companion.log` from the game's folder. No such file: Lovely did not start; send the newest file in `droiddeck-companion/Mods/lovely/log` instead.

## Undo

Turn the companion off in DroidDeck. That removes `winmm.dll` and our files from the game's folder. The log and Lovely's own notes in `droiddeck-companion` may stay; they do nothing and can be deleted.

## Working on it

- `game/companion/dry-run.lua` counts a hand: it copies all that scoring writes to, runs the game's `evaluate_play`, and puts it back.
- `game/companion/companion.lua` looks at the table ten times a second, and `link.lua` sends what changed.

```sh
bun run check                                      # types, manifest, fixtures, page
luajit game-src/pretend-game.lua selftest          # the Lua code against a pretend game
luajit game-src/real-game.lua <lua folder>         # against the real game's own code, without a window; see the top of the file
luajit game-src/pretend-game.lua fixture luck      # its own output, as in fixtures/luck.jsonl
```

The fixtures are what the Lua code really sends in `game-src/pretend-game.lua`; only a `{"tap": ...}` line at the end, which opens a tab, is ours.

Licences: [NOTICES.md](NOTICES.md).
