/* The helper without Windows: the "game" is a file of memory pieces (u64 address, u32 size, bytes).
 *   helper <memory file> <game folder> <the helper's own folder> <port>
 * The game runs while the memory file exists; the test replaces it whole. Settings, from the environment:
 *   SLOW_MS   how long every read takes
 *   MODULES   where modules are, "FFX.exe=e00000,other.dll=10000000"; the game itself is at FAKE_BASE if not named
 *   ALSO      other programs that run, "FFX-2.exe,Launcher.exe"
 *   AGAIN     set: an earlier reader stopped by itself */
#include "../helper.h"
#include <pthread.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <unistd.h>

#define FAKE_BASE (helper()->top > TOP_32 ? 0x7FF612340000ull : 0x400000ull)

static const char *mem_file, *game_dir, *own_dir;
static uint8_t *mem;
static size_t mem_n;
static struct stat mem_was;

#ifdef __APPLE__
#define CHANGED_AT st_mtimespec
#else
#define CHANGED_AT st_mtim
#endif
/* The number of a file alone is not enough: Linux gives a new file that of one just deleted. */
static int same_file(const struct stat *a, const struct stat *b) {
    return a->st_ino == b->st_ino && a->st_size == b->st_size && a->CHANGED_AT.tv_sec == b->CHANGED_AT.tv_sec && a->CHANGED_AT.tv_nsec == b->CHANGED_AT.tv_nsec;
}
static int load(void) {
    struct stat s;
    if (stat(mem_file, &s)) return 0;
    if (mem && same_file(&s, &mem_was)) return 1;
    FILE *f = fopen(mem_file, "rb");
    if (!f) return 0;
    free(mem);
    mem = malloc((size_t)s.st_size + 1);
    mem_n = fread(mem, 1, (size_t)s.st_size, f);
    fclose(f);
    mem_was = s;
    return 1;
}
/* The entry of a comma list that is `name`, up to its '=' if it has one. */
static const char *entry(const char *list, const char *name) {
    size_t n = strlen(name);
    for (const char *p = list; p && *p; p = strchr(p, ',') ? strchr(p, ',') + 1 : NULL)
        if (!strncmp(p, name, n) && (!p[n] || p[n] == ',' || p[n] == '=')) return p + n;
    return NULL;
}

uint32_t plat_ms(void) { struct timeval t; gettimeofday(&t, NULL); return (uint32_t)(t.tv_sec * 1000ull + (unsigned)t.tv_usec / 1000); }
void plat_sleep(uint32_t ms) { usleep(ms * 1000); }
int plat_quit(void) { return getppid() == 1; }
uint32_t plat_find(const char *exe) {
    if (!strcmp(exe, helper()->game)) return access(mem_file, F_OK) ? 0 : 7;
    return entry(getenv("ALSO"), exe) ? 8 : 0;
}
uint64_t plat_module(uint32_t pid, const char *name) {
    (void)pid;
    const char *at = entry(getenv("MODULES"), name);
    return at && *at == '=' ? strtoull(at + 1, NULL, 16) : !strcmp(name, helper()->game) ? FAKE_BASE : 0;
}
int plat_open(uint32_t pid) { (void)pid; return load(); }
int plat_read(uint64_t va, void *out, uint32_t n) {
    if (getenv("SLOW_MS")) plat_sleep((uint32_t)atoi(getenv("SLOW_MS")));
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
#ifdef HELPER_WRITES
/* into the memory file too, so the test can look */
int plat_write(uint64_t va, const void *in, uint32_t n) {
    if (!load()) return 0;
    for (size_t i = 0; i + 12 <= mem_n;) {
        uint64_t at;
        uint32_t size;
        memcpy(&at, mem + i, 8), memcpy(&size, mem + i + 8, 4);
        if (va >= at && va + n <= at + size) {
            size_t to = i + 12 + (size_t)(va - at);
            FILE *f = fopen(mem_file, "r+b");
            int good = f && !fseek(f, (long)to, SEEK_SET) && fwrite(in, 1, n, f) == n;
            if (f) fclose(f);
            memcpy(mem + to, in, n);
            return good;
        }
        i += 12 + (size_t)size;
    }
    return 0;
}
#endif
int plat_alive(void) { return !access(mem_file, F_OK); }
void plat_close(void) {}
static void *run(void *fn) { ((void (*)(void))fn)(); return NULL; }
int plat_thread(void (*fn)(void)) { pthread_t t; return !pthread_create(&t, NULL, run, (void *)fn); }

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
/* as on Windows, only a file that is there already */
int plat_save(const char *name, const uint8_t *data, size_t n) {
    FILE *f = in(own_dir, name, "r+b");
    int good = f && !ftruncate(fileno(f), 0) && fwrite(data, 1, n, f) == n;
    if (f) fclose(f);
    return good;
}
void plat_log(const char *fmt, ...) {
    char s[900]; /* one write for a line, also with two threads */
    va_list a;
    va_start(a, fmt);
    vsnprintf(s, sizeof s, fmt, a);
    va_end(a);
    fprintf(stderr, "%s\n", s);
}

int main(int n, char **a) {
    if (n < 5) return 2;
    mem_file = a[1], game_dir = a[2], own_dir = a[3];
    link_setup(getenv("DROIDDECK_COMPANION_TOKEN"), atoi(a[4]));
    helper_read(game_dir, own_dir, getenv("AGAIN") != NULL);
    return 0;
}
