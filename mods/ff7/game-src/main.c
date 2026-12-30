// msacm32.dll beside ff7_en.exe. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
// Every msacm32 function goes straight to the system copy (msacm32.def). Next to that, one quiet thread
// reads the game's memory (reader.c) and sends it to DroidDeck. It never writes to the game itself. When the player taps
// a booster on the page, it changes the switches of FFNx, the graphics driver, as its own keys do (boosters.c).
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "boosters.h"
#include "ff7_102_us.h"
#include "reader.h"

#define HELPER_VERSION "0.1.8"
#define PORT 27463
#define SAMPLE_MS 500
#define LISTEN_MS 100 // how often it looks for a tap
#define BEAT_MS 2000
#define RETRY_MS 2000u
#define RETRY_MOST_MS 16000u
#define LASTED_MS 5000u // up this long: DroidDeck took the token
#define SHORT_LOGGED 3

// ---- log ----
// Opened once in DllMain. 7th Heaven hooks the file calls later, and its hooks are not safe to call from our thread;
// WriteFile is the one it leaves alone.
static HANDLE log_file = INVALID_HANDLE_VALUE;
static LONG log_left = 64 * 1024;

static void say(const char *text) {
    char line[640];
    SYSTEMTIME t;
    DWORD done;
    if (log_file == INVALID_HANDLE_VALUE) return;
    GetLocalTime(&t);
    int n = snprintf(line, sizeof line, "%04d-%02d-%02d %02d:%02d:%02d  %s\r\n", t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond, text);
    if (n <= 0 || n >= (int)sizeof line || (log_left -= n) < 0) return;
    WriteFile(log_file, line, (DWORD)n, &done, NULL);
}

// ---- link ----
typedef struct { char *text; size_t len, cap; int fresh; } Topic; // text: the whole line, ready to send
static Topic topics[T_COUNT];
static char session[24];
static unsigned seq;
static SOCKET sock = INVALID_SOCKET;
static int connected;
static DWORD last_sent, up_since, next_try, wait_ms = RETRY_MS;
// DroidDeck takes a connection first and closes it when it does not like the token. Such short links are tried ever
// less often and soon not logged any more.
static int short_ones;

static const char *after_envelope(const Topic *t) {
    const char *p = strstr(t->text, "\"seq\":");
    return p ? p + strcspn(p, ",}") : t->text;
}

static void publish(int id, const char *fields, size_t n) {
    Topic *t = &topics[id];
    if (t->len) {
        const char *old = after_envelope(t);
        size_t have = t->len - (size_t)(old - t->text) - 2; // without "}\n"
        if (have == n && !memcmp(old, fields, n)) return;
    }
    size_t need = n + 160;
    if (t->cap < need) {
        size_t cap = need < 4096 ? 4096 : need + need / 4;
        char *bigger = realloc(t->text, cap);
        if (!bigger) return;
        t->text = bigger;
        t->cap = cap;
    }
    int head = snprintf(t->text, t->cap, "{\"t\":\"%s\",\"v\":1,\"session\":\"%s\",\"seq\":%u", TOPIC_NAMES[id], session, ++seq);
    memcpy(t->text + head, fields, n);
    memcpy(t->text + head + n, "}\n", 3);
    t->len = (size_t)head + n + 2;
    t->fresh = 1;
}

static void hang_up(const char *why) {
    char line[96];
    int e = WSAGetLastError();
    DWORD now = GetTickCount();
    if (now - up_since >= LASTED_MS) { short_ones = 0; wait_ms = RETRY_MS; }
    else if (short_ones++ && wait_ms < RETRY_MOST_MS) wait_ms *= 2;
    next_try = now + wait_ms;
    if (short_ones <= SHORT_LOGGED) {
        snprintf(line, sizeof line, "link closed: %s (%d)", why, e);
        say(line);
    }
    if (short_ones == SHORT_LOGGED) say("DroidDeck keeps closing it at once. Is the companion turned on for this game? Trying on, less often");
    closesocket(sock);
    sock = INVALID_SOCKET;
    connected = 0;
}

static int send_all(const char *p, size_t n) {
    while (n) {
        int k = send(sock, p, n > 65536 ? 65536 : (int)n, 0);
        if (k <= 0) { hang_up("could not send"); return 0; }
        p += k;
        n -= (size_t)k;
    }
    last_sent = GetTickCount();
    return 1;
}

