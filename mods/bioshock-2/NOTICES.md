# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others. Their licences are in `licenses/`, which is part of the package too. The licences of React and the other libraries in the page are added by the build.

| From                                                                                              | Licence | What                                                                               | Where                         |
| ------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------- | ----------------------------- |
| [BaileyPillon/spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases) | MIT     | How to find and open the game, by way of our Final Fantasy X companion             | `game-link/native/plat_win.c` |
| [bcdec](https://github.com/iOrange/bcdec) by Sergii Kudlai                                        | MIT     | The BC7 picture decoder that comes with our shared code; this page does not use it | `packages/art/src/bc7.ts`     |

How the game's engine lays out its objects was learned from the notes in [bioshock-trilogy-vr](https://github.com/VR-Stereo-Hub/bioshock-trilogy-vr) (MIT) and checked in the game's own code. Only facts were taken; no code of theirs is in here. The places of the fields (`game-src/addr.h`) were worked out from the game's own script packages.

BioShock 2 Remastered, its pictures, lettering and texts belong to 2K. The package contains none of them: the page reads them from the player's own installed game. This repository has one screenshot of the game in the README, and a few names from its first level in the test data (`fixtures/`, `game-src/`). This is a fan project without any tie to them.
