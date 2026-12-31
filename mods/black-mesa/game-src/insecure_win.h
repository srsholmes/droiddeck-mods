/* Put in front of every file of the helper by build.sh. The shared part (game-link/native) starts and opens programs with the
 * two functions of Windows below; in this helper both names lead through insecure_win.c, so there is no way around it. */
#pragma once
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <winsock2.h>
#include <windows.h>

BOOL WINAPI start_insecure(LPCWSTR program, LPWSTR line, LPSECURITY_ATTRIBUTES a, LPSECURITY_ATTRIBUTES b, BOOL inherit, DWORD flags, LPVOID env,
                           LPCWSTR folder, LPSTARTUPINFOW si, LPPROCESS_INFORMATION pi);
HANDLE WINAPI open_insecure(DWORD access, BOOL inherit, DWORD pid);
#define CreateProcessW start_insecure
#define OpenProcess open_insecure