static void try_connect(const char *token, int port) {
    static int refused;
    next_try = GetTickCount() + RETRY_MS;
    struct sockaddr_in to = {0};
    if (sock == INVALID_SOCKET) {
        // One socket is reused for every try, so waiting for DroidDeck opens and closes nothing.
        sock = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
        if (sock == INVALID_SOCKET) return;
        DWORD ms = 5000;
        BOOL on = TRUE;
        setsockopt(sock, SOL_SOCKET, SO_SNDTIMEO, (const char *)&ms, sizeof ms);
        setsockopt(sock, IPPROTO_TCP, TCP_NODELAY, (const char *)&on, sizeof on);
    }
    to.sin_family = AF_INET;
    to.sin_port = htons((u_short)port);
    to.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (connect(sock, (struct sockaddr *)&to, sizeof to)) {
        int e = WSAGetLastError();
        if (!refused++) {
            char line[96];
            snprintf(line, sizeof line, "DroidDeck is not listening on port %d yet (%d); trying every 2 s", port, e);
            say(line);
        }
        if (e != WSAECONNREFUSED) { closesocket(sock); sock = INVALID_SOCKET; }
        return;
    }
    refused = 0;
    connected = 1;
    up_since = GetTickCount();
    char first[300];
    int n = snprintf(first, sizeof first, "%s\n", token);
    if (n <= 0 || n >= (int)sizeof first || !send_all(first, (size_t)n)) return;
    if (short_ones < SHORT_LOGGED) say("connected to DroidDeck, token sent");
    for (int i = 0; i < T_COUNT; i++) topics[i].fresh = topics[i].len > 0;
}

// ---- boosters ----
static Boosters boosters;
static enum { NOT_LOOKED, LOOKED } boosters_looked;

static void look_for_boosters(void) {
    const char *why = "FFNx is not loaded";
    uint8_t *driver = (uint8_t *)GetModuleHandleA("AF3DN.P");
    char line[128];
    boosters_looked = LOOKED;
    if (driver) boosters_find(driver, (uint32_t)(uintptr_t)driver, &boosters, &why);
    snprintf(line, sizeof line, "boosters: %s%s", boosters.hacks ? "found" : "off, ", why);
    say(line);
}

static int in_front(void) {
    DWORD owner = 0;
    HWND window = GetForegroundWindow();
    return window && GetWindowThreadProcessId(window, &owner) && owner == GetCurrentProcessId();
}

static void say_boosters(void) {
    char line[256];
    if (boosters_looked == LOOKED) publish(T_BOOSTERS, line, boosters_state(&boosters, in_front(), line, sizeof line));
}

/// FFNx does these only for its own keys, with Ctrl.
static int press(WORD key) {
    INPUT in[4];
    memset(in, 0, sizeof in);
    for (int i = 0; i < 4; i++) {
        in[i].type = INPUT_KEYBOARD;
        in[i].ki.wVk = i == 0 || i == 3 ? VK_CONTROL : key;
        in[i].ki.wScan = (WORD)MapVirtualKeyA(in[i].ki.wVk, MAPVK_VK_TO_VSC);
        in[i].ki.dwFlags = i > 1 ? KEYEVENTF_KEYUP : 0;
    }
    return in_front() && SendInput(4, in, sizeof *in) == 4;
}

static void obey(const char *text) {
    char line[200];
    int ask = boosters_do(&boosters, text);
    if (ask == ASK_NOTHING) return;
    int done = ask == ASK_DONE || press(ask == ASK_SKIP_FILM ? 'S' : ask == ASK_MUSIC ? 'M' : 'R');
    snprintf(line, sizeof line, "%s: %.150s", done ? "done" : "not possible now", text);
    say(line);
    say_boosters();
}

/// Reads what the page sent, a line at a time.
static void listen_to_page(void) {
    static char line[256];
    static size_t have; // above the line's size: too long, skipped up to its end
    static DWORD since;
    if (!connected) return;
    if (since != up_since) { since = up_since; have = 0; }
    fd_set r;
    struct timeval none = {0, 0};
    FD_ZERO(&r);
    FD_SET(sock, &r);
    if (select(0, &r, NULL, NULL, &none) > 0) {
        char got[256];
        int n = recv(sock, got, sizeof got, 0);
        if (n <= 0) { hang_up("DroidDeck closed it"); return; }
        for (int i = 0; i < n; i++) {
            if (got[i] != '\n') {
                if (have < sizeof line) line[have] = got[i];
                if (have <= sizeof line) have++;
                continue;
            }
            if (have < sizeof line) { line[have] = 0; obey(line); }
            have = 0;
        }
    }
}

