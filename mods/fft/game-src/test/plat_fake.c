/* The helper without Windows: the "game" is a file of memory pieces (u64 address, u32 size, bytes).
 * plat_fake <memory file> <program file> <names file> <port>. The game runs while the file exists. */
#include "../core.h"
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <unistd.h>

static const char *mem_file, *exe_file, *names_file;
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
uint32_t plat_find(const char *exe) { return !strcmp(exe, "FFT_enhanced.exe") && !access(mem_file, F_OK) ? 7 : 0; }
int plat_open(uint32_t pid, const char *exe, uint64_t *base) { (void)pid, (void)exe; *base = 0x7FF612340000ull; return load(); }
int plat_read(uint64_t va, void *out, uint32_t n) {
    static int slow = -1; /* ms every read takes */
    if (slow < 0) slow = getenv("FFT_SLOW_MS") ? atoi(getenv("FFT_SLOW_MS")) : 0;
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
uint8_t *plat_file(const char *which, size_t *n) {
    FILE *f = fopen(!strcmp(which, "exe") ? exe_file : names_file, "rb");
    if (!f) return NULL;
    uint8_t *p = malloc(64u << 20);
    *n = fread(p, 1, 64u << 20, f);
    fclose(f);
    return p;
}
int plat_alive(void) { return !access(mem_file, F_OK); }
void plat_close(void) {}
void plat_log(const char *fmt, ...) { va_list a; va_start(a, fmt); vfprintf(stderr, fmt, a); va_end(a); fputc('\n', stderr); }

int main(int n, char **a) {
    if (n < 5) return 2;
    mem_file = a[1], exe_file = a[2], names_file = a[3];
    link_setup(getenv("DROIDDECK_COMPANION_TOKEN"), atoi(a[4]));
    game_run();
    return 0;
}
