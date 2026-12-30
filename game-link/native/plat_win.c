/* The helper. Steam starts it in place of the game's own starter (DroidDeck's exe swap). It starts the real one first,
 * whatever else happens, with the same words after its name, the same folder and environment, then stays until the game is
 * gone, because Steam takes the game for closed when it ends. The reading runs in a second copy of itself (--read): if that
 * dies, this one and the game carry on. Finding and opening the game follows bridge.cpp of BaileyPillon's Spira (MIT), see
 * NOTICES.md.
 * The game is opened with PROCESS_VM_READ | PROCESS_QUERY_INFORMATION | SYNCHRONIZE: writing to it, stopping it or loading
 * anything into it is not possible with that handle. Only a helper built with HELPER_WRITES may also write.
 * It lives in its own folder in the game's folder. Files it fills come with the package; none is created here. */
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <tlhelp32.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "helper.h"

#define LOG_MAX (512 * 1024)
#define READERS 3

static wchar_t self[1024], here[1024], game[1024]; /* this exe, its folder, the game's folder */
static HANDLE target, parent;
static DWORD born;

static void path_of(wchar_t p[1300], const wchar_t *folder, const char *name) {
    wchar_t n[260] = L"";
    MultiByteToWideChar(CP_UTF8, 0, name, -1, n, 260);
    for (wchar_t *c = n; *c; c++) if (*c == L'/') *c = L'\\';
    _snwprintf(p, 1300, L"%ls\\%ls", folder, n), p[1299] = 0;
}
static HANDLE file_open(const wchar_t *folder, const char *name, DWORD access) {
    wchar_t p[1300];
    path_of(p, folder, name);
    HANDLE f = CreateFileW(p, access, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
    return f == INVALID_HANDLE_VALUE ? NULL : f;
}
static HANDLE own(const char *name) { return file_open(here, name, GENERIC_READ | GENERIC_WRITE); }

/* ---- the log */
void plat_log(const char *fmt, ...) {
    char s[900];
    SYSTEMTIME t;
    GetLocalTime(&t);
    unsigned long up = (GetTickCount() - born) / 1000;
    int n = snprintf(s, sizeof s, "%02d:%02d:%02d +%lum%02lus %s ", t.wHour, t.wMinute, t.wSecond, up / 60, up % 60, parent ? "reader " : "starter");
    va_list a;
    va_start(a, fmt);
    int k = vsnprintf(s + n, sizeof s - (size_t)n - 2, fmt, a);
    va_end(a);
    n = k < 0 || k >= (int)sizeof s - n - 2 ? (int)sizeof s - 3 : n + k;
    s[n++] = '\r', s[n++] = '\n';
    /* two processes write here: one at a time, but never wait long for it */
    static HANDLE turn;
    if (!turn) turn = CreateMutexA(NULL, FALSE, "DroidDeck-companion-log");
    DWORD w, got = turn ? WaitForSingleObject(turn, 200) : WAIT_FAILED;
    HANDLE f = own(helper()->log);
    if (f) {
        if (SetFilePointer(f, 0, NULL, FILE_END) < LOG_MAX) WriteFile(f, s, (DWORD)n, &w, NULL);
        CloseHandle(f);
    }
    if (got == WAIT_OBJECT_0 || got == WAIT_ABANDONED) ReleaseMutex(turn);
}
static void log_clear(void) {
    HANDLE f = own(helper()->log);
    if (f) SetEndOfFile(f), CloseHandle(f);
}

/* ---- the reading side */
uint32_t plat_ms(void) { return GetTickCount(); }
void plat_sleep(uint32_t ms) { Sleep(ms); }
int plat_quit(void) { return parent && WaitForSingleObject(parent, 0) == WAIT_OBJECT_0; }

uint32_t plat_find(const char *exe) {
    wchar_t w[64];
    uint32_t pid = 0;
    PROCESSENTRY32W e = { .dwSize = sizeof e };
    HANDLE s = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (s == INVALID_HANDLE_VALUE) return 0;
    if (!MultiByteToWideChar(CP_UTF8, 0, exe, -1, w, 64)) w[0] = 0;
    for (BOOL more = Process32FirstW(s, &e); more && !pid; more = Process32NextW(s, &e))
        if (!_wcsicmp(e.szExeFile, w)) pid = e.th32ProcessID;
    CloseHandle(s);
    return pid;
}
uint64_t plat_module(uint32_t pid, const char *name) {
    wchar_t w[64];
    uint64_t base = 0;
    MODULEENTRY32W e = { .dwSize = sizeof e };
    if (!MultiByteToWideChar(CP_UTF8, 0, name, -1, w, 64)) w[0] = 0;
    HANDLE s = CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, pid);
    if (s == INVALID_HANDLE_VALUE) { plat_log("game: its modules can't be listed, error %lu", GetLastError()); return 0; }
    for (BOOL more = Module32FirstW(s, &e); more && !base; more = Module32NextW(s, &e))
        if (!_wcsicmp(e.szModule, w)) base = (uintptr_t)e.modBaseAddr;
    CloseHandle(s);
    if (!base) plat_log("game: %s is not in its module list", name);
    return base;
}
int plat_open(uint32_t pid) {
#ifdef HELPER_WRITES
    target = OpenProcess(PROCESS_VM_READ | PROCESS_VM_WRITE | PROCESS_VM_OPERATION | PROCESS_QUERY_INFORMATION | SYNCHRONIZE, FALSE, pid);
#else
    target = OpenProcess(PROCESS_VM_READ | PROCESS_QUERY_INFORMATION | SYNCHRONIZE, FALSE, pid);
#endif
    if (!target) plat_log("game: can't be opened, error %lu", GetLastError());
    return target != NULL;
}
int plat_read(uint64_t va, void *out, uint32_t n) {
    SIZE_T got = 0;
    return target && ReadProcessMemory(target, (const void *)(uintptr_t)va, out, n, &got) && got == n;
}
#ifdef HELPER_WRITES
int plat_write(uint64_t va, const void *in, uint32_t n) {
    SIZE_T done = 0;
    return target && WriteProcessMemory(target, (void *)(uintptr_t)va, in, n, &done) && done == n;
}
#endif
int plat_alive(void) { return target && WaitForSingleObject(target, 0) == WAIT_TIMEOUT; }
void plat_close(void) { if (target) CloseHandle(target); target = NULL; }

