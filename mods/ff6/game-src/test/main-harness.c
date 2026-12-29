// The real main.c with a reader that crashes when told to. Prints every message the page would get.
//   main-harness <what crashes: "stage" or a topic> <from which tick>
//   main-harness class: the reader misses the name everything hangs on
//   main-harness function | hook | silent | late: the timer does not start, as GameAssembly.dll lacks a function, the
//   hook is refused, or the game's thread does not answer; "late": it answers after all
#include <stdio.h>
#include <sys/socket.h>
static ssize_t to_page(int socket, const void *data, size_t size, int flags) {
    (void)socket, (void)flags;
    return (ssize_t)fwrite(data, 1, size, stdout);
}
#define send to_page
#include "../main.c"
#undef send

jmp_buf crash;
const char *const topic_names[TOPICS] = {"place", "party", "bag", "flags", "battle"};
static const char *breaks;
static int round_, from, timer = 1, flushed_locked;

void reader_start(const struct il2cpp *functions) { (void)functions; }
static int is(const char *what) { return !strcmp(breaks, what); }
const char *reader_missing(void) { return is("class") ? "UserDataManager" : NULL; }
int reader_stage(void) {
    if (round_ >= from && !strcmp(breaks, "stage")) longjmp(crash, 1);
    return is("class") ? 2 : 4;
}
enum result reader_read(enum topic topic, struct text *out) {
    static const char *const body[TOPICS] = {
        "\"map\":396,\"x\":14,\"y\":49", "\"members\":[{\"id\":2,\"hp\":688}]", "\"items\":[[2,12]]",
        "\"story\":\"00000001\",\"treasure\":\"00000001\"", "\"on\":true,\"enemies\":[{\"uid\":1,\"id\":264,\"hp\":2410}]"};
    if (round_ >= from && !strcmp(breaks, topic_names[topic])) longjmp(crash, 1);
    strcpy(out->s, body[topic]);
    return READ_OK;
}
ULONGLONG GetTickCount64(void) { return 1000; }
FARPROC GetProcAddress(HMODULE module, const char *name) { return (void)module, (void)name, is("function") ? NULL : (FARPROC)1; }
HHOOK SetWindowsHookExW(int kind, LRESULT (*fn)(int, WPARAM, LPARAM), HINSTANCE module, DWORD thread) {
    return (void)kind, (void)fn, (void)module, (void)thread, is("hook") ? NULL : (HHOOK)1;
}
BOOL KillTimer(HWND window, UINT_PTR id) { return (void)window, (void)id, timer = 0, 1; }
BOOL WriteFile(HANDLE file, const void *data, DWORD size, DWORD *written, void *unused) {
    return (void)file, (void)data, (void)unused, *written = size, 1;
}
// The slow part of the log: nobody who needs a lock may be kept waiting.
BOOL FlushFileBuffers(HANDLE file) {
    (void)file;
    if (pthread_mutex_trylock(&lock) || pthread_mutex_trylock(&log_lock)) flushed_locked = 1;
    else pthread_mutex_unlock(&lock), pthread_mutex_unlock(&log_lock);
    return 1;
}

int main(int argc, char **argv) {
    breaks = argc > 1 ? argv[1] : "";
    from = argc > 2 ? atoi(argv[2]) : 0;
    InitializeCriticalSection(&lock);
    InitializeCriticalSection(&log_lock);
    strcpy(session, "s");
    write_early(0);
    if (flushed_locked) return 2;
    watching = 1;
    if (is("function") || is("hook") || is("silent") || is("late")) {
        start_timer();
        send_hello(1);
        if (!is("late")) return 0;
    }
    unsigned sent[TOPICS] = {0};
    for (round_ = 0; round_ < 24 && timer; round_++) {
        tick(NULL, 0, 1, 0);
        send_hello(1);
        for (int t = 0; t < TOPICS; t++)
            if (latest[t].version != sent[t]) send_topic(1, topic_names[t], latest[t].body), sent[t] = latest[t].version;
    }
    return 0;
}
