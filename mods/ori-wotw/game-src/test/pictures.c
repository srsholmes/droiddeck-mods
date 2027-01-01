// Runs pictures.c outside the game: pictures <folder with the archives> <output folder> [area ...]
//   <folder>/resources.assets(.resS) -> <output>/map-<area>.bin, <folder>/sharedassets1.assets(.resS) -> <output>/art.bin
// Without areas: all of them. The output holds the game's art: keep it out of the repository.
#include "../pictures.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../picture-list.h"

static int get(void *f, uint64_t at, void *to, uint32_t n) { return !fseeko(f, (off_t)at, SEEK_SET) && fread(to, 1, n, f) == n; }
static int set(void *f, uint64_t at, const void *from, uint32_t n) { return !fseeko(f, (off_t)at, SEEK_SET) && fwrite(from, 1, n, f) == n; }
static int rests;
static int rest(void) { return ++rests; }

static struct store open_store(const char *folder, const char *name, const char *how) {
    char path[1024];
    snprintf(path, sizeof path, "%s/%s", folder, name);
    FILE *f = fopen(path, how);
    if (!f) perror(path), exit(1);
    fseeko(f, 0, SEEK_END);
    return (struct store){f, get, set, (uint64_t)ftello(f)};
}

// One more or one other picture in the list, or another build: not the same file
static int stamps(void) {
    struct picture two[] = {{.name = "a", .most = 128}, {.name = "b", .most = 128}}, other[] = {{.name = "a", .most = 128}, {.name = "c", .most = 128}};
    uint32_t s = pictures_stamp(7, two, 2);
    return s == pictures_stamp(7, two, 2) && s != pictures_stamp(8, two, 2) && s != pictures_stamp(7, two, 1) && s != pictures_stamp(7, other, 2);
}

static void make(const char *in, const char *archive, const char *out, const char *name, struct picture *list, int count) {
    char data[64];
    snprintf(data, sizeof data, "%s.resS", archive);
    struct store assets = open_store(in, archive, "rb"), res = open_store(in, data, "rb"), file = open_store(out, name, "wb+");
    int found = pictures_find(&assets, list, count, rest);
    int ok = found > 0 && pictures_copy(&res, &file, list, count, 0x5fb441a5, rest);
    fseeko(file.file, 0, SEEK_END);
    file.size = (uint64_t)ftello(file.file);
    printf("%s found %d of %d copied %d ready %d other-build %d bytes %llu\n", name, found, count, ok, pictures_ready(&file, 0x5fb441a5), pictures_ready(&file, 1), (unsigned long long)file.size);
    for (int i = 0; i < count; i++)
        if (!list[i].size) printf("missing %s\n", list[i].name);
    fclose(assets.file), fclose(res.file), fclose(file.file);
}

int main(int argc, char **argv) {
    if (argc < 3) return 1;
    for (int i = 0; i < AREA_MAPS; i++) {
        int wanted = argc == 3;
        for (int a = 3; a < argc; a++) wanted |= atoi(argv[a]) == area_maps[i].area;
        if (!wanted) continue;
        char name[32];
        snprintf(name, sizeof name, "map-%d.bin", area_maps[i].area);
        struct picture map = {.name = area_maps[i].name, .most = 4096};
        make(argv[1], "resources.assets", argv[2], name, &map, 1);
    }
    if (argc == 3) make(argv[1], "sharedassets1.assets", argv[2], "art.bin", art, ART);
    printf("stamps %s\n", stamps() ? "differ" : "are the same");
    printf("rests %d\n", rests);
    return 0;
}
