// Copies the few pictures the page needs out of the game's own archives into small files of ours. The page cannot do
// this itself: the archives are 0.6 to 1.3 GB, and a web page would have to read them from the start.
// No Windows code here: test/pictures.c runs the same file on a Mac or Linux.
#ifndef PICTURES_H
#define PICTURES_H
#include <stdint.h>

// Reads or writes exactly `size` bytes at `at`; returns 0 when that is not possible.
struct store {
    void *file;
    int (*read)(void *file, uint64_t at, void *to, uint32_t size);
    int (*write)(void *file, uint64_t at, const void *from, uint32_t size);
    uint64_t size;
};

#define NAME_MAX_ 40
struct picture {
    const char *name; // the texture's name in the game
    int most;         // the longest side wanted; a smaller copy is taken when the game has one
    // filled in by pictures_find
    int width, height, format; // 10: DXT1, 12: DXT5
    uint64_t at;
    uint32_t size;
};

// Our file: head, then one entry per picture, then the data. All numbers little-endian.
//   head:  "ORIPICT1", u32 stamp, u32 number of pictures, u32 size of the whole file, u32 0
//   entry: name padded with zeros to 40 bytes, u16 width, u16 height, u32 format, u32 at, u32 size, u32 0, u32 0
// The head is written last: a file with a head is complete.
#define PICTURES_HEAD 24
#define PICTURES_ENTRY 64

// Called between pieces of work, so that the game has the disk to itself most of the time. Returns 0 to stop.
typedef int (*breather)(void);

// Fills in every picture that `assets` has. Returns how many were found, or -1 when the archive reads differently.
int pictures_find(const struct store *assets, struct picture *list, int count, breather rest);
// Copies the pictures found. `data` is the .resS file that belongs to the assets. Returns 1 when complete.
int pictures_copy(const struct store *data, const struct store *out, const struct picture *list, int count, uint32_t stamp, breather rest);
// The stamp for a file with this list: another build of the game or another list gives another one, so an update that asks
// for more pictures does not keep the old file.
uint32_t pictures_stamp(uint32_t build, const struct picture *list, int count);
// Is this file complete and from this build of the game?
int pictures_ready(const struct store *file, uint32_t stamp);
#endif
