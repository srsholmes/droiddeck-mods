# Half-Life 2

[← All companions](../../README.md#the-companions)

A page for the bottom screen while you play Half-Life 2 (Steam) in DroidDeck. There is no mod in the game.

**Status: 0.1.3. It ran on the Thor on 29 December 2026**, in Water Hazard and on the coast road: health and every kind of ammo match the game, the Hints switch works and is remembered, and the game keeps 60 frames a second. On 1 January 2027 it also ran on a Windows PC: walking into the next area and chapter, Hints with "Got it" and "Undo tick", and dying are right, and in Episode One health and ammo are too. Not confirmed: that a cache you find is counted. Without Steam online the game wrote none down, so the page stayed at 0. Not tested yet: Episode Two, long sessions.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Half-Life 2 on both screens: the coast road above, health and all ammo below" width="480">

<img src="docs/screenshots/chapter.jpg" alt="The chapter, and the lambda caches found in it, with Hints off" width="400">

## What it shows

- **Suit**: health, what is in the gun, and all your other ammo at once. Only kinds of ammo you have carried are there.
- **Chapter**: where you are, how many lambda caches you found there, and how many of the 45 in all.
- **Setup**: the Hints switch, and how far the link got.

**Hints** are off until you turn them on in Setup, and the choice is kept. They add:

- how many lambda caches the chapter has. Ask, and it says how far the nearest one is and whether it is above or below you, nothing more. "Got it" ticks one off by hand
- a short tip when the gun in hand runs dry (our advice, not game data), and a blank for each kind of ammo you have never carried

Health and ammo can be up to four seconds old: asking the game for them costs one long frame, so it is done every four seconds. That holds at 60 fps, because the game counts frames, not time. At 30 fps it is every eight seconds, and the page dims the numbers while they are late. At 120 fps it is every two, with twice as many long frames, so limit the game to 60 fps.

## What it cannot show

Suit armour, suit power and which guns you own: the game does not print them. It cannot switch weapons. A plugin could do all that, but would have to pass the check that guards Steam's anti-cheat servers, so it is not used.

Crowbar, gravity gun and bugbait all show as "No gun in hand", because the game only tells what ammo a weapon takes. Kinds of ammo you have never carried are never named.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of Half-Life 2 (220), the Windows build. Made for version 9912070.

## Install

1. Back up your saves: copy the folder `hl2/save` out of the game's folder. If you have a `hl2_complete/cfg/game.cfg` of your own, copy that too: the companion puts one there.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- half-life-2
   ```

   No terminal? Download [half-life-2.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/half-life-2.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Half-Life 2.
4. Start the game from DroidDeck and load a save.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the page and the end of `hl2/console.log`, taken before the next start, which empties it. Remove your player name and Steam id from it first.

## Undo

Turn the companion off in DroidDeck. That removes the `.cfg` files and the start options. `hl2/console.log` stays; delete it if you like. It holds your player name and Steam id, so look before sharing it.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. There is nothing to compile for the game side.

The game starts with `-g15 -condebug -conclearlog +exec ddc_start.cfg`. A small console script runs two of the game's own commands: `status` (place) every second and `g15_dumpplayer` (health and ammo) every four. They print to `hl2/console.log`, and the page reads the end of that file. No cheats, no DLL, nothing sent to the game.

While the companion is on, the game's own developer console shows nothing, not even answers to what you type: our lines would fill it. Type `con_filter_enable 0` there to see everything until the next start. Without the companion the console is as before.

- `src/feed/` reads the log and turns it into the messages in `src/protocol.ts`
- `src/art/` reads pictures and fonts from your own install
- `game/cfg/` is the console script; how often it runs is set in `ddc_start.cfg`

Licences: [NOTICES.md](NOTICES.md).
