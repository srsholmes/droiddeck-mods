// version.dll in the game's folder: hands the real version.dll's functions on, and tells DroidDeck what happens in
// the game. It reads only. Every failure ends the same way: a line in the log, and the game carries on.
//
//   worker thread:  finds the window -> hooks its message queue once -> talks to DroidDeck
//   game thread:    a timer twice a second, between frames -> one slice of reader.c -> plain text, handed over under a lock
//   picture thread: at the lowest priority, copies the pictures the page needs -> pictures.c
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>

#include "picture-list.h"
#include "reader.h"

#define VERSION "0.1.2"
#ifndef SOURCE_HASH
#define SOURCE_HASH "unknown"
#endif
#define GAME L"oriwotw.exe"
#define LOG_MAX (64 * 1024)
#define EARLY_MS 20000 // a start that ends before this counts as a crash
#define EARLY_MAX 3
#define STRIKES 3

__attribute__((used)) static const char source_hash[] = "ori-wotw-companion source " SOURCE_HASH;

// ---- the real version.dll

#define FORWARD(X)                                                                                                  \
    X(GetFileVersionInfoA) X(GetFileVersionInfoByHandle) X(GetFileVersionInfoExA) X(GetFileVersionInfoExW)          \
    X(GetFileVersionInfoSizeA) X(GetFileVersionInfoSizeExA) X(GetFileVersionInfoSizeExW) X(GetFileVersionInfoSizeW) \
    X(GetFileVersionInfoW) X(VerFindFileA) X(VerFindFileW) X(VerInstallFileA) X(VerInstallFileW)                    \
    X(VerLanguageNameA) X(VerLanguageNameW) X(VerQueryValueA) X(VerQueryValueW)

typedef UINT_PTR(WINAPI *any_function)(UINT_PTR, UINT_PTR, UINT_PTR, UINT_PTR, UINT_PTR, UINT_PTR, UINT_PTR, UINT_PTR);

static FARPROC real(const char *name) {
    static HMODULE volatile module;
    if (!module) {
        WCHAR path[MAX_PATH + 16];
        UINT n = GetSystemDirectoryW(path, MAX_PATH);
        if (!n || n >= MAX_PATH) return NULL;
        lstrcatW(path, L"\\version.dll");
        module = LoadLibraryW(path);
    }
    return module ? GetProcAddress(module, name) : NULL;
}

// All of them take at most eight whole numbers or pointers, so one shape fits all. version.def gives them their names.
#define X(name)                                                                                                       \
    UINT_PTR WINAPI proxy_##name(UINT_PTR a, UINT_PTR b, UINT_PTR c, UINT_PTR d, UINT_PTR e, UINT_PTR f, UINT_PTR g, UINT_PTR h) { \
        static any_function volatile next;                                                                            \
        if (!next) next = (any_function)(void *)real(#name);                                                          \
        return next ? next(a, b, c, d, e, f, g, h) : 0;                                                               \
    }
FORWARD(X)
#undef X

// ---- log: ori-wotw-companion.log beside the game. The first line counts starts that ended early.

static WCHAR folder[MAX_PATH]; // the game's, with a backslash at the end
static HANDLE log_file = INVALID_HANDLE_VALUE;
static CRITICAL_SECTION log_lock; // its own: writing a file must not hold up the game thread at the shared lock
static ULONGLONG started;

static void log_line(const char *format, ...) {
    char line[512];
    int n = snprintf(line, sizeof line, "%7.1f  ", (double)(GetTickCount64() - started) / 1000);
    va_list args;
    va_start(args, format);
    int m = vsnprintf(line + n, sizeof line - (size_t)n - 2, format, args);
    va_end(args);
    n = m < 0 ? n : min(n + m, (int)sizeof line - 3);
    line[n++] = '\r';
    line[n++] = '\n';
    EnterCriticalSection(&log_lock);
    if (log_file != INVALID_HANDLE_VALUE && GetFileSize(log_file, NULL) < LOG_MAX) {
        DWORD written;
        SetFilePointer(log_file, 0, NULL, FILE_END);
        WriteFile(log_file, line, (DWORD)n, &written, NULL);
    }
    LeaveCriticalSection(&log_lock);
}

static void write_early(int count) {
    char line[32];
    DWORD written;
    int n = snprintf(line, sizeof line, "early exits: %d\r\n", count);
    EnterCriticalSection(&log_lock);
    SetFilePointer(log_file, 0, NULL, FILE_BEGIN);
    WriteFile(log_file, line, (DWORD)n, &written, NULL);
    LeaveCriticalSection(&log_lock);
    FlushFileBuffers(log_file); // slow on some drives, so after the lock: the game thread logs too
}

