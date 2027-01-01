// The real main.c with a reader that crashes when told to. Prints every message the page would get.
//   main-harness <what crashes: "stage" or a topic> <from which tick>
//   main-harness start <n>: the start instead. The game's thread takes its first message when the nth is posted, or
//                           after the wait for it is over. Prints whether reading and the picture thread got going.
#include <stdio.h>
#include <sys/socket.h>
static ssize_t to_page(int socket, const void *data, size_t size, int flags) {
    (void)socket, (void)flags;
    return (ssize_t)fwrite(data, 1, size, stdout);
}
static int always(int socket, const void *to, unsigned size) { return (void)socket, (void)to, (void)size, 0; }
#define send to_page
#define connect always
#include "../main.c"
#undef send
#undef connect

jmp_buf crash;
const char *const topic_names[TOPICS] = {"place", "outline", "rooms", "icons", "ori", "quests"};
static const char *breaks;
static int round_, from, timer = 1, flushed_locked;
#define ROUNDS 60

void reader_start(const struct il2cpp *functions) { (void)functions; }
const char *reader_missing(void) { return NULL; }
const char *reader_rejected(void) { return NULL; }
int reader_area(void) { return 1; }
enum topic reader_turn(void) {
    static int turn;
    return (enum topic)(1 + turn++ % (TOPICS - 1));
}
int reader_stage(void) {
    if (round_ >= from && !strcmp(breaks, "stage")) longjmp(crash, 1);
    return 4;
}
enum result reader_read(enum topic topic, int first, struct text *out) {
    static const char *const body[TOPICS] = {"", "\"area\":1,\"rooms\":[]", "\"area\":1,\"seen\":\"\"", "\"area\":1,\"list\":[", "\"light\":5", "\"list\":[]"};
    if (round_ >= from && !strcmp(breaks, topic_names[topic])) longjmp(crash, 1);
    if (topic == PLACE) snprintf(out->s, TEXT_MAX, "\"doing\":\"play\",\"area\":1,\"x\":%d,\"y\":0", round_);
    else if (first) strcpy(out->s, body[topic]);
    if (topic == ICONS && first) return READ_MORE; // comes in two pieces
    if (topic == ICONS) strcat(out->s, "]");
    return READ_OK;
}
int pictures_find(const struct store *a, struct picture *l, int n, breather r) { return (void)a, (void)l, (void)n, (void)r, -1; }
int pictures_copy(const struct store *d, const struct store *o, const struct picture *l, int n, uint32_t s, breather r) { return (void)d, (void)o, (void)l, (void)n, (void)s, (void)r, 0; }
uint32_t pictures_stamp(uint32_t build, const struct picture *list, int count) { return build; }
int pictures_ready(const struct store *f, uint32_t s) { return (void)f, (void)s, 0; }
ULONGLONG GetTickCount64(void) { return 1000; }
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

// ---- the start: worker() until it would look for DroidDeck again

static LRESULT (*hook)(int, WPARAM, LPARAM);
static void (*timer_at)(HWND, UINT, UINT_PTR, DWORD);
static int posted, copier;
// The game's thread takes a message: the hook sees it, and a timer set before that is due.
static void take_message(void) {
    if (timer_at) timer_at(NULL, 0, 1, 0);
    if (hook) hook(0, 0, 0);
}
HMODULE GetModuleHandleW(LPCWSTR name) {
    static char module[256];
    return (void)name, module;
}
FARPROC GetProcAddress(HMODULE module, const char *name) { return (void)name, module; }
BOOL EnumWindows(BOOL (*each)(HWND, LPARAM), LPARAM found) { return (void)each, *(HWND *)found = &posted, 1; }
HHOOK SetWindowsHookExW(int kind, LRESULT (*fn)(int, WPARAM, LPARAM), HINSTANCE module, DWORD thread) {
    return (void)kind, (void)module, (void)thread, hook = fn, &posted;
}
BOOL UnhookWindowsHookEx(HHOOK h) { return (void)h, hook = NULL, 1; }
UINT_PTR SetTimer(HWND window, UINT_PTR id, UINT ms, void (*fn)(HWND, UINT, UINT_PTR, DWORD)) {
    return (void)window, (void)id, (void)ms, timer_at = fn, 1;
}
BOOL PostThreadMessageW(DWORD thread, UINT message, WPARAM w, LPARAM l) {
    (void)thread, (void)message, (void)w, (void)l;
    if (++posted >= from) take_message();
    return 1;
}
HANDLE CreateThread(void *s, size_t n, LPTHREAD_START_ROUTINE fn, void *arg, DWORD flags, DWORD *id) {
    (void)s, (void)n, (void)arg, (void)flags, (void)id;
    if (fn == (LPTHREAD_START_ROUTINE)(void *)copy_pictures) copier++;
    return &posted;
}
DWORD WaitForSingleObject(HANDLE h, DWORD ms) { return (void)h, ms == INFINITE ? 0 : WAIT_TIMEOUT; }
DWORD GetEnvironmentVariableA(const char *name, char *to, DWORD size) { return (void)name, (void)size, strcpy(to, "1"), 1; }
void Sleep(DWORD ms) {
    if (ms != 2000) return;
    take_message(), take_message();
    printf("{\"reads\":%s,\"copiers\":%d,\"hooked\":%s}\n", timer_runs ? "true" : "false", copier, hook ? "true" : "false");
    exit(0);
}

int main(int argc, char **argv) {
    breaks = argc > 1 ? argv[1] : "";
    from = argc > 2 ? atoi(argv[2]) : 0;
    InitializeCriticalSection(&lock);
    InitializeCriticalSection(&log_lock);
    if (!strcmp(breaks, "start")) worker(NULL);
    strcpy(session, "s");
    write_early(0);
    if (flushed_locked) return 2;
    watching = 1;
    unsigned sent[TOPICS] = {0};
    for (round_ = 0; round_ < ROUNDS && timer; round_++) {
        tick(NULL, 0, 1, 0);
        for (int t = 0; t < TOPICS; t++)
            if (latest[t].version != sent[t]) send_topic(1, topic_names[t], latest[t].body), sent[t] = latest[t].version;
    }
    send_hello(1);
    printf("{\"rounds\":%d,\"beats\":%s}\n", round_, stopped ? "false" : "true");
    return 0;
}
