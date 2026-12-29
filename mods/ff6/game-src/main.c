// version.dll in the game's folder: hands the real version.dll's functions on, and tells DroidDeck what happens in
// the game. It reads only. Every failure ends the same way: a line in the log, and the game carries on.
//
//   worker thread:  finds the window -> hooks its message queue once -> talks to DroidDeck
//   game thread:    a timer twice a second, between frames -> reader.c -> plain text, handed over under a lock
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>

#include "reader.h"

#define VERSION "0.1.5"
#ifndef SOURCE_HASH
#define SOURCE_HASH "unknown"
#endif
#define GAME L"FINAL FANTASY VI.exe"
#define BUNDLES L"FINAL FANTASY VI_Data\\StreamingAssets\\aa\\StandaloneWindows64\\"
#define LOG_MAX (64 * 1024)
#define EARLY_MS 20000 // a start that ends before this counts as a crash
#define EARLY_MAX 3
#define STRIKES 3

__attribute__((used)) static const char source_hash[] = "ff6-companion source " SOURCE_HASH;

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

// ---- log: ff6-companion.log beside the game. The first line counts starts that ended early.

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
    lstrcatW(path, L"ff6-companion.log");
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
static struct shared latest[TOPICS];
static char off[TOPICS][96]; // what was not found, for the page
static char lacks[64];       // the name without which nothing can be read, for the page
static int gone[TOPICS];     // not read any more. Game thread only
static int stage = 1, braked, stopped;
static unsigned hello_version = 1;
static LONG slowest_us;
static volatile LONG watching; // DroidDeck is connected
static volatile LONG timer_runs;

// This version of the game lacks a name that everything else hangs on. Said once.
static void unsupported(const char *name) {
    EnterCriticalSection(&lock);
    int first = !lacks[0];
    if (first) {
        snprintf(lacks, sizeof lacks, "%s", name);
        hello_version++;
    }
    LeaveCriticalSection(&lock);
    if (first) log_line("this version of the game has no %s: nothing can be read", name);
}

// ---- game thread

