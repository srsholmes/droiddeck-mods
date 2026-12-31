#include "insecure_win.h"
#undef CreateProcessW /* here, and only here, they are the real ones */
#undef OpenProcess
#include "helper.h"
#include "insecure.h"
#include <winternl.h>
#include <stdio.h>
#include <stdlib.h>

#define CHILD L" child="

/* ------------------------------------------------------------------ the starter's side */
/* Everything this program starts is the game, but for its own second copy, which reads. */
static int is_ourselves(const wchar_t *line) {
    wchar_t self[1024];
    DWORD n = GetModuleFileNameW(NULL, self, 1024);
    return n && n < 1024 && line[0] == L'"' && !wcsncmp(line + 1, self, n) && line[n + 1] == L'"' && !wcsncmp(line + n + 2, L" --read ", 8);
}
static int born_at(HANDLE p, uint64_t *t) {
    FILETIME made, gone, kernel, user;
    if (!GetProcessTimes(p, &made, &gone, &kernel, &user)) return 0;
    *t = (uint64_t)made.dwHighDateTime << 32 | made.dwLowDateTime;
    return 1;
}
BOOL WINAPI start_insecure(LPCWSTR program, LPWSTR line, LPSECURITY_ATTRIBUTES a, LPSECURITY_ATTRIBUTES b, BOOL inherit, DWORD flags, LPVOID env,
                           LPCWSTR folder, LPSTARTUPINFOW si, LPPROCESS_INFORMATION pi) {
    static wchar_t with[32767]; /* the most Windows takes */
    const size_t room = sizeof with / sizeof *with;
    static DWORD game; /* the last one started with the option, and when; the starter keeps it open, so its number stays its own */
    static uint64_t born;
    if (is_ourselves(line)) {
        if (wcslen(line) + 64 > room) return FALSE;
        _snwprintf(with, room, L"%ls" CHILD L"%lu:%08lx%08lx", line, game, (unsigned long)(born >> 32), (unsigned long)born);
        return CreateProcessW(program, with, a, b, inherit, flags, env, folder, si, pi);
    }
    game = 0;
    if (!insecure_add(line, with, room)) /* no room: it starts as it is, and is not read */
        return CreateProcessW(program, line, a, b, inherit, flags, env, folder, si, pi);
    if (!CreateProcessW(program, with, a, b, inherit, flags, env, folder, si, pi)) return FALSE;
    if (born_at(pi->hProcess, &born)) game = pi->dwProcessId;
    return TRUE;
}

/* ------------------------------------------------------------------ the reader's side */
static void told(uint32_t *pid, uint64_t *born) {
    const wchar_t *at = NULL;
    for (const wchar_t *c = GetCommandLineW(); (c = wcsstr(c, CHILD)); c++) at = c;
    *pid = 0, *born = 0;
    if (!at) return;
    wchar_t *end;
    *pid = wcstoul(at + wcslen(CHILD), &end, 10);
    for (int i = 0; *end == L':' && i < 16 && iswxdigit(end[1 + i]); i++) *born = *born << 4 | (uint64_t)(end[1 + i] <= L'9' ? end[1 + i] - L'0' : (end[1 + i] | 32) - L'a' + 10);
    if (!*born) *pid = 0;
}
static int is_child(uint32_t pid) {
    uint32_t child;
    uint64_t born, now = 0;
    told(&child, &born);
    if (!child || pid != child) return 0;
    HANDLE p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | SYNCHRONIZE, FALSE, pid);
    int same = p && born_at(p, &now) && now == born && WaitForSingleObject(p, 0) == WAIT_TIMEOUT;
    if (p) CloseHandle(p);
    return same;
}
uint32_t plat_child(void) {
    uint32_t child;
    uint64_t born;
    told(&child, &born);
    return is_child(child) ? child : 0;
}

