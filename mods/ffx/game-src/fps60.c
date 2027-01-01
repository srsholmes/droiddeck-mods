/* fps60_ffx.dll beside FFX.exe: decides at every start of the game whether the 60 fps mod is loaded.
 *
 * The mod is peternguyenst/FFX-60fps 0.13 (Apache-2.0), downloaded from its own release into FFXDS/fps60. Its loader,
 * dbghelp.dll, loads a file of this name from the game's folder; this is that file. With the switch off it does nothing
 * and the mod is not loaded. With it on it loads the real one and changes two places in it, in memory only (below).
 *
 * A start that fails must not fail again: the word in FFXDS/fps60.txt is "starting" until the game's window has answered
 * for a while. If the next start still finds it there, the mod stays out until the player turns it on again. This is
 * done here and not in the helper, which is not always looking and can't tell a frozen game from a slow one. */
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <stdio.h>
#include <string.h>
#include "fps60.h"

#ifndef CALM_MS
#define CALM_MS 30000 /* the game is left alone for this long ... */
#endif
#define ANSWERS 5     /* ... and then its window has to answer this often in a row, a second apart */

/* What is changed in the mod, because it runs under FEX on ARM devices:
 * 1. MinHook's Freeze() stops all other threads while it writes a hook. Under FEX that can lock up the game for good. It
 *    now finds none to stop: the list is set to empty and the search for threads is jumped over.
 * 2. Its log also goes to OutputDebugStringA, which raises an exception that Special K, part of UnX, can take for a crash.
 *    That call is jumped over; fps60.log is written as before. */
typedef struct { DWORD in_file, in_memory, n; BYTE was[24], now[24]; } Change;
static const Change changes[] = {
    { 0x3887A, 0x3947A, 23,
      { 0x53, 0x6A, 0x04, 0xC7, 0x06, 0, 0, 0, 0, 0xC7, 0x46, 0x04, 0, 0, 0, 0, 0xC7, 0x46, 0x08, 0, 0, 0, 0 },
      { 0x89, 0x1E, 0x89, 0x5E, 0x04, 0x89, 0x5E, 0x08, 0xE9, 0x74, 0x01, 0, 0,
        0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90 } },
    { 0x1BE4, 0x27E4, 8,
      { 0x75, 0x0B, 0x8D, 0x44, 0x24, 0x20, 0x50, 0xFF },
      { 0xEB, 0x0B, 0x8D, 0x44, 0x24, 0x20, 0x50, 0xFF } },
};
#define CHANGES (sizeof changes / sizeof *changes)
#define MOD_SIZE 575488

static wchar_t word_file[MAX_PATH + 32], log_file[MAX_PATH + 32], mod_file[MAX_PATH + 32];
static HMODULE mod;

