# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others, MIT unless it says otherwise. Their licences are in `licenses/`, which is part of the package too.

| From                                                                                                                        | What                                                                                                                                                                                                              | Where                                                                      |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [RetroWave64/Final-Fantasy-X-X-2-HD-Remaster-Recomp](https://github.com/RetroWave64/Final-Fantasy-X-X-2-HD-Remaster-Recomp) | Addresses for the build of 2026-09-10; how the game keeps battles, its small map and treasures (`ffx_hud.c`, `ffx_map.c`); the setting for random fights and AP for everybody (`ffx_turbo.c`); the archive format | `game-src/addr.h`, `game-src/game.c`, `game-src/boost.c`, `game-src/art.c` |
| [BaileyPillon/spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases)                           | How to find and open the game; where the Al Bhed Primers are                                                                                                                                                      | `game-link/native/plat_win.c`, `src/data/primers.ts`                       |
| [noclip.website](https://github.com/magcius/noclip.website)                                                                 | Room numbers and names                                                                                                                                                                                            | `src/data/rooms.ts`                                                        |
| [UnX](https://github.com/adrigm/UnX) by Andon M. Coleman                                                                    | Only facts, no code: where the switches the makers left in the game are and what they do. The project is MIT; its `UnX/cheat.cpp`, where they are listed, says GPL-3.0 or later                                   | `game-src/addr.h`, `game-src/boost.c`                                      |
| [bcdec](https://github.com/iOrange/bcdec) by Sergii Kudlai                                                                  | The BC7 picture decoder that comes with our shared code; this page does not use it                                                                                                                                | `packages/art/src/bc7.ts`                                                  |

## FFX-60fps

The switch for 60 frames a second uses [FFX-60fps](https://github.com/peternguyenst/FFX-60fps) 0.13 by peternguyenst, under the Apache License 2.0 (`licenses/FFX-60fps-Apache-2.0.txt`). It contains [MinHook](https://github.com/TsudaKageyu/minhook) by Tsuda Kageyu, under the BSD 2-Clause License (`licenses/MinHook-BSD-2.txt`). Neither is in this repository or the package: DroidDeck downloads the author's own release, checked by its SHA-256.

**It is changed while it runs.** Our `fps60_ffx.dll` (`game-src/fps60.c`, MIT) loads the author's file of that name and changes two places in memory; the file stays as it is:

1. MinHook no longer stops the game's other threads while it writes a hook. Under FEX, on ARM devices, that could lock up the game.
2. The mod's log no longer goes to the Windows debug output too, which UnX could take for a crash.

Please report problems with the switch here, not to the author.

Final Fantasy X, its pictures, font and texts belong to Square Enix. None of them are in this repository or the package. `FFXDS.exe` copies what the page shows from the player's own installed game into `FFXDS/cache/` on the player's own device, and turning the companion off deletes it. This is a fan project without any tie to Square Enix.