static void push(void) {
    if (!connected) return;
    for (int i = 0; i < T_COUNT; i++) {
        if (!topics[i].fresh) continue;
        if (!send_all(topics[i].text, topics[i].len)) return;
        topics[i].fresh = 0;
    }
    if (GetTickCount() - last_sent >= BEAT_MS) {
        char beat[128];
        int n = snprintf(beat, sizeof beat, "{\"t\":\"beat\",\"v\":1,\"session\":\"%s\",\"seq\":%u}\n", session, ++seq);
        send_all(beat, (size_t)n);
    }
}

// ---- the game ----
static const uint8_t *fixed(uint32_t address) { return (const uint8_t *)(uintptr_t)address; }
static int copy(uint32_t address, void *out, size_t n) {
    // Inside the exe's own memory a plain copy is safe. Anything else may be freed at any moment, and only
    // ReadProcessMemory answers "no" instead of crashing.
    if (address >= EXE_BASE && address < EXE_END && n <= EXE_END - address) { memcpy(out, fixed(address), n); return 1; }
    SIZE_T got = 0;
    return ReadProcessMemory(GetCurrentProcess(), fixed(address), out, n, &got) && got == n;
}

static int image_fits(uint32_t *entry) {
    const uint8_t *base = (const uint8_t *)GetModuleHandleA(NULL);
    const IMAGE_DOS_HEADER *dos = (const IMAGE_DOS_HEADER *)base;
    if (dos->e_magic != IMAGE_DOS_SIGNATURE) return 0;
    const IMAGE_NT_HEADERS32 *nt = (const IMAGE_NT_HEADERS32 *)(base + dos->e_lfanew);
    *entry = (uint32_t)(uintptr_t)base + nt->OptionalHeader.AddressOfEntryPoint;
    return (uint32_t)(uintptr_t)base == EXE_BASE && *entry == EXE_ENTRY && EXE_BASE + nt->OptionalHeader.SizeOfImage >= EXE_END;
}

// The two files the page reads through DroidDeck. Android tells "Data" from "data", so take each name as it is on the disk.
// Looked up once in DllMain, before 7th Heaven hooks the file calls.
static char names_file[200], menu_file[200];

static int find_file(const char *folder, const char *path, char *out, size_t cap) {
    char full[MAX_PATH], real[200];
    size_t have = 0;
    const char *p = path;
    while (*p) {
        size_t n = strcspn(p, "/");
        WIN32_FIND_DATAA f;
        if (snprintf(full, sizeof full, "%s%.*s%.*s", folder, (int)have, real, (int)n, p) >= (int)sizeof full) return 0;
        HANDLE h = FindFirstFileA(full, &f);
        if (h == INVALID_HANDLE_VALUE) return 0;
        FindClose(h);
        int add = snprintf(real + have, sizeof real - have, "%s%s", f.cFileName, p[n] ? "/" : "");
        if (add < 0 || have + (size_t)add >= sizeof real) return 0;
        have += (size_t)add;
        p += n + (p[n] ? 1 : 0);
    }
    for (const char *c = real; *c; c++) if (*c == '"' || *c == '\\' || (unsigned char)*c < ' ') return 0;
    return snprintf(out, cap, "ff7/workingdir/%s", real) < (int)cap;
}

static void find_files(const char *folder) {
    static const char *const names[] = {"data/lang-en/kernel/kernel2.bin", "data/kernel/kernel2.bin"};
    static const char *const menus[] = {"data/menu/menu_us.lgp", "data/lang-en/menu/menu_us.lgp"};
    for (int i = 0; i < 2 && !*names_file; i++) if (!find_file(folder, names[i], names_file, sizeof names_file)) *names_file = 0;
    for (int i = 0; i < 2 && !*menu_file; i++) if (!find_file(folder, menus[i], menu_file, sizeof menu_file)) *menu_file = 0;
}

