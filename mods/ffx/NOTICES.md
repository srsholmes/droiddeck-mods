# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others, all MIT. Their licences are in `licenses/`, which is part of the package too.

| From                                                                                                                        | What                                                                                                                                          | Where                                                  |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| [RetroWave64/Final-Fantasy-X-X-2-HD-Remaster-Recomp](https://github.com/RetroWave64/Final-Fantasy-X-X-2-HD-Remaster-Recomp) | Addresses for the build of 2026-09-10; how the game keeps battles, its small map and treasures (`ffx_hud.c`, `ffx_map.c`); the archive format | `game-src/addr.h`, `game-src/game.c`, `game-src/art.c` |
| [BaileyPillon/spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases)                           | How to find and open the game; where the Al Bhed Primers are                                                                                  | `game-src/plat_win.c`, `src/data/primers.ts`           |
| [noclip.website](https://github.com/magcius/noclip.website)                                                                 | Room numbers and names                                                                                                                        | `src/data/rooms.ts`                                    |

Final Fantasy X, its pictures, font and texts belong to Square Enix. None of them are in this repository or the package. `FFXDS.exe` copies what the page shows from the player's own installed game into `FFXDS/cache/` on the player's own device, and turning the companion off deletes it. This is a fan project without any tie to Square Enix.
