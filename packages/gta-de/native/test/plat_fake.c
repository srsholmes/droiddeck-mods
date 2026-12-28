/* The helper without Windows: the "game" is a file of memory pieces (u64 address, u32 size, bytes).
 * plat_fake <memory file> <game folder> <own folder> <port>. The game runs while the memory file exists.
 * GTADE_UNPACK names a library with `int kraken(in, n, out, size)`, only for private tests with the real files. */
#include "../gta_de.h"
#include <dlfcn.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <unistd.h>

static const char *mem_file, *game_dir, *own_dir;
static uint8_t *mem;
static size_t mem_n;
static struct stat mem_was;

static int load(void) {
    struct stat s;
    if (stat(mem_file, &s)) return 0;
    if (mem && s.st_ino == mem_was.st_ino) return 1; /* the test replaces the file whole */
    FILE *f = fopen(mem_file, "rb");
    if (!f) return 0;
    free(mem);
    mem = malloc((size_t)s.st_size + 1);
    mem_n = fread(mem, 1, (size_t)s.st_size, f);
    fclose(f);
    mem_was = s;
    return 1;
}
uint32_t plat_ms(void) { struct timeval t; gettimeofday(&t, NULL); return (uint32_t)(t.tv_sec * 1000ull + (unsigned)t.tv_usec / 1000); }
void plat_sleep(uint32_t ms) { usleep(ms * 1000); }
int plat_quit(void) { return getppid() == 1; }
uint32_t plat_find(const char *exe) { return !strcmp(exe, GAME.exe) && !access(mem_file, F_OK) ? 7 : 0; }
int plat_open(uint32_t pid, const char *exe, uint64_t *base) { (void)pid, (void)exe; *base = 0x7FF612340000ull; return load(); }
int plat_read(uint64_t va, void *out, uint32_t n) {
    static int slow = -1; /* ms every read takes */
    if (slow < 0) slow = getenv("GTADE_SLOW_MS") ? atoi(getenv("GTADE_SLOW_MS")) : 0;
    if (slow) plat_sleep((uint32_t)slow);
    if (!load()) return 0;
    for (size_t i = 0; i + 12 <= mem_n;) {
        uint64_t at;
        uint32_t size;
        memcpy(&at, mem + i, 8), memcpy(&size, mem + i + 8, 4);
        if (va >= at && va + n <= at + size) return memcpy(out, mem + i + 12 + (va - at), n), 1;
        i += 12 + (size_t)size;
    }
    return 0;
}
int plat_alive(void) { return !access(mem_file, F_OK); }
void plat_close(void) {}
static FILE *in(const char *dir, const char *name, const char *how) {
    char p[2000];
    snprintf(p, sizeof p, "%s/%s", dir, name);
    return fopen(p, how);
}
void *plat_file(const char *path) { return in(game_dir, path, "rb"); }
int64_t plat_file_size(void *f) { return fseeko(f, 0, SEEK_END) ? -1 : ftello(f); }
int plat_file_read(void *f, uint64_t at, void *out, uint32_t n) { return !fseeko(f, (off_t)at, SEEK_SET) && fread(out, 1, n, f) == n; }
void plat_file_close(void *f) { fclose(f); }
int plat_own(const char *name, uint64_t at, void *out, uint32_t n) {
    FILE *f = in(own_dir, name, "rb");
    int good = f && plat_file_read(f, at, out, n);
    if (f) fclose(f);
    return good;
}
int plat_save(const char *name, const uint8_t *data, size_t n) {
    FILE *f = in(own_dir, name, "wb");
    int good = f && fwrite(data, 1, n, f) == n;
    if (f) fclose(f);
    return good;
}
int plat_unpack(const uint8_t *p, int n, uint8_t *out, int size) {
    static int (*go)(const uint8_t *, int, uint8_t *, int);
    if (!go && getenv("GTADE_UNPACK")) { void *l = dlopen(getenv("GTADE_UNPACK"), RTLD_NOW), *f = l ? dlsym(l, "kraken") : NULL; memcpy(&go, &f, sizeof go); }
    return go && go(p, n, out, size) == size;
}
void plat_log(const char *fmt, ...) { va_list a; va_start(a, fmt); vfprintf(stderr, fmt, a); va_end(a); fputc('\n', stderr); }

int main(int n, char **a) {
    if (n < 5) return 2;
    mem_file = a[1], game_dir = a[2], own_dir = a[3];
    link_setup(getenv("DROIDDECK_COMPANION_TOKEN"), atoi(a[4]));
    reader_run(getenv("GTADE_AGAIN") != NULL);
    return 0;
}