static DWORD WINAPI thread(void *fn) {
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_LOWEST);
    ((void (*)(void))(uintptr_t)fn)();
    return 0;
}
int plat_thread(void (*fn)(void)) {
    HANDLE t = CreateThread(NULL, 0, thread, (void *)(uintptr_t)fn, 0, NULL);
    if (t) CloseHandle(t);
    return t != NULL;
}

void *plat_file(const char *path) { return file_open(game, path, GENERIC_READ); }
int64_t plat_file_size(void *f) { LARGE_INTEGER s; return GetFileSizeEx(f, &s) ? s.QuadPart : -1; }
int plat_file_read(void *f, uint64_t at, void *out, uint32_t n) {
    LARGE_INTEGER p = { .QuadPart = (LONGLONG)at };
    DWORD got = 0;
    return SetFilePointerEx(f, p, NULL, FILE_BEGIN) && ReadFile(f, out, n, &got, NULL) && got == n;
}
void plat_file_close(void *f) { CloseHandle(f); }
int plat_own(const char *name, uint64_t at, void *out, uint32_t n) {
    HANDLE f = own(name);
    int good = f && plat_file_read(f, at, out, n);
    if (f) CloseHandle(f);
    return good;
}
int plat_save(const char *name, const uint8_t *data, size_t n) {
    static const uint8_t blank[8];
    HANDLE f = own(name);
    DWORD w = 0;
    if (!f) { plat_log("%s: not in the helper's folder, error %lu", name, GetLastError()); return 0; }
    int good = n >= 8 && SetEndOfFile(f) && WriteFile(f, blank, 8, &w, NULL) && w == 8;
    for (size_t i = 8; good && i < n; i += w) good = WriteFile(f, data + i, (DWORD)(n - i > (1u << 20) ? 1u << 20 : n - i), &w, NULL) && w;
    good = good && FlushFileBuffers(f) && SetFilePointer(f, 0, NULL, FILE_BEGIN) == 0 && WriteFile(f, data, 8, &w, NULL) && w == 8;
    if (!good) plat_log("%s: writing failed, error %lu", name, GetLastError());
    CloseHandle(f);
    return good;
}

