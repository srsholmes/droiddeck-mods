/* The helper without Windows: the "game" is a file of memory pieces (u32 address, u32 size, bytes).
 * plat_fake <memory file> <game folder> <cache folder> <port>. The game runs while the file exists. */
#include "../core.h"
#include <pthread.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <unistd.h>

static const char *mem_file;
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
    mem = malloc((size_t)s.st_size);
    mem_n = fread(mem, 1, (size_t)s.st_size, f);
    fclose(f);
    mem_was = s;
    return 1;
}
uint32_t plat_ms(void) { struct timeval t; gettimeofday(&t, NULL); return (uint32_t)(t.tv_sec * 1000ull + (unsigned)t.tv_usec / 1000); }
void plat_sleep(uint32_t ms) { usleep(ms * 1000); }
int plat_quit(void) { return getppid() == 1; }
uint32_t plat_find(const char *exe) { return !strcmp(exe, "Chrono Trigger.exe") && !access(mem_file, F_OK) ? 7 : 0; }
int plat_open(uint32_t pid) { (void)pid; return load(); }
uint32_t plat_module(uint32_t pid, const char *name) { (void)pid; return !strcmp(name, "libcocos2d.dll") ? 0x10000000 : 0x00400000; }
int plat_read(uint32_t va, void *out, uint32_t n) {
    static int slow = -1; /* ms every read takes */
    if (slow < 0) slow = getenv("CT_SLOW_MS") ? atoi(getenv("CT_SLOW_MS")) : 0;
    if (slow) plat_sleep((uint32_t)slow);
    if (!load()) return 0;
    for (size_t i = 0; i + 8 <= mem_n;) {
        uint32_t h[2];
        memcpy(h, mem + i, 8);
        if (va >= h[0] && (uint64_t)va + n <= (uint64_t)h[0] + h[1]) return memcpy(out, mem + i + 8 + (va - h[0]), n), 1;
        i += 8 + h[1];
    }
    return 0;
}
int plat_alive(void) { return !access(mem_file, F_OK); }
void plat_close(void) {}
void plat_log(const char *fmt, ...) { va_list a; va_start(a, fmt); vfprintf(stderr, fmt, a); va_end(a); fputc('\n', stderr); }
static void *run(void *fn) { ((void (*)(void))fn)(); return NULL; }
int plat_thread(void (*fn)(void)) { pthread_t t; return !pthread_create(&t, NULL, run, (void *)fn); }

int main(int n, char **a) {
    if (n < 5) return 2;
    mem_file = a[1];
    art_setup(a[2], a[3]);
    link_setup(getenv("DROIDDECK_COMPANION_TOKEN"), atoi(a[4]));
    game_run();
    return 0;
}
