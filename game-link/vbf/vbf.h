/* For games by Square Enix that keep everything in one VBF archive (FFX, FFXII). Copies the pieces a page needs out of
 * the player's own archive into the empty cache files DroidDeck put there with the package, so turning the package off
 * removes them. The zlib blocks are copied as they are; readBlocks() of @mods/art unpacks them. Never creates a file and
 * never writes to the archive. Works on a thread of its own, slowly, because the game reads the archive too. */
#pragma once
#include "helper.h" /* game-link/native */

typedef struct { const char *key, *path; } VbfPiece; /* the name the page asks for, and the path in the archive */
typedef struct {
    const char *name;             /* <cache folder>/<name>.bin */
    const VbfPiece *pieces;
    int count;
} VbfPack;

/* archive: UTF-8, with its folder. The packs must stay where they are. The first pack is the one the page can't do
 * without; pieces of it that the archive does not have are named in vbf_body(). 128 packs at most, 256 pieces each. */
void vbf_setup(const char *archive, const char *cache_dir, const VbfPack *packs, int count);
void vbf_start(void);   /* once; later calls do nothing */
/* "state":"waiting|copying|ready|failed","ready":[names of the packs that may be read],"missing":[keys of the first pack] */
void vbf_body(Buf *b);