// Starts a new log. Returns how many starts in a row ended early before this one.
static int open_log(void) {
    WCHAR path[MAX_PATH + 32];
    lstrcpyW(path, folder);
    lstrcatW(path, L"ori-wotw-companion.log");
    log_file = CreateFileW(path, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ, NULL, OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
    if (log_file == INVALID_HANDLE_VALUE) return 0;
    char line[32] = {0};
    DWORD got = 0;
    int early = 0;
    if (ReadFile(log_file, line, sizeof line - 1, &got, NULL)) sscanf(line, "early exits: %d", &early);
    if (early < 0 || early > EARLY_MAX) early = 0;
    SetFilePointer(log_file, 0, NULL, FILE_BEGIN);
    SetEndOfFile(log_file);
    return early;
}

// ---- what both threads share, under the lock

static CRITICAL_SECTION lock;
struct shared {
    char *body;
    unsigned version; // goes up with every change; 0: never read
};
#define PICTURES TOPICS // one more topic, filled by the picture thread
#define ALL (TOPICS + 1)
static struct shared latest[ALL];
static char off[TOPICS][96]; // what was not found, for the page
static int gone[TOPICS];     // not read any more. Game thread only
static int stage = 1, braked;
static unsigned hello_version = 1;
static LONG slowest_us;
static const char *slowest_what;
static volatile LONG area_seen; // the area Ori is in, for the picture thread
static const char *build = NULL; // the game version this was made for, once recognised
static unsigned build_stamp;     // which build it is, known or not
static volatile LONG watching; // DroidDeck is connected
static volatile LONG timer_runs;
static volatile LONG stopped; // gave up on something the page stands on: no more beats, so the page says it is old

// ---- game thread

static __declspec(noinline) enum result guarded_read(enum topic topic, int first, struct text *out, int *crashed) {
    __try {
        return reader_read(topic, first, out);
    } __except (EXCEPTION_EXECUTE_HANDLER) {
        *crashed = 1;
        return READ_LATER;
    }
}

static __declspec(noinline) int guarded_stage(int *crashed) {
    __try {
        return reader_stage();
    } __except (EXCEPTION_EXECUTE_HANDLER) {
        *crashed = 1;
        return 2;
    }
}

static void report(enum topic topic, const char *why) {
    EnterCriticalSection(&lock);
    snprintf(off[topic], sizeof off[topic], "%s: %s", topic_names[topic], why);
    hello_version++;
    LeaveCriticalSection(&lock);
    log_line("%s: %s%s", topic_names[topic], why, gone[topic] ? ", switched off" : "");
}

static void publish(int topic, const char *text) {
    struct shared *s = &latest[topic];
    if (s->body && !strcmp(s->body, text)) return;
    char *copy = _strdup(text);
    if (!copy) return;
    EnterCriticalSection(&lock);
    char *old = s->body;
    s->body = copy;
    s->version++;
    LeaveCriticalSection(&lock);
    free(old);
}

static int strikes[TOPICS];

// Reads one slice of a topic. Returns 1 when more of it is to come.
static int read_slice(enum topic t, int first, struct text *text) {
    int crashed = 0;
    enum result result = guarded_read(t, first, text, &crashed);
    if (crashed) {
        log_line("reading %s failed (%d of %d)", topic_names[t], ++strikes[t], STRIKES);
        if (strikes[t] >= STRIKES) gone[t] = 1, report(t, "it kept failing");
        return 0;
    }
    if (result == READ_OK) strikes[t] = 0, publish(t, text->s);
    if (result == READ_NEVER) gone[t] = 1;
    for (const char *odd; (odd = reader_rejected());) log_line("left out, looks wrong: %s", odd);
    // One missing name costs one detail; the rest of the topic goes on.
    if (reader_missing() && !off[t][0]) report(t, reader_missing());
    return result == READ_MORE;
}

static void CALLBACK tick(HWND window, UINT message, UINT_PTR id, DWORD now) {
    (void)window, (void)message, (void)now;
    static struct text place, text; // the job's text is kept from slice to slice
    static int stage_strikes, more;
    static enum topic job;
    static LARGE_INTEGER frequency;
    InterlockedExchange(&timer_runs, 1);
    if (!watching) return;
    if (stage_strikes >= STRIKES || stopped) { // the rest too: any line would make the page look alive again
        KillTimer(NULL, id);
        InterlockedExchange(&stopped, 1);
        log_line("gave up reading the game");
        return;
    }
    if (!frequency.QuadPart) QueryPerformanceFrequency(&frequency);
    LARGE_INTEGER begin, end;
    QueryPerformanceCounter(&begin);

    const char *what = "stage";
    int crashed = 0, reached = guarded_stage(&crashed);
    if (crashed) log_line("reading the stage failed (%d of %d)", ++stage_strikes, STRIKES);
    else stage_strikes = 0;
    if (reached != stage && !crashed) {
        EnterCriticalSection(&lock);
        stage = reached;
        hello_version++;
        LeaveCriticalSection(&lock);
        log_line("stage %d", reached);
    }
    if (reached >= 3 && !crashed && !gone[PLACE]) read_slice(PLACE, 1, &place);
    // Where Ori is, every time; of all the rest one small piece per turn.
    if (reached == 4 && !crashed) {
        InterlockedExchange(&area_seen, reader_area());
        int first = !more;
        if (first) job = reader_turn();
        what = topic_names[job];
        more = !gone[job] && read_slice(job, first, &text);
    } else more = 0;
    if (gone[PLACE]) InterlockedExchange(&stopped, 1);
    QueryPerformanceCounter(&end);
    LONG us = (LONG)((end.QuadPart - begin.QuadPart) * 1000000 / frequency.QuadPart);
    if (us > slowest_us + slowest_us / 2) { // only when it matters: every change is a message
        EnterCriticalSection(&lock);
        slowest_us = us;
        slowest_what = what;
        hello_version++;
        LeaveCriticalSection(&lock);
        log_line("slowest read so far: %ld microseconds (%s)", us, what);
    }
}

// Runs once inside the game's message loop, between two frames, to start the timer on that thread.
static LRESULT CALLBACK on_message(int code, WPARAM wparam, LPARAM lparam) {
    static LONG done;
    if (code >= 0 && !InterlockedExchange(&done, 1)) SetTimer(NULL, 0, 500, tick);
    return CallNextHookEx(NULL, code, wparam, lparam);
}

// ---- worker thread

static BOOL CALLBACK pick_window(HWND window, LPARAM found) {
    DWORD process;
    WCHAR name[32];
    GetWindowThreadProcessId(window, &process);
    if (process != GetCurrentProcessId() || !GetClassNameW(window, name, 32) || lstrcmpW(name, L"UnityWndClass")) return TRUE;
    *(HWND *)found = window;
    return FALSE;
}

// Every build of the game's code carries its own stamp. Names are looked up in any version; this only tells the page
// whether anyone has checked them in this one.
static void recognise(HMODULE game) {
    static const struct { unsigned stamp, size; const char *name; } known[] = {KNOWN_BUILDS};
    const char *base = (const char *)game;
    const IMAGE_NT_HEADERS64 *nt = (const void *)(base + ((const IMAGE_DOS_HEADER *)base)->e_lfanew);
    unsigned stamp = nt->FileHeader.TimeDateStamp, size = nt->OptionalHeader.SizeOfImage;
    const char *name = NULL;
    for (size_t i = 0; i < sizeof known / sizeof *known; i++)
        if (known[i].stamp == stamp && known[i].size == size) name = known[i].name;
    EnterCriticalSection(&lock);
    build = name;
    build_stamp = stamp;
    hello_version++;
    LeaveCriticalSection(&lock);
    log_line("game code %08x, size %08x: %s", stamp, size, name ? name : "a version nobody has checked yet; names are looked up and what is missing is left out");
}

// Gets the timer going, now or when the game's thread next takes a message. Returns 0 when this game cannot be read.
static int start_timer(void) {
    HMODULE game = GetModuleHandleW(L"GameAssembly.dll");
    struct il2cpp functions;
    if (!game) return 0;
    recognise(game);
#define X(type, name, args)                                                          \
    if (!(functions.name = (type(*) args)(void *)GetProcAddress(game, "il2cpp_" #name))) { \
        log_line("GameAssembly.dll has no il2cpp_" #name);                             \
        return 0;                                                                      \
    }
    IL2CPP(X)
#undef X
    HWND window = NULL;
    EnumWindows(pick_window, (LPARAM)&window);
    DWORD thread = GetWindowThreadProcessId(window, NULL);
    reader_start(&functions);
    HHOOK hook = SetWindowsHookExW(WH_GETMESSAGE, on_message, NULL, thread);
    if (!hook) {
        log_line("could not hook the window (%lu)", GetLastError());
        return 0;
    }
    for (int i = 0; i < 300 && !timer_runs; i++) {
        PostThreadMessageW(thread, WM_NULL, 0, 0);
        Sleep(100);
    }
    // A thread that is still busy finds the hook when it is done: it stays, and nobody waits for it here.
    if (timer_runs) UnhookWindowsHookEx(hook);
    log_line(timer_runs ? "timer runs on the game's thread" : "the game's thread has not answered yet");
    return 1;
}

// ---- picture thread

static int read_at(void *file, uint64_t at, void *to, uint32_t size) {
    LARGE_INTEGER place = {.QuadPart = (LONGLONG)at};
    DWORD got;
    return SetFilePointerEx(file, place, NULL, FILE_BEGIN) && ReadFile(file, to, size, &got, NULL) && got == size;
}
static int write_at(void *file, uint64_t at, const void *from, uint32_t size) {
    LARGE_INTEGER place = {.QuadPart = (LONGLONG)at};
    DWORD done;
    return SetFilePointerEx(file, place, NULL, FILE_BEGIN) && WriteFile(file, from, size, &done, NULL) && done == size;
}
static int breathe(void) {
    Sleep(40);
    return 1;
}

// Only files that are there already: DroidDeck put them there empty and takes them away with the companion.
static struct store open_store(const WCHAR *name, int writing) {
    WCHAR path[MAX_PATH + 64];
    lstrcpyW(path, folder);
    lstrcatW(path, name);
    HANDLE file = CreateFileW(path, GENERIC_READ | (writing ? GENERIC_WRITE : 0), FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    LARGE_INTEGER size = {0};
    if (file != INVALID_HANDLE_VALUE) GetFileSizeEx(file, &size);
    return (struct store){file, read_at, write_at, (uint64_t)size.QuadPart};
}
static int is_open(const struct store *s) { return s->file != INVALID_HANDLE_VALUE; }
static void close_store(struct store *s) {
    if (is_open(s)) CloseHandle(s->file);
}

// Makes one of our files unless it is complete already. Returns 1 when the page can use it.
static int make(const WCHAR *name, const char *shown, const WCHAR *archive, struct picture *list, int count, uint32_t stamp) {
    WCHAR data_name[64];
    lstrcpyW(data_name, archive);
    lstrcatW(data_name, L".resS");
    struct store out = open_store(name, 1);
    if (!is_open(&out)) {
        log_line("pictures: %s was not installed", shown);
        return 0;
    }
    if (pictures_ready(&out, stamp)) {
        close_store(&out);
        return 1;
    }
    struct store assets = open_store(archive, 0), data = open_store(data_name, 0);
    ULONGLONG begin = GetTickCount64();
    int found = is_open(&assets) && is_open(&data) ? pictures_find(&assets, list, count, breathe) : -1, ok = 0;
    if (found > 0) {
        SetFilePointer(out.file, 0, NULL, FILE_BEGIN);
        SetEndOfFile(out.file);
        ok = pictures_copy(&data, &out, list, count, stamp, breathe);
    }
    close_store(&assets);
    close_store(&data);
    close_store(&out);
    log_line("pictures: %s, %d of %d found, %s, %llu ms", shown, max(found, 0), count, ok ? "copied" : found < 0 ? "the game's archive reads differently" : "not copied", GetTickCount64() - begin);
    return ok;
}

static DWORD WINAPI copy_pictures(void *unused) {
    (void)unused;
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_LOWEST);
    int state[AREA_MAPS] = {0}, art_state = 0; // 0 not tried, 1 there, 2 failed
    for (;;) {
        int area = area_seen, changed = 0;
        if (area && !art_state) {
            art_state = make(L"ori-wotw-companion\\art.bin", "the icons", L"oriwotw_Data\\sharedassets1.assets", art, ART, pictures_stamp(build_stamp, art, ART)) ? 1 : 2;
            changed = 1;
        }
        for (int i = 0; i < AREA_MAPS; i++) {
            if (area_maps[i].area != area || state[i]) continue;
            WCHAR name[48];
            char shown[24];
            wsprintfW(name, L"ori-wotw-companion\\map-%d.bin", area);
            snprintf(shown, sizeof shown, "map %d", area);
            struct picture map = {.name = area_maps[i].name, .most = 4096};
            state[i] = make(name, shown, L"oriwotw_Data\\resources.assets", &map, 1, build_stamp) ? 1 : 2;
            changed = 1;
        }
        if (changed) {
            char ready[128] = "", failed[128] = "", body[320];
            for (int i = 0; i < AREA_MAPS; i++) {
                char *list = state[i] == 1 ? ready : failed;
                if (state[i]) snprintf(list + strlen(list), 128 - strlen(list), "%s%d", *list ? "," : "", area_maps[i].area);
            }
            snprintf(body, sizeof body, "\"art\":%s,\"maps\":[%s],\"failed\":[%s]", art_state == 1 ? "true" : "false", ready, failed);
            publish(PICTURES, body);
        }
        Sleep(1000);
    }
}

struct message {
    char *s;
    size_t n, size;
};
static void add(struct message *m, const char *format, ...) {
    va_list args;
    va_start(args, format);
    int n = vsnprintf(NULL, 0, format, args);
    va_end(args);
    if (n < 0) return;
    if (m->n + (size_t)n + 1 > m->size) {
        size_t size = (m->n + (size_t)n + 1) * 2;
        char *s = realloc(m->s, size);
        if (!s) return;
        m->s = s;
        m->size = size;
    }
    va_start(args, format);
    vsnprintf(m->s + m->n, m->size - m->n, format, args);
    va_end(args);
    m->n += (size_t)n;
}

static char session[32];
static unsigned sequence;

static int send_all(SOCKET s, const char *data, size_t n) {
    while (n) {
        int sent = send(s, data, (int)min(n, 65536), 0);
        if (sent <= 0) return 0;
        data += sent;
        n -= (size_t)sent;
    }
    return 1;
}

static int send_topic(SOCKET s, const char *topic, const char *body) {
    struct message m = {0};
    add(&m, "{\"t\":\"%s\",\"v\":1,\"session\":\"%s\",\"seq\":%u%s%s}\n", topic, session, ++sequence, *body ? "," : "", body);
    int ok = m.s && send_all(s, m.s, m.n);
    free(m.s);
    return ok;
}

static int send_hello(SOCKET s) {
    struct message m = {0};
    EnterCriticalSection(&lock);
    add(&m, "\"exporter\":\"" VERSION "\",\"stage\":%d,\"off\":[", stage);
    const char *comma = "";
    for (int t = 0; t < TOPICS; t++)
        if (off[t][0]) {
            add(&m, "%s\"%s\"", comma, off[t]);
            comma = ",";
        }
    add(&m, "]%s", braked ? ",\"brake\":true" : "");
    if (build) add(&m, ",\"game\":\"%s\"", build);
    if (build_stamp) add(&m, ",\"stamp\":\"%08x\"", build_stamp);
    if (slowest_us) add(&m, ",\"slowUs\":%ld,\"slowWhat\":\"%s\"", slowest_us, slowest_what);
    LeaveCriticalSection(&lock);
    int ok = m.s && send_topic(s, "hello", m.s);
    free(m.s);
    return ok;
}

static SOCKET connect_to(unsigned short port, const char *token) {
    SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (s == INVALID_SOCKET) return s;
    struct sockaddr_in to = {.sin_family = AF_INET, .sin_port = htons(port)};
    to.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    int on = 1;
    DWORD patience = 5000;
    setsockopt(s, IPPROTO_TCP, TCP_NODELAY, (char *)&on, sizeof on);
    setsockopt(s, SOL_SOCKET, SO_SNDTIMEO, (char *)&patience, sizeof patience);
    if (connect(s, (struct sockaddr *)&to, sizeof to) || !send_all(s, token, strlen(token)) || !send_all(s, "\n", 1)) {
        closesocket(s);
        return INVALID_SOCKET;
    }
    return s;
}

static int closed(SOCKET s) {
    fd_set ready;
    struct timeval none = {0};
    char scrap[256];
    FD_ZERO(&ready);
    FD_SET(s, &ready);
    return select(0, &ready, NULL, NULL, &none) > 0 && recv(s, scrap, sizeof scrap, 0) <= 0;
}

// The game has lived long enough: this start was not an early exit.
static void note_calm(void) {
    static LONG calm;
    if (!braked && GetTickCount64() - started > EARLY_MS && !InterlockedExchange(&calm, 1)) write_early(0);
}

static void talk(SOCKET s) {
    unsigned sent_hello = 0, sent[ALL] = {0};
    ULONGLONG last = GetTickCount64();
    InterlockedExchange(&watching, 1);
    int ok = 1;
    while (ok && !closed(s)) {
        ULONGLONG before = last;
        EnterCriticalSection(&lock);
        unsigned hello = hello_version;
        LeaveCriticalSection(&lock);
        if (hello != sent_hello) {
            ok = send_hello(s);
            sent_hello = hello;
            last = GetTickCount64();
        }
        for (int t = 0; ok && t < ALL; t++) {
            EnterCriticalSection(&lock);
            unsigned version = latest[t].version;
            char *body = version != sent[t] ? _strdup(latest[t].body) : NULL;
            LeaveCriticalSection(&lock);
            if (!body) continue;
            ok = send_topic(s, t == PICTURES ? "pictures" : topic_names[t], body);
            free(body);
            sent[t] = version;
            last = GetTickCount64();
        }
        if (ok && !stopped && last == before && GetTickCount64() - last > 2000) {
            ok = send_topic(s, "beat", "");
            last = GetTickCount64();
        }
        note_calm();
        Sleep(100);
    }
    InterlockedExchange(&watching, 0);
}

static DWORD WINAPI worker(void *unused) {
    (void)unused;
    char port[8] = {0}, token[256] = {0};
    if (!GetEnvironmentVariableA("DROIDDECK_COMPANION_PORT", port, sizeof port)) return 0; // not started by DroidDeck: do nothing at all
    DWORD n = GetEnvironmentVariableA("DROIDDECK_COMPANION_TOKEN", token, sizeof token);
    if (!atoi(port) || !n || n >= sizeof token) return 0;

    started = GetTickCount64();
    int early = open_log();
    braked = early >= EARLY_MAX;
    write_early(braked ? early : early + 1);
    log_line("ori-wotw-companion " VERSION " (%.12s)", source_hash + sizeof "ori-wotw-companion source");
    if (braked) log_line("the game closed early %d times in a row: reading is off. Empty this file to try again.", early);
    snprintf(session, sizeof session, "%llx-%lx", (unsigned long long)GetTickCount64(), GetCurrentProcessId());

    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa)) return 0;
    int looked = braked, told = 0;
    for (;;) {
        // The window comes up a few seconds after the start. The page can already say "connected" before that.
        SOCKET s = connect_to((unsigned short)atoi(port), token);
        if (s != INVALID_SOCKET) {
            log_line("connected to DroidDeck");
            HANDLE talker = NULL;
            if (!looked) talker = CreateThread(NULL, 0, (LPTHREAD_START_ROUTINE)(void *)talk, (void *)s, 0, NULL);
            if (talker) {
                HWND window = NULL;
                while (!window && WaitForSingleObject(talker, 500) == WAIT_TIMEOUT)
                    if (GetModuleHandleW(L"GameAssembly.dll")) EnumWindows(pick_window, (LPARAM)&window);
                if (window) {
                    looked = 1;
                    EnterCriticalSection(&lock);
                    stage = 2;
                    hello_version++;
                    LeaveCriticalSection(&lock);
                    log_line("window found");
                    if (start_timer()) {
                        HANDLE copier = CreateThread(NULL, 0, copy_pictures, NULL, 0, NULL);
                        if (copier) CloseHandle(copier);
                    }
                }
                WaitForSingleObject(talker, INFINITE);
                CloseHandle(talker);
            } else talk(s);
            closesocket(s);
            log_line("DroidDeck closed the connection");
        } else if (!told++) log_line("DroidDeck does not answer on port %s yet", port);
        note_calm();
        Sleep(2000);
    }
}

BOOL WINAPI DllMain(HINSTANCE self, DWORD reason, void *reserved) {
    (void)reserved;
    if (reason != DLL_PROCESS_ATTACH) return TRUE;
    DisableThreadLibraryCalls(self);
    DWORD n = GetModuleFileNameW(NULL, folder, MAX_PATH);
    WCHAR *name = n && n < MAX_PATH ? wcsrchr(folder, L'\\') : NULL;
    if (!name || lstrcmpiW(name + 1, GAME)) return TRUE; // the crash reporter and other programs: only hand on
    name[1] = 0;
    HMODULE pinned;
    GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_PIN | GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS, (LPCWSTR)(void *)DllMain, &pinned);
    InitializeCriticalSection(&log_lock);
    InitializeCriticalSection(&lock);
    HANDLE thread = CreateThread(NULL, 0, worker, NULL, 0, NULL);
    if (thread) CloseHandle(thread);
    return TRUE;
}