static DWORD WINAPI run(LPVOID unused) {
    (void)unused;
    static char token[256];
    char line[800], port_text[16];
    WSADATA wsa;
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_BELOW_NORMAL);
    FILETIME ft;
    GetSystemTimeAsFileTime(&ft);
    snprintf(session, sizeof session, "%08lx%08lx", ft.dwHighDateTime, ft.dwLowDateTime);

    DWORD n = GetEnvironmentVariableA("DROIDDECK_COMPANION_TOKEN", token, sizeof token);
    int has_token = n > 0 && n < sizeof token;
    n = GetEnvironmentVariableA("DROIDDECK_COMPANION_PORT", port_text, sizeof port_text);
    int port = n > 0 && n < sizeof port_text ? atoi(port_text) : 0;
    if (port < 1024 || port > 65535) port = PORT;
    say(has_token ? "token from DroidDeck: found" : "token from DroidDeck: MISSING. The companion was not on when the game started, or the launch lost it. Nothing will be sent");
    if (!has_token || WSAStartup(MAKEWORD(2, 2), &wsa)) return 0;

    ReaderHost host = {fixed, copy, publish, say};
    uint32_t entry = 0;
    int supported = image_fits(&entry), checks = 0;
    if (!reader_init(&host)) { say("out of memory; stopped"); return 0; }
    if (supported) {
        checks = reader_build_checks();
        supported = checks >= BUILD_CHECK_NEEDED;
    }
    int f = snprintf(line, sizeof line, ",\"helper\":\"" HELPER_VERSION "\",\"supported\":%s,\"exe\":\"ff7_en.exe\",\"entry\":\"%08x\",\"checks\":%d,\"checksOf\":%d", supported ? "true" : "false", entry, checks, BUILD_CHECK_COUNT);
    if (*names_file || *menu_file) {
        f += snprintf(line + f, sizeof line - (size_t)f, ",\"files\":{");
        if (*names_file) f += snprintf(line + f, sizeof line - (size_t)f, "\"names\":\"%s\"%s", names_file, *menu_file ? "," : "");
        if (*menu_file) f += snprintf(line + f, sizeof line - (size_t)f, "\"menu\":\"%s\"", menu_file);
        f += snprintf(line + f, sizeof line - (size_t)f, "}");
    }
    publish(T_HELLO, line, (size_t)f);
    snprintf(line, sizeof line, "names file: %s; faces file: %s", *names_file ? names_file : "NOT FOUND", *menu_file ? menu_file : "NOT FOUND");
    say(line);
    snprintf(line, sizeof line, "game build: %s (entry %08x, %d of %d checks)", supported ? "1.02 US, supported" : "NOT supported, reading nothing", entry, checks, BUILD_CHECK_COUNT);
    say(line);

    LARGE_INTEGER hz, a, b;
    QueryPerformanceFrequency(&hz);
    double worst = 0, sum = 0;
    unsigned count = 0;
    int first_data = 0;
    next_try = GetTickCount();
    for (;;) {
        DWORD now = GetTickCount();
        if (supported) {
            QueryPerformanceCounter(&a);
            reader_sample(now);
            // The game is up once it has a mode; FFNx is loaded long before.
            if (boosters_looked == NOT_LOOKED && topics[T_MODE].len) look_for_boosters();
            say_boosters();
            QueryPerformanceCounter(&b);
            double ms = (double)(b.QuadPart - a.QuadPart) * 1000 / (double)hz.QuadPart;
            sum += ms;
            if (ms > worst) worst = ms;
            if (!first_data && topics[T_PARTY].len) {
                first_data = 1;
                snprintf(line, sizeof line, "first data read from the game (FFNx %s, 7th Heaven %s)", GetModuleHandleA("AF3DN.P") ? "yes" : "not seen", GetModuleHandleA("hostfxr.dll") ? "yes" : "not seen");
                say(line);
            }
            if (++count == 240) { // every two minutes
                snprintf(line, sizeof line, "reading takes %.2f ms on average, %.2f ms at worst", sum / count, worst);
                say(line);
                count = 0;
                sum = worst = 0;
            }
        }
        if (!connected && (LONG)(now - next_try) >= 0) try_connect(token, port);
        for (int i = 0; i < SAMPLE_MS / LISTEN_MS; i++) {
            listen_to_page();
            push();
            Sleep(LISTEN_MS);
        }
    }
}

BOOL WINAPI DllMain(HINSTANCE self, DWORD reason, LPVOID reserved) {
    (void)reserved;
    if (reason != DLL_PROCESS_ATTACH) return TRUE;
    DisableThreadLibraryCalls(self);
    char path[MAX_PATH];
    DWORD n = GetModuleFileNameA(NULL, path, sizeof path);
    if (!n || n >= sizeof path) return TRUE;
    char *name = strrchr(path, '\\');
    name = name ? name + 1 : path;
    if (lstrcmpiA(name, "ff7_en.exe") || (size_t)(name - path) + 20 > sizeof path) return TRUE; // some other program: only forward
    *name = 0;
    find_files(path);
    strcpy(name, "ff7-companion.log");
    log_file = CreateFileA(path, FILE_APPEND_DATA, FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
    say("---- msacm32.dll " HELPER_VERSION " loaded in ff7_en.exe");
    HANDLE t = CreateThread(NULL, 0, run, NULL, 0, NULL); // starts once the game's DLLs are all loaded
    if (t) CloseHandle(t);
    return TRUE;
}
