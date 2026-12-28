/* The helper. Steam starts it in place of the game's starter (DroidDeck's exe swap). It starts the real starter
 * first, whatever else happens, with the same words after its name, the same folder and environment. The starter
 * opens the Rockstar launcher, and that opens the game; none of them is touched. This part stays until the game
 * is gone, because Steam takes the game for closed when it ends, and logs which of the programs come and go.
 * The reading runs in a second copy of itself (--read): if that dies, this one and the game carry on.
 * The game is opened with PROCESS_VM_READ | PROCESS_QUERY_INFORMATION | SYNCHRONIZE: writing to it, stopping it
 * or loading anything into it is not possible with that handle.
 * It lives in its own folder in the game's folder; the log and the two asset files come with the package. */
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <tlhelp32.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "gta_de.h"

#define ENDED_MS (2u * 60 * 1000)   /* ... once every program of the launch chain is gone, but never under WAIT_MS */
#define WAIT_MS (10u * 60 * 1000)
#define HOUR_MS (60u * 60 * 1000)
#define LINGER_MS 20000u            /* the game is gone this long: leave */
#define LOG_MAX (512 * 1024)

static wchar_t self[1024], here[1024], game[1024]; /* this exe, its folder, the game's folder */
static HANDLE target, parent;
static DWORD born;

/* ---- the log: a file the package brought; never created here */
static void beside(wchar_t *p, const wchar_t *folder, const char *name) {
    _snwprintf(p, 1100, L"%ls\\%hs", folder, name), p[1099] = 0;
    for (; *p; p++) if (*p == L'/') *p = L'\\';
}
static HANDLE own(const char *name) {
    wchar_t p[1100];
    beside(p, here, name);
    HANDLE f = CreateFileW(p, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
    return f == INVALID_HANDLE_VALUE ? NULL : f;
}
void plat_log(const char *fmt, ...) {
    char s[900];
    SYSTEMTIME t;
    GetLocalTime(&t);
    uint32_t up = (GetTickCount() - born) / 1000;
    int n = snprintf(s, sizeof s, "%02d:%02d:%02d +%lum%02lus %s ", t.wHour, t.wMinute, t.wSecond, (unsigned long)up / 60, (unsigned long)up % 60, parent ? "reader " : "starter");
    va_list a;
    va_start(a, fmt);
    int k = vsnprintf(s + n, sizeof s - (size_t)n - 2, fmt, a);
    va_end(a);
    n = k < 0 || k >= (int)sizeof s - n - 2 ? (int)sizeof s - 3 : n + k;
    s[n++] = '\r', s[n++] = '\n';
    /* two processes write here: one at a time, but never wait long for it */
    static HANDLE turn;
    if (!turn) turn = CreateMutexA(NULL, FALSE, "DroidDeck-gta-de-log");
    DWORD w, got = turn ? WaitForSingleObject(turn, 200) : WAIT_FAILED;
    HANDLE f = own("log.txt");
    if (!f) goto out;
    if (SetFilePointer(f, 0, NULL, FILE_END) < LOG_MAX) WriteFile(f, s, (DWORD)n, &w, NULL);
    CloseHandle(f);
out:
    if (got == WAIT_OBJECT_0 || got == WAIT_ABANDONED) ReleaseMutex(turn);
}
static void log_clear(void) {
    HANDLE f = own("log.txt");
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
    MultiByteToWideChar(CP_UTF8, 0, exe, -1, w, 64);
    for (BOOL more = Process32FirstW(s, &e); more && !pid; more = Process32NextW(s, &e))
        if (!_wcsicmp(e.szExeFile, w)) pid = e.th32ProcessID;
    CloseHandle(s);
    return pid;
}
int plat_open(uint32_t pid, const char *exe, uint64_t *base) {
    wchar_t w[64];
    MODULEENTRY32W e = { .dwSize = sizeof e };
    int found = 0;
    MultiByteToWideChar(CP_UTF8, 0, exe, -1, w, 64);
    HANDLE s = CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, pid);
    if (s == INVALID_HANDLE_VALUE) { plat_log("game: its modules can't be listed, error %lu", GetLastError()); return 0; }
    for (BOOL more = Module32FirstW(s, &e); more && !found; more = Module32NextW(s, &e))
        if (!_wcsicmp(e.szModule, w)) *base = (uint64_t)(uintptr_t)e.modBaseAddr, found = 1;
    CloseHandle(s);
    if (!found) { plat_log("game: the program is not in its own module list"); return 0; }
    target = OpenProcess(PROCESS_VM_READ | PROCESS_QUERY_INFORMATION | SYNCHRONIZE, FALSE, pid);
    if (!target) plat_log("game: can't be opened, error %lu", GetLastError());
    return target != NULL;
}
int plat_read(uint64_t va, void *out, uint32_t n) {
    SIZE_T got = 0;
    return target && ReadProcessMemory(target, (const void *)(uintptr_t)va, out, n, &got) && got == n;
}
int plat_alive(void) { return target && WaitForSingleObject(target, 0) == WAIT_TIMEOUT; }
void plat_close(void) { if (target) CloseHandle(target); target = NULL; }

