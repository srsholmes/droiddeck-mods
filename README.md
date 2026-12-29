# droiddeck-mods

Bottom-screen companions for PC games running in [DroidDeck](https://github.com/Droid-Deck/DroidDeck) on the AYN Thor. One repo, one folder per game, shared packages underneath.

## Install a companion

In a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

```sh
# list them
curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh
# install one, or several, or "all"
curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- hades2
```

Then open **More > Companions** in DroidDeck, scroll to the end and tap **Import** next to the file. No terminal? Download the `.ddcompanion` file from the [latest release](https://github.com/srsholmes/droiddeck-mods/releases/latest) and pick it there with **Browse**.

Each companion's README in `mods/<id>` has pictures, what it needs and how to undo it.

## The companions

<!-- One line each, sorted by folder. The formatter leaves this table alone, so that a new row changes nothing else. -->
<!-- prettier-ignore-start -->
| Folder | Game | Shows | Tried on the Thor |
| --- | --- | --- | --- |
| `mods/celeste` | Celeste | the map as you explored it, strawberries found, your journal; with Hints on the ones left | yes, 59.9 fps (0.1.0) |
| `mods/chrono-trigger` | Chrono Trigger | weaknesses and the tech for them, chests left, what each learns next | 0.1.1, a new game to the first fight, 59 fps |
| `mods/dead-cells` | Dead Cells | run and gear, a map that fills in, timed doors | yes, 60 fps (0.1.3) |
| `mods/dont-starve` | Don't Starve | meters, clock, food, what to craft; with Hints on what to do next and the crock pot | yes, 60 fps |
| `mods/dredge` | DREDGE | the chart always open with your boat on it, the hold and its worth, pursuits, fish caught | not yet |
| `mods/ff6` | Final Fantasy VI | the room with its shut chests, enemy weaknesses, steals, what espers teach | 0.1.1 yes, 60 fps |
| `mods/ff7` | FINAL FANTASY VII | the painted map with exits and things to take, fight advice | yes, 0.1.5 |
| `mods/ff9` | Final Fantasy IX | steals, weaknesses and the best move, abilities still to learn | yes, 0.1.4 |
| `mods/fft` | FINAL FANTASY TACTICS | who to attack and from where, the next turns, each job tree | 0.1.1, one story battle, 59.7 fps |
| `mods/ffx` | Final Fantasy X | turn order, weaknesses and who can hit them, a map with the way to go and the chests | 0.1.1 to 0.1.3, the first areas |
| `mods/gta-3` | Grand Theft Auto III - The Definitive Edition | the map at night with the way to your target, health and car, what is left to find | 0.1.0, 30 fps |
| `mods/gta-sa` | Grand Theft Auto: San Andreas - The Definitive Edition | the whole map with your target, status and guns, what is left to collect | 0.1.0, 30 fps |
| `mods/gta-vc` | Grand Theft Auto: Vice City - The Definitive Edition | the whole city with your target, status and guns, packages and jumps left | 0.1.0, 29.5 fps |
| `mods/hades` | Hades | what each door and boon does for your build, the next boss | yes, 0.1.3 |
| `mods/hades2` | Hades II | what each door and boon does for your build, the next boss | yes, 0.1.2 |
| `mods/half-life-2` | Half-Life 2 | health, all ammo at once, lambda caches found; with Hints on how many are left | yes, 60 fps |
| `mods/hollow-knight` | Hollow Knight | a map that follows you, charms, what is left to find | yes (0.1.0), same frame rate |
| `mods/ori-bf` | Ori and the Blind Forest | the game's painted map with Ori on it, what is left in the area, the skill tree | not yet |
| `mods/ori-wotw` | Ori and the Will of the Wisps | the painted map always open, what is left nearby, buttons, shards, quests | 0.1.0 yes, 58 fps |
| `mods/outer-wilds` | Outer Wilds | the ship log always open, a live map of known planets, ship and suit | yes (0.1.1) |
| `mods/terraria` | Terraria | the explored map always open, bag, crafting, bosses met; with Hints on the next boss | yes, 57 to 59.5 fps (0.1.0) |
| `mods/vampire-survivors` | Vampire Survivors | what your build can evolve into, where each level-up choice leads, the next chest | 0.1.1 yes, 60 fps |
<!-- prettier-ignore-end -->

## Working here

**Stack:** Bun workspaces, TypeScript, React 19, Tailwind 3, vitest. (Tailwind 4 needs Chromium 111 or newer; DroidDeck pages must run on 109.)

| Folder         | Holds                                                                                |
| -------------- | ------------------------------------------------------------------------------------ |
| `packages/kit` | the typed message format, the connection to DroidDeck, React hooks, stored settings  |
| `packages/ui`  | shared React parts, the words for the link, size and drag hooks, the Tailwind preset |
| `packages/art` | decoders for the game's own pictures, and a shelf that makes them one at a time      |
| `packages/cli` | the `companion` command: preview, check, screenshots, packing; test helpers for mods |
| `game-link/`   | code the game-side mods share, a folder for each language                            |
| `template/`    | what a new mod starts from                                                           |
| `mods/<id>`    | one companion per game                                                               |

```sh
bun install
scripts/get-chromium-109.sh                       # once
bun run new my-game "My Game" <steam app id> <port>
bun install
cd mods/my-game && bun run dev                    # live preview with recorded messages
bun run check                                     # from the root: everything
cd mods/my-game && bun run pack                   # makes dist/<id>-<version>.ddcompanion
```

How to build a mod, and the rules: [AGENTS.md](AGENTS.md).

Started from [DroidDeck's companion template](https://github.com/Droid-Deck/DroidDeck-Companion-Template) (MIT). Shared code is MIT; a mod with its own `LICENSE` follows that one.