void *plat_function(const char *library, const char *name) {
    wchar_t p[1300];
    path_of(p, game, library);
    HMODULE m = LoadLibraryExW(p, NULL, LOAD_WITH_ALTERED_SEARCH_PATH);
    FARPROC f = m ? GetProcAddress(m, name) : NULL;
    void *out;
    memcpy(&out, &f, sizeof out);
    if (!f) plat_log("%s in %s could not be used, error %lu", name, library, GetLastError());
    return out;
}

static int read_main(DWORD starter, int again) {
    static char game_dir[4096], own_dir[4096]; /* UTF-8 needs at most three bytes for one of the 1024 */
    char token[256] = "", port[16] = "";
    parent = OpenProcess(SYNCHRONIZE, FALSE, starter);
    if (!parent) return 1;
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_BELOW_NORMAL);
    GetEnvironmentVariableA("DROIDDECK_COMPANION_TOKEN", token, sizeof token);
    GetEnvironmentVariableA("DROIDDECK_COMPANION_PORT", port, sizeof port);
    WideCharToMultiByte(CP_UTF8, 0, game, -1, game_dir, sizeof game_dir, NULL, NULL);
    WideCharToMultiByte(CP_UTF8, 0, here, -1, own_dir, sizeof own_dir, NULL, NULL);
    int p = atoi(port);
    link_setup(token, p > 0 && p < 65536 ? p : helper()->port);
    helper_read(game_dir, own_dir, again);
    return 0;
}

/* ---- the side that starts the game */
static int start(wchar_t *command, const wchar_t *folder, HANDLE *process) {
    STARTUPINFOW si = { .cb = sizeof si };
    PROCESS_INFORMATION pi;
    if (!CreateProcessW(NULL, command, NULL, NULL, FALSE, 0, NULL, folder, &si, &pi)) return 0;
    CloseHandle(pi.hThread);
    *process = pi.hProcess;
    return 1;
}
/* what came after our own name on the command line, for the game */
static const wchar_t *rest(const wchar_t *c) {
    if (*c == L'"') { for (c++; *c && *c != L'"'; c++) {} if (*c) c++; }
    else while (*c && *c != L' ' && *c != L'\t') c++;
    while (*c == L' ' || *c == L'\t') c++;
    return c;
}
/* Looks through the running programs once, and logs which of them came and went. */
/* 0: Windows could not list the programs this time, which says nothing about the game. */
static int look(int *chain, int *running) {
    static int there[16];
    static int lines;
    const char *const *watch = helper()->watch;
    int now[16] = { 0 };
    PROCESSENTRY32W e = { .dwSize = sizeof e };
    HANDLE s = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (s == INVALID_HANDLE_VALUE) return 0;
    *chain = *running = 0;
    for (BOOL more = Process32FirstW(s, &e); more; more = Process32NextW(s, &e)) {
        char name[128];
        if (!WideCharToMultiByte(CP_UTF8, 0, e.szExeFile, -1, name, sizeof name, NULL, NULL)) continue;
        if (!_stricmp(name, helper()->game)) *running = 1;
        for (int i = 0; i < 16 && watch[i]; i++) {
            int only_log = watch[i][0] == '-';
            if (!_stricmp(name, watch[i] + only_log)) now[i] = 1, *chain |= !only_log;
        }
    }
    CloseHandle(s);
    for (int i = 0; i < 16 && watch[i]; i++) {
        if (there[i] != now[i] && lines++ < 200) plat_log("programs: %s %s", watch[i] + (watch[i][0] == '-'), now[i] ? "is running" : "is gone");
        there[i] = now[i];
    }
    return 1;
}

