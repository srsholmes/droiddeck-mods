# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others. Their licences are in `licenses/`, which is part of the package too. The licences of React and the other libraries in the page are added by the build.

| From                                                                                              | Licence | What                                                                               | Where                         |
| ------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------- | ----------------------------- |
| [BaileyPillon/spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases) | MIT     | How to find and open the game, by way of our Final Fantasy X companion             | `game-link/native/plat_win.c` |
| [bcdec](https://github.com/iOrange/bcdec) by Sergii Kudlai                                        | MIT     | The BC7 picture decoder that comes with our shared code; this page does not use it | `packages/art/src/bc7.ts`     |
| [Jost](https://github.com/indestructible-type/Jost) by The Jost Project Authors                   | OFL 1.1 | Font                                                                               | `src/fonts/`                  |

The first three addresses in `game-src/fields.h` were found with byte patterns published by [Codewow/bioshock-multiplayer](https://github.com/Codewow/bioshock-multiplayer) (MIT). Only the resulting numbers are here, no code of theirs.

BioShock Remastered, its pictures, lettering and texts belong to 2K Games and Take-Two Interactive. The package contains none of them: the page reads them from the player's own installed game. This repository has one screenshot of the game in the README, and a few names from its first level in the test data (`fixtures/`, `game-src/`). This is a fan project without any tie to them.
