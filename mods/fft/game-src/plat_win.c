/* FFTDS.exe. Steam starts it in place of the game (DroidDeck's exe swap). It starts the real game
 * first, whatever else happens, with the same words after its name, the same folder and environment, then
 * stays until the enhanced and the classic version are both gone, because Steam takes the game for closed
 * when it ends. The reading runs in a second copy of itself (--read): if that dies, this one and the game
 * carry on.
 * The game is opened with PROCESS_VM_READ | PROCESS_QUERY_INFORMATION | SYNCHRONIZE: writing to it,
 * stopping it or loading anything into it is not possible with that handle. */
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <tlhelp32.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "core.h"

#define LINGER_MS 15000u /* going from one version to the other leaves a gap */
#define LOG_MAX (512 * 1024)
static const wchar_t GAME[] = L"FFT_enhanced.exe";
static const wchar_t *const ALIVE[] = { L"FFT_enhanced.exe", L"FFT_classic.exe" };

static wchar_t self[1024], here[1024], game[1024]; /* this exe, its folder, the game's folder */
static HANDLE target, parent;

/* ---- the log: a file the package brought; never created here */
static HANDLE log_open(void) {
    wchar_t p[1100];
    _snwprintf(p, 1100, L"%ls\\FFTDS.log", here);
    p[1099] = 0;
    HANDLE f = CreateFileW(p, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
    return f == INVALID_HANDLE_VALUE ? NULL : f;
}
void plat_log(const char *fmt, ...) {
    char s[600];
    SYSTEMTIME t;
    GetLocalTime(&t);
    int n = snprintf(s, sizeof s, "%02d:%02d:%02d ", t.wHour, t.wMinute, t.wSecond);
    va_list a;
    va_start(a, fmt);
    int k = vsnprintf(s + n, sizeof s - (size_t)n - 2, fmt, a);
    va_end(a);
    n = k < 0 || k >= (int)sizeof s - n - 2 ? (int)sizeof s - 3 : n + k;
    s[n++] = '\r', s[n++] = '\n';
    HANDLE f = log_open();
    if (!f) return;
    DWORD w;
    if (SetFilePointer(f, 0, NULL, FILE_END) < LOG_MAX) WriteFile(f, s, (DWORD)n, &w, NULL);
    CloseHandle(f);
}
static void log_clear(void) {
    HANDLE f = log_open();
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

int plat_has(const char *path) {
    wchar_t p[1100];
    _snwprintf(p, 1100, L"%ls\\%hs", game, path);
    p[1099] = 0;
    return GetFileAttributesW(p) != INVALID_FILE_ATTRIBUTES;
}
uint8_t *plat_program(size_t *n) {
    wchar_t p[1100];
    _snwprintf(p, 1100, L"%ls\\%ls", game, GAME);
    p[1099] = 0;
    HANDLE f = CreateFileW(p, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
    if (f == INVALID_HANDLE_VALUE) return NULL;
    LARGE_INTEGER size;
    DWORD got = 0;
    uint8_t *b = GetFileSizeEx(f, &size) && size.QuadPart > 0 && size.QuadPart < (64 << 20) ? malloc((size_t)size.QuadPart) : NULL;
    if (b && (!ReadFile(f, b, (DWORD)size.QuadPart, &got, NULL) || got != size.QuadPart)) free(b), b = NULL;
    CloseHandle(f);
    *n = got;
    return b;
}

static int read_main(DWORD starter) {
    char token[256] = "", port[16] = "";
    parent = OpenProcess(SYNCHRONIZE, FALSE, starter);
    if (!parent) return 1;
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_BELOW_NORMAL);
    GetEnvironmentVariableA("DROIDDECK_COMPANION_TOKEN", token, sizeof token);
    GetEnvironmentVariableA("DROIDDECK_COMPANION_PORT", port, sizeof port);
    int p = atoi(port);
    link_setup(token, p > 0 && p < 65536 ? p : 27464);
    game_run();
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
static int anyone(void) {
    PROCESSENTRY32W e = { .dwSize = sizeof e };
    HANDLE s = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    int found = 0;
    if (s == INVALID_HANDLE_VALUE) return 1; /* unknown: stay */
    for (BOOL more = Process32FirstW(s, &e); more && !found; more = Process32NextW(s, &e))
        for (size_t i = 0; i < sizeof ALIVE / sizeof *ALIVE; i++) found |= !_wcsicmp(e.szExeFile, ALIVE[i]);
    CloseHandle(s);
    return found;
}

int WINAPI WinMain(HINSTANCE a, HINSTANCE b, LPSTR c, int d) {
    (void)a, (void)b, (void)c, (void)d;
    DWORD n = GetModuleFileNameW(NULL, self, 1024);
    if (!n || n >= 1000) return 1;
    wcscpy(here, self);
    *wcsrchr(here, L'\\') = 0;
    wcscpy(game, here);
    wchar_t *up = wcsrchr(game, L'\\');
    if (up) *up = 0;
    const wchar_t *args = rest(GetCommandLineW());
    while (*args == L' ' || *args == L'\t') args++;
    if (!wcsncmp(args, L"--read ", 7)) return read_main(wcstoul(args + 7, NULL, 10));

    static wchar_t command[33000];
    HANDLE first = NULL, reader = NULL;
    _snwprintf(command, 33000, L"\"%ls\\%ls\" %ls", game, GAME, args);
    command[32999] = 0;
    int started = start(command, game, &first);
    DWORD error = GetLastError();
    log_clear();
    plat_log("FINAL FANTASY TACTICS companion 0.1.1. It only reads the game; delete the FFTDS folder to be rid of it.");
    if (!started) { plat_log("the game could not be started, error %lu", error); return 1; }
    plat_log("the game is started");
    int readers = 0;
    uint32_t alone = 0;
    for (;;) {
        if (!reader && readers < 3) {
            readers++;
            _snwprintf(command, 33000, L"\"%ls\" --read %lu", self, GetCurrentProcessId());
            command[32999] = 0;
            if (!start(command, game, &reader)) plat_log("the reader could not be started, error %lu", GetLastError()), reader = NULL;
        } else if (reader && WaitForSingleObject(reader, 0) == WAIT_OBJECT_0) {
            DWORD code = 0;
            GetExitCodeProcess(reader, &code);
            CloseHandle(reader), reader = NULL;
            plat_log("the reader stopped by itself (%08lx)%s", code, readers < 3 ? ", starting it again" : "; the game carries on without it");
        }
        Sleep(2000);
        uint32_t now = GetTickCount();
        if (anyone()) alone = 0;
        else if (!alone) alone = now | 1;
        else if (now - alone >= LINGER_MS) break;
    }
    plat_log("the game is closed; leaving");
    if (reader) { /* it sees this process end and stops by itself; this only makes sure */
        TerminateProcess(reader, 0);
        CloseHandle(reader);
    }
    CloseHandle(first);
    return 0;
}