static __declspec(noinline) enum result guarded_read(enum topic topic, struct text *out, int *crashed) {
    __try {
        return reader_read(topic, out);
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

static void publish(enum topic topic, const char *body) {
    struct shared *s = &latest[topic];
    if (s->body && !strcmp(s->body, body)) return;
    char *copy = _strdup(body);
    if (!copy) return;
    EnterCriticalSection(&lock);
    char *old = s->body;
    s->body = copy;
    s->version++;
    LeaveCriticalSection(&lock);
    free(old);
}

// Reads a topic no more. What the page has of it would look live for ever, so it is taken back: "not known" for each.
static void give_up(enum topic topic) {
    static const char *const nothing[TOPICS] = {"", "\"members\":[]", "\"items\":[]", "\"story\":\"\",\"treasure\":\"\"", "\"on\":false"};
    gone[topic] = 1;
    if (latest[topic].body) publish(topic, nothing[topic]);
}

static void stop(void) {
    for (int t = 0; t < TOPICS; t++) give_up(t);
    EnterCriticalSection(&lock);
    stopped = 1;
    hello_version++;
    LeaveCriticalSection(&lock);
    log_line("reading is off until the game is started again");
}

static void CALLBACK tick(HWND window, UINT message, UINT_PTR id, DWORD now) {
    (void)window, (void)message, (void)now;
    static struct text text;
    static int strikes[TOPICS], stage_strikes, turn;
    static LARGE_INTEGER frequency;
    if (!InterlockedExchange(&timer_runs, 1)) {
        EnterCriticalSection(&lock);
        if (stopped) stopped = 0, hello_version++; // start_timer had given up waiting, but here we are
        LeaveCriticalSection(&lock);
    }
    if (!watching) return;
    if (!frequency.QuadPart) QueryPerformanceFrequency(&frequency);
    LARGE_INTEGER begin, end;
    QueryPerformanceCounter(&begin);

    int crashed = 0, reached = guarded_stage(&crashed);
    if (crashed) {
        log_line("reading the stage failed (%d of %d)", ++stage_strikes, STRIKES);
        if (stage_strikes >= STRIKES) {
            KillTimer(NULL, id);
            stop();
            return;
        }
    } else stage_strikes = 0;
    if (reached != stage && !crashed) {
        EnterCriticalSection(&lock);
        stage = reached;
        hello_version++;
        LeaveCriticalSection(&lock);
        log_line("stage %d", reached);
    }
    if (reached == 2 && !crashed && reader_missing()) unsupported(reader_missing());
    turn++;
    if (reached >= 3)
        for (int t = 0; t < TOPICS; t++) {
            if (gone[t] || ((t == BAG || t == FLAGS) && latest[t].body && turn % 4)) continue;
            crashed = 0;
            enum result result = guarded_read(t, &text, &crashed);
            if (crashed) {
                log_line("reading %s failed (%d of %d)", topic_names[t], ++strikes[t], STRIKES);
                if (strikes[t] >= STRIKES) give_up(t), report(t, "it kept failing");
                continue;
            }
            strikes[t] = 0;
            if (result == READ_OK) publish(t, text.s);
            if (result == READ_NEVER) give_up(t);
            // One missing name costs one detail; the rest of the topic goes on.
            if (reader_missing() && !off[t][0]) report(t, reader_missing());
        }
    QueryPerformanceCounter(&end);
    LONG us = (LONG)((end.QuadPart - begin.QuadPart) * 1000000 / frequency.QuadPart);
    if (us > slowest_us + slowest_us / 2) { // only when it matters: every change is a message
        slowest_us = us;
        EnterCriticalSection(&lock);
        hello_version++;
        LeaveCriticalSection(&lock);
        log_line("slowest read so far: %ld microseconds", us);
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

// Nothing will be read, though no name is missing. The page says so instead of waiting.
static void not_started(void) {
    EnterCriticalSection(&lock);
    if (!timer_runs) stopped = 1, hello_version++;
    LeaveCriticalSection(&lock);
}

// Gets the timer going. When it cannot, hello says so.
static void start_timer(void) {
    HMODULE game = GetModuleHandleW(L"GameAssembly.dll");
    struct il2cpp functions;
#define X(type, name, args)                                                          \
    if (!(functions.name = (type(*) args)(void *)GetProcAddress(game, "il2cpp_" #name))) { \
        unsupported("il2cpp_" #name);                                                  \
        return;                                                                        \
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
        not_started();
        return;
    }
    for (int i = 0; i < 300 && !timer_runs; i++) {
        PostThreadMessageW(thread, WM_NULL, 0, 0);
        Sleep(100);
    }
    UnhookWindowsHookEx(hook);
    log_line(timer_runs ? "timer runs on the game's thread" : "the game's thread never answered");
    not_started();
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
    add(&m, "\"mod\":\"" VERSION "\",\"stage\":%d,\"off\":[", stage);
    const char *comma = "";
    for (int t = 0; t < TOPICS; t++)
        if (off[t][0]) {
            add(&m, "%s\"%s\"", comma, off[t]);
            comma = ",";
        }
    add(&m, "]%s%s", braked ? ",\"brake\":true" : "", stopped ? ",\"stopped\":true" : "");
    if (lacks[0]) add(&m, ",\"unsupported\":\"%s\"", lacks);
    if (slowest_us) add(&m, ",\"slowUs\":%ld", slowest_us);
    LeaveCriticalSection(&lock);
    int ok = m.s && send_topic(s, "hello", m.s);
    free(m.s);
    return ok;
}

// The bundles the page can use, so it need not guess the part of the name that changes with every game version.
static int send_files(SOCKET s) {
    static const WCHAR *const wanted[] = {L"master", L"message", L"common", L"common_title", L"map_*", L"mn_ff6_*", L"bg_ff6_*", L"fa_ff6_*"};
    struct message m = {0};
    const char *comma = "";
    add(&m, "\"aa\":{");
    for (size_t i = 0; i < sizeof wanted / sizeof *wanted; i++) {
        WCHAR path[2 * MAX_PATH];
        lstrcpyW(path, folder);
        lstrcatW(path, BUNDLES);
        lstrcatW(path, wanted[i]);
        lstrcatW(path, L"_assets_all_*.bundle");
        WIN32_FIND_DATAW found;
        HANDLE search = FindFirstFileW(path, &found);
        if (search == INVALID_HANDLE_VALUE) continue;
        do {
            char name[MAX_PATH] = {0};
            size_t n = 0;
            for (const WCHAR *c = found.cFileName; *c && n < sizeof name - 1; c++) name[n++] = *c < 128 && *c > 32 && *c != '"' && *c != '\\' ? (char)*c : '?';
            char *hash = strstr(name, "_assets_all_"), *end = strstr(name, ".bundle");
            if (!hash || !end || end < hash) continue;
            *hash = *end = 0;
            add(&m, "%s\"%s\":\"%s\"", comma, name, hash + 12);
            comma = ",";
        } while (FindNextFileW(search, &found));
        FindClose(search);
    }
    add(&m, "}");
    int ok = m.s && send_topic(s, "files", m.s);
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
    unsigned sent_hello = 0, sent[TOPICS] = {0};
    ULONGLONG last = GetTickCount64();
    InterlockedExchange(&watching, 1);
    int ok = 1, files = 0;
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
        if (ok && !files) {
            ok = send_files(s);
            files = 1;
        }
        for (int t = 0; ok && t < TOPICS; t++) {
            EnterCriticalSection(&lock);
            unsigned version = latest[t].version;
            char *body = version != sent[t] ? _strdup(latest[t].body) : NULL;
            LeaveCriticalSection(&lock);
            if (!body) continue;
            ok = send_topic(s, topic_names[t], body);
            free(body);
            sent[t] = version;
            last = GetTickCount64();
        }
        if (ok && last == before && GetTickCount64() - last > 2000) {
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
    log_line("ff6-companion " VERSION " (%.12s)", source_hash + 21);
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
                    start_timer();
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
    InitializeCriticalSection(&lock);
    InitializeCriticalSection(&log_lock);
    HANDLE thread = CreateThread(NULL, 0, worker, NULL, 0, NULL);
    if (thread) CloseHandle(thread);
    return TRUE;
}