int WINAPI WinMain(HINSTANCE a, HINSTANCE b, LPSTR c, int d) {
    (void)a, (void)b, (void)c, (void)d;
    const Helper *h = helper();
    born = GetTickCount();
    DWORD n = GetModuleFileNameW(NULL, self, 1024);
    if (!n || n >= 1000) return 1;
    wcscpy(here, self);
    *wcsrchr(here, L'\\') = 0;
    wcscpy(game, here);
    wchar_t *up = wcsrchr(game, L'\\');
    if (up) *up = 0;
    const wchar_t *args = rest(GetCommandLineW());
    if (!wcsncmp(args, L"--read ", 7)) {
        wchar_t *more;
        DWORD starter = wcstoul(args + 7, &more, 10);
        return read_main(starter, wcsstr(more, L"again") != NULL);
    }

#ifdef HELPER_STARTER
    const char *what = helper_starter();
#else
#define what h->starter
#endif
    static wchar_t command[33000];
    wchar_t starter[260] = L"";
    HANDLE first = NULL, reader = NULL;
    MultiByteToWideChar(CP_UTF8, 0, what, -1, starter, 260);
    _snwprintf(command, 33000, L"\"%ls\\%ls\" %ls", game, starter, args);
    command[32999] = 0;
    int started = start(command, game, &first);
    DWORD error = GetLastError();
#ifdef HELPER_STARTER
    if (!started && strcmp(what, h->starter)) { /* the player's choice must never keep the game from starting */
        what = h->starter;
        MultiByteToWideChar(CP_UTF8, 0, what, -1, starter, 260);
        _snwprintf(command, 33000, L"\"%ls\\%ls\" %ls", game, starter, args);
        command[32999] = 0;
        started = start(command, game, &first), error = GetLastError();
    }
#endif
    log_clear();
#ifdef HELPER_WRITES
    plat_log("%s companion %s. It reads the game, and changes what is tapped on Boost.", h->title, h->version);
#else
    plat_log("%s companion %s. It only reads the game.", h->title, h->version);
#endif
    if (!started) { plat_log("FAILED: %s could not be started, error %lu", what, error); return 1; }
    plat_log("%s is started%s%s", what, h->late ? "; its launcher should now open " : "", h->late ? h->game : "");
    Stay stay = { .start = born };
    int readers = 0, first_gone = 0, seen = 0, verdict = STAY;
    while (verdict == STAY) {
        if (!reader && readers < READERS) {
            readers++;
            _snwprintf(command, 33000, L"\"%ls\" --read %lu%ls", self, GetCurrentProcessId(), readers > 1 ? L" again" : L"");
            command[32999] = 0;
            if (!start(command, game, &reader)) plat_log("the reader could not be started, error %lu", GetLastError()), reader = NULL;
        } else if (reader && WaitForSingleObject(reader, 0) == WAIT_OBJECT_0) {
            DWORD code = 0;
            GetExitCodeProcess(reader, &code);
            CloseHandle(reader), reader = NULL;
            plat_log("the reader stopped by itself (%08lx)%s", code, readers < READERS ? ", starting it again" : "; the game carries on without it");
        }
        if (!first_gone && WaitForSingleObject(first, 0) == WAIT_OBJECT_0) {
            DWORD code = 0;
            GetExitCodeProcess(first, &code);
            first_gone = 1;
            plat_log("%s has ended with code %lu", what, code);
        }
        Sleep(2000);
        int chain, running;
        if (!look(&chain, &running)) continue;
        if (running && !seen) seen = 1, plat_log("%s is running, %lu s after the start", h->game, (GetTickCount() - born) / 1000);
        verdict = stay_look(&stay, h, GetTickCount(), running, chain, first_gone);
    }
    if (verdict == NEVER_CAME) plat_log("FAILED: %s never appeared in %lu minutes; leaving", h->game, (GetTickCount() - born) / 60000);
    else plat_log("the game is closed; leaving");
    if (reader) { /* our own copy: it sees this process end and stops by itself; this only makes sure */
        TerminateProcess(reader, 0);
        CloseHandle(reader);
    }
    CloseHandle(first);
    return 0;
}
