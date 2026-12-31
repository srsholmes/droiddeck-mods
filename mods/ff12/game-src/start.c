/* Two faults of the game itself that show under Wine on ARM, corrected in its memory while it is started and before its
 * first instruction runs. No file is changed. After that nothing is written any more: the reader (game.c)
 * opens the game only for reading, and its log says whether the corrections are there.
 *
 * 1. The folder of the saves is named after the Steam ID, but the function that makes the name returns the address of a
 *    buffer on its own stack. Windows happens to leave the text there; Wine's C library writes over it. So every start
 *    looks for the saves in a folder with a senseless name, and finds none. Now the text is made in unused memory behind
 *    the game's own data, which stays. A line for the game's debug log makes room for it.
 * 2. When the screen offers a single size, as 1280x720 on a handheld, the game copies its list of sizes to address 0, and answers the
 *    crash with a file of up to 50 GB. The jump over the allocation is taken out.
 *
 * GameNative described both before (see NOTICES.md); the correction of the first is our own.
 * Only the build this was made for is touched: the program's stamp and the bytes in both places have to be the known ones. */
#include "start.h"
#undef CreateProcessW
#include "fixes.h"
#include <string.h>

static int get(HANDLE p, uint32_t va, void *out, size_t n) {
    SIZE_T got = 0;
    return ReadProcessMemory(p, (void *)(uintptr_t)va, out, n, &got) && got == n;
}

static void correct(HANDLE p) {
    uint8_t head[4096], now[FIX_MAX];
    uint32_t pe;
    if (!get(p, (uint32_t)IMAGE_BASE, head, sizeof head) || memcmp(head, "MZ", 2)) return;
    memcpy(&pe, head + 60, 4);
    if (pe > sizeof head - 16 || memcmp(head + pe + 8, &(uint32_t){ PE_TIMESTAMP }, 4)) return;
    for (int i = 0; i < NFIXES; i++) {
        const Fix *f = &fixes[i];
        if (!get(p, f->va, now, f->n) || checksum(now, f->n) != f->was) continue;
        /* all in one write: half a correction would be worse than none */
        void *at = (void *)(uintptr_t)f->va;
        DWORD old;
        SIZE_T put;
        fix(f, now);
        if (!VirtualProtectEx(p, at, f->n, PAGE_EXECUTE_READWRITE, &old)) continue;
        WriteProcessMemory(p, at, now, f->n, &put);
        VirtualProtectEx(p, at, f->n, old, &old);
        FlushInstructionCache(p, at, f->n);
    }
}

BOOL WINAPI start_corrected(LPCWSTR app, LPWSTR command, LPSECURITY_ATTRIBUTES a, LPSECURITY_ATTRIBUTES b, BOOL inherit, DWORD flags, LPVOID env,
                            LPCWSTR folder, LPSTARTUPINFOW si, LPPROCESS_INFORMATION pi) {
    if (command && wcsstr(command, L"\" --read ")) return CreateProcessW(app, command, a, b, inherit, flags, env, folder, si, pi); /* our own reader */
    if (!CreateProcessW(app, command, a, b, inherit, flags | CREATE_SUSPENDED, env, folder, si, pi)) return FALSE;
    correct(pi->hProcess);
    if (ResumeThread(pi->hThread) != (DWORD)-1) return TRUE;
    TerminateProcess(pi->hProcess, 1); /* it would hang there forever */
    CloseHandle(pi->hThread), CloseHandle(pi->hProcess);
    return CreateProcessW(app, command, a, b, inherit, flags, env, folder, si, pi);
}
