/* A game of nothing but a counter and a name, for the tests of the shared parts. */
#include "helper.h"
#include <stdlib.h>
#include <string.h>

enum { HELLO, STEPS, STATE, NTOPICS };
enum { ATTACHED, NUMBER };

const Helper *helper(void) {
    static const char *const topics[] = { "hello", "steps", "state", NULL }, *const names[] = { "attached", "number", NULL };
    static const char *const watch[] = { "Launcher.exe", "Toy.exe", "-Service.exe", NULL };
    static const Helper h = {
        .title = "Toy", .version = "1.2.3", .starter = "Launcher.exe", .game = "Toy.exe", .watch = watch, .linger_ms = 5000,
        .log = "toy.log", .port = 1, .topics = topics, .steps = names, .steps_topic = STEPS, .calls = 10, .bytes = 100000, .top = TOP_32,
    };
    return &h;
}

static void state(uint32_t base) {
    uint8_t big[70000]; /* more than goes in one read */
    char name[17] = "";
    uint32_t n;
    if (!mem_u32(base + 0x1000, &n) || !mem_read(base + 0x1004, name, 16)) { step_to(NUMBER, 2, "it \"moved\""); return; }
    Buf b = begin();
    put(&b, "\"n\":%u,\"big\":%d,\"name\":", n, mem_read(base + 0x2000, big, sizeof big) && big[0] == 1 && big[sizeof big - 1] == 2);
    put_text(&b, name);
    set(STATE, &b);
    step_to(NUMBER, 1, NULL);
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    int live = 0, was = 0;
    uint32_t base = 0;
    size_t n;
    uint8_t *file = file_whole("data/file.bin", 100, &n);
    Buf b = begin();
    put(&b, "\"again\":%d,\"dirs\":%d,\"file\":%d", again, game_dir[0] && own_dir[0], file ? (int)n : -1);
    set(HELLO, &b);
    free(file);
    session_new(), steps_clear();
    while (!plat_quit()) {
        int link = link_poll();
        if (link && !was) slow_from_now();
        was = link != 0;
        if (live && !plat_alive()) plat_close(), live = 0, forget(STATE), session_new(), steps_clear();
        uint32_t pid = live ? 0 : plat_find("Toy.exe"), stamp, size;
        if (pid && (base = (uint32_t)plat_module(pid, "Toy.exe")) && plat_open(pid))
            live = mem_program(base, &stamp, &size) && stamp == 0x1234 && size == 0x20000, step_to(ATTACHED, live ? 1 : 2, live ? NULL : "another build");
#ifdef HELPER_WRITES
        for (char *line; (line = link_heard());) {
            const char *args = link_args(line, "name");
            if (live && args && !strcmp(args, "{\"to\":\"new\"}")) plat_write(base + 0x1004, "new", 4);
        }
#endif
        if (live && !why_stopped[0]) {
            state(base);
            const char *why = too_slow_look();
            if (why) forget(STATE), strcpy(why_stopped, why), steps();
            if (rate_look(4000)) steps();
        }
        flush(link == 2);
        plat_sleep(20);
    }
}