static int read_at(HANDLE f, uint64_t at, void *out, uint32_t n) {
    LARGE_INTEGER p = { .QuadPart = (LONGLONG)at };
    DWORD got = 0;
    return SetFilePointerEx(f, p, NULL, FILE_BEGIN) && ReadFile(f, out, n, &got, NULL) && got == n;
}
void *plat_file(const char *path) {
    wchar_t p[1100];
    beside(p, game, path);
    HANDLE f = CreateFileW(p, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
    return f == INVALID_HANDLE_VALUE ? NULL : f;
}
int64_t plat_file_size(void *f) { LARGE_INTEGER s; return GetFileSizeEx(f, &s) ? s.QuadPart : -1; }
int plat_file_read(void *f, uint64_t at, void *out, uint32_t n) { return read_at(f, at, out, n); }
void plat_file_close(void *f) { CloseHandle(f); }
int plat_own(const char *name, uint64_t at, void *out, uint32_t n) {
    HANDLE f = own(name);
    int good = f && read_at(f, at, out, n);
    if (f) CloseHandle(f);
    return good;
}
int plat_save(const char *name, const uint8_t *data, size_t n) {
    HANDLE f = own(name);
    if (!f) { plat_log("%s: not in the helper's folder, error %lu", name, GetLastError()); return 0; }
    DWORD w = 0;
    static const uint8_t blank[8];
    int good = SetEndOfFile(f) && WriteFile(f, blank, 8, &w, NULL) && w == 8;
    for (size_t i = 8; good && i < n; i += w) good = WriteFile(f, data + i, (DWORD)(n - i > (1u << 20) ? 1u << 20 : n - i), &w, NULL) && w;
    good = good && FlushFileBuffers(f) && SetFilePointer(f, 0, NULL, FILE_BEGIN) == 0 && WriteFile(f, data, 8, &w, NULL) && w == 8;
    if (!good) plat_log("%s: writing failed, error %lu", name, GetLastError());
    CloseHandle(f);
    return good;
}
/* The unpacker that came with the player's own game, loaded into this process only. */
typedef long long(WINAPI *Unpack)(const void *in, long long n, void *out, long long size, int fuzz, int check, int say, void *from, long long from_n, void *fn, void *user, void *work, long long work_n, int phase);
int plat_unpack(const uint8_t *in, int n, uint8_t *out, int size) {
    static Unpack go;
    static int tried;
    if (!tried) {
        wchar_t p[1100];
        tried = 1;
        beside(p, game, GAME.oodle);
        HMODULE m = LoadLibraryExW(p, NULL, LOAD_WITH_ALTERED_SEARCH_PATH);
        FARPROC f = m ? GetProcAddress(m, "OodleLZ_Decompress") : NULL;
        memcpy(&go, &f, sizeof go);
        plat_log(go ? "unpacker: the game's own is loaded" : "unpacker: %s could not be used, error %lu", GAME.oodle, GetLastError());
    }
    return go && go(in, n, out, size, 1, 0, 0, NULL, 0, NULL, NULL, NULL, 0, 3) == size;
}

static int read_main(DWORD starter, int again) {
    char token[256] = "", port[16] = "";
    parent = OpenProcess(SYNCHRONIZE, FALSE, starter);
    if (!parent) return 1;
    SetPriorityClass(GetCurrentProcess(), BELOW_NORMAL_PRIORITY_CLASS);
    GetEnvironmentVariableA("DROIDDECK_COMPANION_TOKEN", token, sizeof token);
    GetEnvironmentVariableA("DROIDDECK_COMPANION_PORT", port, sizeof port);
    int p = atoi(port);
    link_setup(token, p > 0 && p < 65536 ? p : GAME.port);
    reader_run(again);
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
    return c;
}
/* Looks through the running programs once: logs which of the chain came and went. */
static void look(int *chain, int *running) {
    static int there[16];
    static uint32_t lines;
    int now[16] = { 0 };
    PROCESSENTRY32W e = { .dwSize = sizeof e };
    HANDLE s = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    *chain = *running = 1; /* unknown: stay */
    if (s == INVALID_HANDLE_VALUE) return;
    *chain = *running = 0;
    for (BOOL more = Process32FirstW(s, &e); more; more = Process32NextW(s, &e)) {
        char name[128];
        if (!WideCharToMultiByte(CP_UTF8, 0, e.szExeFile, -1, name, sizeof name, NULL, NULL)) continue;
        if (!_stricmp(name, GAME.exe)) *running = 1;
        for (int i = 0; i < 16 && GAME.watch[i]; i++) {
            int only_log = GAME.watch[i][0] == '-';
            if (!_stricmp(name, GAME.watch[i] + only_log)) now[i]++, *chain |= !only_log;
        }
    }
    CloseHandle(s);
    for (int i = 0; i < 16 && GAME.watch[i]; i++) {
        if (!there[i] != !now[i] && lines++ < 200) plat_log("programs: %s %s", GAME.watch[i] + (GAME.watch[i][0] == '-'), now[i] ? "is running" : "is gone");
        there[i] = now[i];
    }
}

int WINAPI WinMain(HINSTANCE a, HINSTANCE b, LPSTR c, int d) {
    (void)a, (void)b, (void)c, (void)d;
    born = GetTickCount();
    DWORD n = GetModuleFileNameW(NULL, self, 1024);
    if (!n || n >= 1000) return 1;
    wcscpy(here, self);
    *wcsrchr(here, L'\\') = 0;
    wcscpy(game, here);
    wchar_t *up = wcsrchr(game, L'\\');
    if (up) *up = 0;
    const wchar_t *args = rest(GetCommandLineW());
    while (*args == L' ' || *args == L'\t') args++;
    if (!wcsncmp(args, L"--read ", 7)) {
        wchar_t *more;
        DWORD starter = wcstoul(args + 7, &more, 10);
        return read_main(starter, wcsstr(more, L"again") != NULL);
    }

    static wchar_t command[33000];
    HANDLE first = NULL, reader = NULL;
    _snwprintf(command, 33000, L"\"%ls\\%hs\" %ls", game, GAME.starter, args);
    command[32999] = 0;
    int started = start(command, game, &first);
    DWORD error = GetLastError();
    log_clear();
    plat_log("%s companion helper " HELPER_VERSION ". It only reads the game.", GAME.title);
    if (!started) { plat_log("step 1 FAILED: %s could not be started, error %lu", GAME.starter, error); return 1; }
    plat_log("step 1: %s is started. Next: the Rockstar launcher, then %s", GAME.starter, GAME.exe);
    int readers = 0, seen = 0, first_gone = 0;
    uint32_t alone = 0, quiet = 0;
    for (;;) {
        if (!reader && readers < 3) {
            readers++;
            _snwprintf(command, 33000, L"\"%ls\" --read %lu%ls", self, GetCurrentProcessId(), readers > 1 ? L" again" : L"");
            command[32999] = 0;
            if (!start(command, game, &reader)) plat_log("the reader could not be started, error %lu", GetLastError()), reader = NULL;
        } else if (reader && WaitForSingleObject(reader, 0) == WAIT_OBJECT_0) {
            DWORD code = 0;
            GetExitCodeProcess(reader, &code);
            CloseHandle(reader), reader = NULL;
            plat_log("the reader stopped by itself (%08lx)%s", code, readers < 3 ? ", starting it again" : "; the game carries on without it");
        }
        if (!first_gone && WaitForSingleObject(first, 0) == WAIT_OBJECT_0) {
            DWORD code = 0;
            GetExitCodeProcess(first, &code);
            first_gone = 1;
            plat_log("%s has ended with code %lu%s", GAME.starter, code, seen ? "" : "; still waiting for the game");
        }
        Sleep(2000);
        int chain, running;
        uint32_t now = GetTickCount();
        look(&chain, &running);
        if (running) {
            if (!seen) plat_log("step 2: %s is running, %lu s after the start", GAME.exe, (now - born) / 1000);
            seen = 1, alone = 0;
        } else if (seen) {
            if (!alone) alone = now | 1, plat_log("%s is gone", GAME.exe);
            else if (now - alone >= LINGER_MS && first_gone) break;
            else if (now - alone >= 6 * LINGER_MS) break; /* the starter hangs around */
        } else { /* not there yet: ten minutes at least, longer while the launcher is doing something */
            if (chain) quiet = 0; else if (!quiet) quiet = now | 1;
            if ((now - born >= WAIT_MS && quiet && now - quiet >= ENDED_MS) || now - born >= HOUR_MS) {
                plat_log("step 2 FAILED: %s never appeared; leaving after %lu minutes", GAME.exe, (now - born) / 60000);
                break;
            }
        }
    }
    plat_log("leaving; the game's folder is as it was, apart from this one");
    if (reader) { /* our own copy: it sees this process end and stops by itself; this only makes sure */
        TerminateProcess(reader, 0);
        CloseHandle(reader);
    }
    CloseHandle(first);
    return 0;
}
