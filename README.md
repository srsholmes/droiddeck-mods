# droiddeck-mods

Bottom-screen companions for PC games running in [DroidDeck](https://gitlab.com/droiddeck/DroidDeck) on the AYN Thor. One repo, one folder per game, shared packages underneath.

## Install a companion

In a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

```sh
# list them
curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh
# install one, or several, or "all"
curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- hades2
```

The install names are in the [table below](#the-companions). Then open **More > Companions** in DroidDeck, scroll to the end and tap **Import** next to the file. The first time, also open the companion in that list and tap **Turn on**. No terminal? Download the `.ddcompanion` file from the [latest release](https://github.com/srsholmes/droiddeck-mods/releases/latest) and pick it there with **Browse**.

## The companions

Each picture shows both screens: the game on top, its companion below. Tap a game for more pictures, what it needs and how to undo it. Several companions also have a **Hints** switch, for advice and for things you have not found yet.

<!-- Sorted by folder. The formatter leaves this table alone, so that a new row changes nothing else. -->
<!-- prettier-ignore-start -->
| Both screens | Game | Install name |
| --- | --- | --- |
| <a href="mods/balatro"><img src="mods/balatro/docs/screenshots/both-screens.jpg" alt="Balatro on both screens" width="220"></a> | **[Balatro](mods/balatro)**<br>What the cards you select will score, with everything counted, and what is left in your deck | `balatro` |
| <a href="mods/bioshock"><img src="mods/bioshock/docs/screenshots/both-screens.jpg" alt="BioShock Remastered on both screens" width="220"></a> | **[BioShock Remastered](mods/bioshock)**<br>A map of the rooms you have been in, your goals, all your ammunition, and the audio diaries to read again | `bioshock` |
| <a href="mods/bioshock-2"><img src="mods/bioshock-2/docs/screenshots/both-screens.jpg" alt="BioShock 2 Remastered on both screens" width="220"></a> | **[BioShock 2 Remastered](mods/bioshock-2)**<br>A map of where you have been with your goals, all your ammunition, and what your plasmids and tonics do | `bioshock-2` |
| <a href="mods/black-mesa"><img src="mods/black-mesa/docs/screenshots/both-screens.jpg" alt="Black Mesa on both screens" width="220"></a> | **[Black Mesa](mods/black-mesa)**<br>Health, all your ammo at once and the chapter you are in | `black-mesa` |
| <a href="mods/brotato"><img src="mods/brotato/docs/screenshots/both-screens.jpg" alt="Brotato on both screens" width="220"></a> | **[Brotato](mods/brotato)**<br>What each item, weapon and level-up does to your stats before you take it, and your whole build | `brotato` |
| <a href="mods/celeste"><img src="mods/celeste/docs/screenshots/both-screens.jpg" alt="Celeste on both screens" width="220"></a> | **[Celeste](mods/celeste)**<br>A map of each chapter as you explore it, your strawberries, and a journal | `celeste` |
| <a href="mods/chrono-trigger"><img src="mods/chrono-trigger/docs/screenshots/both-screens.jpg" alt="Chrono Trigger on both screens" width="220"></a> | **[Chrono Trigger](mods/chrono-trigger)**<br>Fights, your journey and your party | `chrono-trigger` |
| <a href="mods/cult-of-the-lamb"><img src="mods/cult-of-the-lamb/docs/screenshots/both-screens.jpg" alt="Cult of the Lamb on both screens" width="220"></a> | **[Cult of the Lamb](mods/cult-of-the-lamb)**<br>Your flock and who needs you, your stores, and the map, hearts and cards of your crusade | `cult-of-the-lamb` |
| <a href="mods/dead-cells"><img src="mods/dead-cells/docs/screenshots/both-screens.jpg" alt="Dead Cells on both screens" width="220"></a> | **[Dead Cells](mods/dead-cells)**<br>Your run, a map that fills in as you explore, and timed doors | `dead-cells` |
| <a href="mods/dishonored"><img src="mods/dishonored/docs/screenshots/both-screens.jpg" alt="Dishonored on both screens" width="220"></a> | **[Dishonored](mods/dishonored)**<br>Your mission, what your powers and bone charms do, and what you carry | `dishonored` |
| <a href="mods/disco-elysium"><img src="mods/disco-elysium/docs/screenshots/both-screens.jpg" alt="Disco Elysium on both screens" width="220"></a> | **[Disco Elysium](mods/disco-elysium)**<br>Your open tasks, your 24 skills and what changes them, your thoughts and clothes | `disco-elysium` |
| <a href="mods/dont-starve"><img src="mods/dont-starve/docs/screenshots/both-screens.jpg" alt="Don't Starve on both screens" width="220"></a> | **[Don't Starve](mods/dont-starve)**<br>Your meters, the clock, your food, and what you can make | `dont-starve` |
| <a href="mods/dredge"><img src="mods/dredge/docs/screenshots/both-screens.jpg" alt="DREDGE on both screens" width="220"></a> | **[DREDGE](mods/dredge)**<br>The chart with your boat on it, your hold and what it is worth | `dredge` |
| <a href="mods/ff12"><img src="mods/ff12/docs/screenshots/both-screens.jpg" alt="Final Fantasy XII on both screens" width="220"></a> | **[Final Fantasy XII](mods/ff12)**<br>The explored map, gambits, licence boards and hunts | `ff12` |
| <a href="mods/ff6"><img src="mods/ff6/docs/screenshots/both-screens.jpg" alt="Final Fantasy VI Pixel Remaster on both screens" width="220"></a> | **[Final Fantasy VI Pixel Remaster](mods/ff6)**<br>The room around you, fights, and what your espers teach | `ff6` |
| <a href="mods/ff7"><img src="mods/ff7/docs/screenshots/both-screens.jpg" alt="Final Fantasy VII (with 7th Heaven) on both screens" width="220"></a> | **[Final Fantasy VII (with 7th Heaven)](mods/ff7)**<br>The painted map, fights and your party | `ff7-ds` |
| <a href="mods/ff9"><img src="mods/ff9/docs/screenshots/both-screens.jpg" alt="Final Fantasy IX (with Memoria) on both screens" width="220"></a> | **[Final Fantasy IX (with Memoria)](mods/ff9)**<br>Fights, and the abilities your party is learning | `ff9` |
| <a href="mods/fft"><img src="mods/fft/docs/screenshots/both-screens.jpg" alt="Final Fantasy Tactics - The Ivalice Chronicles on both screens" width="220"></a> | **[Final Fantasy Tactics - The Ivalice Chronicles](mods/fft)**<br>Both sides of the battle, the next turns, and job trees | `fft` |
| <a href="mods/ffx"><img src="mods/ffx/docs/screenshots/both-screens.jpg" alt="Final Fantasy X on both screens" width="220"></a> | **[Final Fantasy X](mods/ffx)**<br>The turn order in battle, and the area map | `ffx` |
| <a href="mods/gta-3"><img src="mods/gta-3/docs/screenshots/both-screens.jpg" alt="GTA III - The Definitive Edition on both screens" width="220"></a> | **[GTA III - The Definitive Edition](mods/gta-3)**<br>A live city map, your status, and what is left to find | `gta-3` |
| <a href="mods/gta-sa"><img src="mods/gta-sa/docs/screenshots/both-screens.jpg" alt="GTA: San Andreas - The Definitive Edition on both screens" width="220"></a> | **[GTA: San Andreas - The Definitive Edition](mods/gta-sa)**<br>A live map, your status, and what is left to find | `gta-sa` |
| <a href="mods/gta-vc"><img src="mods/gta-vc/docs/screenshots/both-screens.jpg" alt="GTA: Vice City - The Definitive Edition on both screens" width="220"></a> | **[GTA: Vice City - The Definitive Edition](mods/gta-vc)**<br>A live city map, your status, and what is left to find | `gta-vc` |
| <a href="mods/hades"><img src="mods/hades/docs/screenshots/both-screens.jpg" alt="Hades on both screens" width="220"></a> | **[Hades](mods/hades)**<br>Doors, boon offers, your build and the next boss | `hades` |
| <a href="mods/hades2"><img src="mods/hades2/docs/screenshots/both-screens.jpg" alt="Hades II on both screens" width="220"></a> | **[Hades II](mods/hades2)**<br>Doors, boon offers, your build and the next boss | `hades2` |
| <a href="mods/half-life-2"><img src="mods/half-life-2/docs/screenshots/both-screens.jpg" alt="Half-Life 2 on both screens" width="220"></a> | **[Half-Life 2](mods/half-life-2)**<br>Health, ammo and where you are | `half-life-2` |
| <a href="mods/hollow-knight"><img src="mods/hollow-knight/docs/screenshots/both-screens.jpg" alt="Hollow Knight on both screens" width="220"></a> | **[Hollow Knight](mods/hollow-knight)**<br>Your map, always open, and your charms | `hollow-knight` |
| <a href="mods/silksong"><img src="mods/silksong/docs/screenshots/both-screens.jpg" alt="Silksong on both screens" width="220"></a> | **[Hollow Knight: Silksong](mods/silksong)**<br>Your map, always open, your crest and your tasks | `silksong` |
| <a href="mods/ori-bf"><img src="mods/ori-bf/docs/screenshots/both-screens.jpg" alt="Ori and the Blind Forest on both screens" width="220"></a> | **[Ori and the Blind Forest](mods/ori-bf)**<br>The game's painted map with Ori on it, and the skill tree | `ori-bf` |
| <a href="mods/ori-wotw"><img src="mods/ori-wotw/docs/screenshots/both-screens.jpg" alt="Ori and the Will of the Wisps on both screens" width="220"></a> | **[Ori and the Will of the Wisps](mods/ori-wotw)**<br>The painted map, always open | `ori-wotw` |
| <a href="mods/outer-wilds"><img src="mods/outer-wilds/docs/screenshots/both-screens.jpg" alt="Outer Wilds on both screens" width="220"></a> | **[Outer Wilds](mods/outer-wilds)**<br>Your ship log, live planets, ship and suit | `outer-wilds` |
| <a href="mods/sonic-mania"><img src="mods/sonic-mania/docs/screenshots/both-screens.jpg" alt="Sonic Mania on both screens" width="220"></a> | **[Sonic Mania](mods/sonic-mania)**<br>A map of the act that follows you, giant rings and your emeralds | `sonic-mania` |
| <a href="mods/spyro-reignited"><img src="mods/spyro-reignited/docs/screenshots/both-screens.jpg" alt="Spyro Reignited Trilogy on both screens" width="220"></a> | **[Spyro Reignited Trilogy](mods/spyro-reignited)**<br>What is left in the level you are in, and a guidebook of all three games | `spyro-reignited` |
| <a href="mods/super-meat-boy"><img src="mods/super-meat-boy/docs/screenshots/both-screens.jpg" alt="Super Meat Boy on both screens" width="220"></a> | **[Super Meat Boy](mods/super-meat-boy)**<br>Every level's time, A+ and bandage, and your result | `super-meat-boy` |
| <a href="mods/terraria"><img src="mods/terraria/docs/screenshots/both-screens.jpg" alt="Terraria on both screens" width="220"></a> | **[Terraria](mods/terraria)**<br>Your explored map, bag, crafting, and the next boss | `terraria` |
| <a href="mods/vampire-survivors"><img src="mods/vampire-survivors/docs/screenshots/both-screens.jpg" alt="Vampire Survivors on both screens" width="220"></a> | **[Vampire Survivors](mods/vampire-survivors)**<br>What your build can evolve into | `vampire-survivors` |
| <a href="mods/vvvvvv"><img src="mods/vvvvvv/docs/screenshots/both-screens.jpg" alt="VVVVVV on both screens" width="220"></a> | **[VVVVVV](mods/vvvvvv)**<br>The ship's map always open, your crew, trinkets and deaths | `vvvvvv` |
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

Started from [DroidDeck's companion template](https://gitlab.com/droiddeck/DroidDeck-Companion-Template) (MIT). Shared code is MIT; a mod with its own `LICENSE` follows that one.
