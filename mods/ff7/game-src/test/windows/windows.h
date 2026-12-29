// The few Windows names main.c uses, so its link to DroidDeck can run here. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <strings.h>

typedef unsigned long DWORD;
typedef long LONG;
typedef int BOOL;
typedef unsigned short WORD;
typedef size_t SIZE_T;
typedef void *HANDLE, *HINSTANCE, *LPVOID, *HWND;
#define WINAPI
#define TRUE 1
#define MAX_PATH 260
#define INVALID_HANDLE_VALUE ((HANDLE)(intptr_t)-1)
#define DLL_PROCESS_ATTACH 1
#define THREAD_PRIORITY_BELOW_NORMAL -1
#define FILE_APPEND_DATA 0
#define FILE_SHARE_READ 0
#define FILE_SHARE_WRITE 0
#define OPEN_ALWAYS 0
#define FILE_ATTRIBUTE_NORMAL 0
#define IMAGE_DOS_SIGNATURE 0x5A4D
#define lstrcmpiA strcasecmp

typedef struct { unsigned short wYear, wMonth, wDay, wHour, wMinute, wSecond; } SYSTEMTIME;
typedef struct { DWORD dwLowDateTime, dwHighDateTime; } FILETIME;
typedef struct { DWORD type; struct { WORD wVk, wScan; DWORD dwFlags; } ki; } INPUT;
#define INPUT_KEYBOARD 1
#define KEYEVENTF_KEYUP 2
#define MAPVK_VK_TO_VSC 0
#define VK_CONTROL 0x11
typedef struct { long long QuadPart; } LARGE_INTEGER;
typedef struct { char cFileName[MAX_PATH]; } WIN32_FIND_DATAA;
typedef struct { uint16_t e_magic; int32_t e_lfanew; } IMAGE_DOS_HEADER;
typedef struct { struct { uint32_t AddressOfEntryPoint, SizeOfImage; } OptionalHeader; } IMAGE_NT_HEADERS32;

void GetLocalTime(SYSTEMTIME *t);
void GetSystemTimeAsFileTime(FILETIME *t);
DWORD GetTickCount(void);
void Sleep(DWORD ms);
BOOL QueryPerformanceFrequency(LARGE_INTEGER *v);
BOOL QueryPerformanceCounter(LARGE_INTEGER *v);
DWORD GetEnvironmentVariableA(const char *name, char *out, DWORD size);
DWORD GetModuleFileNameA(HINSTANCE module, char *out, DWORD size);
HANDLE GetModuleHandleA(const char *name);
HANDLE FindFirstFileA(const char *path, WIN32_FIND_DATAA *found);
BOOL FindClose(HANDLE h);
HANDLE CreateFileA(const char *path, DWORD access, DWORD share, void *security, DWORD how, DWORD flags, HANDLE like);
BOOL WriteFile(HANDLE file, const void *data, DWORD size, DWORD *done, void *overlapped);
BOOL CloseHandle(HANDLE h);
HANDLE CreateThread(void *security, SIZE_T stack, DWORD (*run)(LPVOID), void *arg, DWORD flags, DWORD *id);
HANDLE GetCurrentThread(void);
HANDLE GetCurrentProcess(void);
HWND GetForegroundWindow(void);
DWORD GetWindowThreadProcessId(HWND window, DWORD *process);
DWORD GetCurrentProcessId(void);
unsigned MapVirtualKeyA(unsigned key, unsigned how);
unsigned SendInput(unsigned count, INPUT *in, int size);
BOOL SetThreadPriority(HANDLE thread, int priority);
BOOL DisableThreadLibraryCalls(HINSTANCE module);
BOOL ReadProcessMemory(HANDLE process, const void *from, void *to, SIZE_T size, SIZE_T *done);
