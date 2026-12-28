# Half-Life 2 companion

A page for the bottom screen while you play Half-Life 2 (Steam) in DroidDeck. There is no mod in the game.

**Suit**: health, what is in the gun, and all your other ammo at once. A short tip when the gun in hand runs dry (our advice, not game data).

**Chapter**: where you are and how many lambda caches the chapter has and you found. Ask, and it says how far the nearest one is and whether it is above or below you. Nothing more. "Got it" ticks one off by hand.

**It runs on the Thor** (0.1.1, tested 28 December 2026 in Water Hazard; 0.1.2 not yet). Health and ammo can be up to four seconds old: asking the game for them costs one long frame, so it is done every four seconds. Not tested yet: walking into the next area, finding a cache, Episodes, long sessions. Steps: [docs/device-test.md](docs/device-test.md).

## What it cannot show

Suit armour, suit power and which guns you own: the game does not print them. It cannot switch weapons. A plugin could do all that, but would have to pass the check that guards Steam's anti-cheat servers, so it is not used. See [docs/plan.md](docs/plan.md).

Crowbar, gravity gun and bugbait all show as "No gun in hand", because the game only tells what ammo a weapon takes. Kinds of ammo you have never carried stay blank.

## How it works

The game starts with `-g15 -condebug -conclearlog +exec ddc_start.cfg`. A small console script runs two of the game's own commands: `status` (place) every second and `g15_dumpplayer` (health and ammo) every four. They print to `hl2/console.log`, and the page reads the end of that file. No cheats, no DLL, nothing sent to the game.

- `src/feed/` reads the log and turns it into the messages in `src/protocol.ts`
- `src/art/` reads pictures and fonts from your own install
- `game/cfg/` is the console script; how often it runs is set in `ddc_start.cfg`

## Undo

Turn the companion off in DroidDeck. That removes the `.cfg` files and the start options. `hl2/console.log` stays; delete it if you like. It holds your player name and Steam id, so look before sharing it.
