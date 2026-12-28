# Don't Starve

The second screen answers the four questions you keep opening menus for: what do I deal with next, what rots first, what can I cook, what can I make.

- **Now**: health, hunger and sanity, the clock, day, moon, warmth and season, and on top the one thing to deal with next. Before dark: do you carry a light, or what does a torch still need.
- **Food**: how many days you can live on what you carry, when each thing rots, and the best crock pot dishes from it.
- **Craft**: what you can make this moment, and exactly what the rest is short of.
- Tap the season for a **packing list** for the next one. A season new to this world is not named until you ask.

Read only: no item, world or save is changed. For the base game (Steam 219740). With an expansion on, the crock pot helper says it knows only the base game's dishes. Don't Starve Together is a different game and is not supported.

**It runs on the Thor** (0.1.0, tested 28 December 2026 on the first day of a new world, at the same 60 fps as without it; 0.1.1 not yet). Night, later seasons, the crock pot, spoiled food and long worlds are not tested yet. Steps: [docs/device-test.md](docs/device-test.md).

## How it works

A small Lua mod in the game's `mods` folder listens on `127.0.0.1:27475`, and DroidDeck connects to it. It never reads anything from a connection, and with nobody connected it reads nothing in the game either. Three errors in a row in the dishes, recipes or bags turn off that part; in anything else it stops for good; the game goes on. Its messages are in the game's own log, `Documents/Klei/DoNotStarve/log.txt` in the game's own Windows folder (Steam's `compatdata/219740/pfx/drive_c/users/steamuser`).

`mods/modsettings.lua` switches the mod on. DroidDeck keeps your own copy aside and puts it back when you turn the companion off. The game shows its usual mod warning at the start.

## Working on it

```sh
bun run check                                     # types, manifest, fixtures, page
luajit game-src/pretend-game.lua selftest         # the Lua mod against a pretend game
luajit game-src/pretend-game.lua fixture day      # the mod's own output, as in fixtures/day.jsonl
```

The fixtures are what the Lua mod really sends when it runs against `game-src/pretend-game.lua`, not hand-written lines. Copy the game's `data/images`, `data/anim` and `data/fonts` to `game-files/data/` and add `?art` to the preview to see the real pictures; that folder is git-ignored.

Plan and reviews: [docs/plan.md](docs/plan.md), [docs/reviews](docs/reviews). Licence: MIT, see [NOTICES.md](NOTICES.md).
