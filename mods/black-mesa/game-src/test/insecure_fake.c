/* The running game's proof in the tests. It is process 7, as in plat_fake.c. From the environment and the game's folder:
 *   CHILD             the process our starter started; 7 unless given
 *   file "command"    what Windows tells about its command line; without the file it can't
 *   file "own_copy"   the command line in the game's memory
 *   ASK_FAILS         set: Windows fails to answer */
#include "../insecure.h"
#include "helper.h"
#include <stdlib.h>
#include <string.h>

static int line_of(const char *file, wchar_t *out, size_t cap) {
    size_t n;
    uint8_t *f = file_whole(file, 4000, &n);
    if (!f || n >= cap) return free(f), 0;
    for (size_t i = 0; i < n; i++) out[i] = f[i];
    out[n] = 0;
    free(f);
    return 1;
}
static uint32_t child(void) { return getenv("CHILD") ? (uint32_t)atoi(getenv("CHILD")) : 7; }
static int is_child(uint32_t pid) { return pid == child(); }
static int command_line(uint32_t pid, wchar_t *out, size_t cap) { (void)pid; return getenv("ASK_FAILS") ? -1 : line_of("command", out, cap); }
static int open_it(uint32_t pid) { plat_log("test: opened"); return plat_open(pid); }
static int own_copy(wchar_t *out, size_t cap) { plat_log("test: its own copy"); return line_of("own_copy", out, cap); }
static void close_it(void) { plat_log("test: closed"); plat_close(); }

uint32_t plat_child(void) { return child() == 7 && plat_alive() ? 7 : 0; }
int plat_open_proven(uint32_t pid) {
    static const Asking ask = { is_child, command_line, open_it, own_copy, close_it };
    return insecure_open(&ask, pid);
}