typedef NTSTATUS(NTAPI *Query)(HANDLE, ULONG, PVOID, ULONG, PULONG);
static Query query(void) {
    FARPROC f = GetProcAddress(GetModuleHandleW(L"ntdll.dll"), "NtQueryInformationProcess");
    Query q;
    memcpy(&q, &f, sizeof q);
    return q;
}
static int command_line(uint32_t pid, wchar_t *out, size_t cap) {
    enum { COMMAND_LINE = 60 }; /* ProcessCommandLineInformation: Windows itself copies the text out */
    static uint8_t b[sizeof(UNICODE_STRING) + 2 * 32768];
    const NTSTATUS no_such_question = (NTSTATUS)0xC0000003, not_made = (NTSTATUS)0xC0000002;
    HANDLE p = query() ? OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid) : NULL;
    if (!p) { plat_log("game: its command line can't be asked for, error %lu", GetLastError()); return -1; }
    ULONG got = 0;
    memset(b, 0, sizeof b);
    NTSTATUS s = query()(p, COMMAND_LINE, b, sizeof b, &got);
    CloseHandle(p);
    if (s == no_such_question || s == not_made) { plat_log("game: Windows does not tell its command line here (%08lx); it is looked up in the game", (unsigned long)s); return 0; }
    UNICODE_STRING u;
    memcpy(&u, b, sizeof u);
    uintptr_t from = (uintptr_t)b, text = (uintptr_t)u.Buffer;
    if (s < 0 || text < from || text - from > sizeof b || u.Length > sizeof b - (text - from) || u.Length / 2u >= cap) {
        plat_log("game: no answer about its command line, status %08lx", (unsigned long)s);
        return -1;
    }
    memcpy(out, b + (text - from), u.Length), out[u.Length / 2] = 0;
    return 1;
}

static HANDLE opened;
static DWORD wanted;
static int open_it(uint32_t pid) { return (opened = OpenProcess(wanted, FALSE, pid)) != NULL; }
static void close_it(void) { CloseHandle(opened), opened = NULL; }
static int peek(uintptr_t at, void *out, SIZE_T n) {
    SIZE_T got = 0;
    return at && ReadProcessMemory(opened, (const void *)at, out, n, &got) && got == n;
}
/* Every program keeps the parameters it was started with; Windows says where. The game is as wide as this helper, so they look alike. */
static int own_copy(wchar_t *out, size_t cap) {
    PROCESS_BASIC_INFORMATION info;
    PRTL_USER_PROCESS_PARAMETERS at = NULL;
    UNICODE_STRING u;
    ULONG got = 0;
    memset(&info, 0, sizeof info);
    NTSTATUS s = query() ? query()(opened, ProcessBasicInformation, &info, sizeof info, &got) : -1;
    if (s < 0 || !info.PebBaseAddress) { plat_log("game: its parameters were not found, status %08lx", (unsigned long)s); return 0; }
    if (!peek((uintptr_t)info.PebBaseAddress + offsetof(PEB, ProcessParameters), &at, sizeof at) || !at ||
        !peek((uintptr_t)at + offsetof(RTL_USER_PROCESS_PARAMETERS, CommandLine), &u, sizeof u) || u.Length % 2 || u.Length / 2u >= cap ||
        !peek((uintptr_t)u.Buffer, out, u.Length)) {
        plat_log("game: its parameters could not be read, error %lu", GetLastError());
        return 0;
    }
    out[u.Length / 2] = 0;
    return 1;
}
HANDLE WINAPI open_insecure(DWORD access, BOOL inherit, DWORD pid) {
    static const Asking ask = { is_child, command_line, open_it, own_copy, close_it };
    if (!(access & ~(DWORD)(SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION))) return OpenProcess(access, inherit, pid);
    wanted = access;
    if (!insecure_open(&ask, pid)) {
        if (insecure_refused) SetLastError(ERROR_ACCESS_DENIED);
        return NULL;
    }
    HANDLE h = opened;
    opened = NULL;
    return h;
}
int plat_open_proven(uint32_t pid) { return plat_open(pid); } /* it opens with OpenProcess, which is open_insecure here */