/* ---- the package brings both files; none is created */
static HANDLE file(const wchar_t *path, DWORD access) {
    return CreateFileW(path, access, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
}
static void note(const char *words) {
    char s[200];
    SYSTEMTIME t;
    DWORD w;
    HANDLE f = file(log_file, FILE_APPEND_DATA);
    if (f == INVALID_HANDLE_VALUE) return;
    GetLocalTime(&t);
    int n = snprintf(s, sizeof s, "%02d:%02d:%02d 60 fps: %s\r\n", t.wHour, t.wMinute, t.wSecond, words);
    WriteFile(f, s, (DWORD)n, &w, NULL);
    CloseHandle(f);
}
static int word_is(const char *want) {
    char is[FPS_N];
    DWORD got = 0;
    HANDLE f = file(word_file, GENERIC_READ);
    if (f == INVALID_HANDLE_VALUE) return 0;
    int good = ReadFile(f, is, FPS_N, &got, NULL) && got == FPS_N && !memcmp(is, want, FPS_N);
    CloseHandle(f);
    return good;
}
static int word_set(const char *word) {
    DWORD w = 0;
    HANDLE f = file(word_file, GENERIC_WRITE);
    if (f == INVALID_HANDLE_VALUE) return 0;
    int good = WriteFile(f, word, FPS_N, &w, NULL) && w == FPS_N && FlushFileBuffers(f);
    CloseHandle(f);
    return good;
}

/* ---- the mod itself */
/* Looked at before it is loaded: once it is, it can't be taken back. */
static int known(void) {
    HANDLE f = file(mod_file, GENERIC_READ);
    if (f == INVALID_HANDLE_VALUE) return 0;
    int good = GetFileSize(f, NULL) == MOD_SIZE;
    for (size_t i = 0; good && i < CHANGES; i++) {
        BYTE is[24];
        DWORD got = 0;
        good = SetFilePointer(f, (LONG)changes[i].in_file, NULL, FILE_BEGIN) == changes[i].in_file &&
               ReadFile(f, is, changes[i].n, &got, NULL) && got == changes[i].n && !memcmp(is, changes[i].was, changes[i].n);
    }
    CloseHandle(f);
    return good;
}
/* The mod works on a thread of its own, which can't begin before this library and the loader are done starting: until
 * then Windows holds new threads back. So nothing of it runs while it is changed. */
static int change(void) {
    for (size_t i = 0; i < CHANGES; i++) {
        BYTE *at = (BYTE *)mod + changes[i].in_memory;
        DWORD was;
        if (memcmp(at, changes[i].was, changes[i].n) || !VirtualProtect(at, changes[i].n, PAGE_EXECUTE_READWRITE, &was)) return 0;
        memcpy(at, changes[i].now, changes[i].n);
        VirtualProtect(at, changes[i].n, was, &was);
        FlushInstructionCache(GetCurrentProcess(), at, changes[i].n);
    }
    return 1;
}

/* ---- did the game get going? */
static BOOL CALLBACK window_look(HWND w, LPARAM found) {
    DWORD pid = 0;
    GetWindowThreadProcessId(w, &pid);
    if (pid != GetCurrentProcessId() || !IsWindowVisible(w)) return TRUE;
    *(HWND *)found = w;
    return FALSE;
}
static DWORD WINAPI watch(void *none) {
    (void)none;
    Sleep(CALM_MS);
    for (int good = 0; good < ANSWERS; Sleep(1000)) {
        HWND w = NULL;
        DWORD_PTR r;
        EnumWindows(window_look, (LPARAM)&w);
        good = w && SendMessageTimeoutW(w, WM_NULL, 0, 0, SMTO_ABORTIFHUNG | SMTO_BLOCK, 2000, &r) ? good + 1 : 0;
    }
    if (word_is(FPS_TRY)) { /* unless the player has tapped something else by now */
        word_set(FPS_ON);
        note("the game is running well");
    }
    return 0;
}

/* The loader calls this when the game writes a crash report; the mod adds its own lines to it. */
__declspec(dllexport) void __cdecl mod_minidump_pre(void *exception, int *type) {
    FARPROC f = mod ? GetProcAddress(mod, "mod_minidump_pre") : NULL;
    if (f) ((void(__cdecl *)(void *, int *))(void *)f)(exception, type);
}

static void begin(void) {
    wchar_t dir[MAX_PATH];
    DWORD n = GetModuleFileNameW(NULL, dir, MAX_PATH);
    wchar_t *name = n && n < MAX_PATH ? wcsrchr(dir, L'\\') : NULL;
    if (!name || _wcsicmp(name + 1, L"FFX.exe")) return;
    *name = 0;
    _snwprintf(word_file, MAX_PATH + 32, L"%ls\\FFXDS\\%hs", dir, FPS_FILE);
    _snwprintf(log_file, MAX_PATH + 32, L"%ls\\FFXDS\\FFXDS.log", dir);
    _snwprintf(mod_file, MAX_PATH + 32, L"%ls\\FFXDS\\fps60\\fps60_ffx.dll", dir);

    if (word_is(FPS_TRY)) {
        word_set(FPS_GAVE);
        note("the last start with it did not get going, so it is left out until it is turned on again");
        return;
    }
    if (!word_is(FPS_ON)) return;
    if (!known()) {
        word_set(FPS_GAVE);
        note("FFXDS/fps60/fps60_ffx.dll is missing or another version; left out");
        return;
    }
    if (!word_set(FPS_TRY)) { /* without the word nothing would stop a second failure */
        note("the switch could not be written; left out");
        return;
    }
    mod = LoadLibraryW(mod_file);
    if (!mod) {
        word_set(FPS_GAVE);
        note("the mod could not be loaded; the game runs as it always did");
        return;
    }
    note(change() ? "on" : "on, but its changes for ARM devices could not be made");
    HANDLE t = CreateThread(NULL, 0, watch, NULL, 0, NULL);
    if (t) CloseHandle(t);
}

BOOL WINAPI DllMain(HINSTANCE self, DWORD why, LPVOID how) {
    (void)how;
    if (why == DLL_PROCESS_ATTACH) DisableThreadLibraryCalls(self), begin();
    return TRUE;
}
