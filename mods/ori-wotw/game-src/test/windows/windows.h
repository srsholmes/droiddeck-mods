// Just enough of Windows for main-harness.c to compile main.c on a Mac or Linux. Only what the test runs does anything.
#pragma once
#include <pthread.h>
#include <setjmp.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>

#define WINAPI
#define CALLBACK
#define __declspec(x)
#define APIENTRY
#define MAX_PATH 260
#define TRUE 1
#define FALSE 0
#define min(a, b) ((a) < (b) ? (a) : (b))
#define max(a, b) ((a) > (b) ? (a) : (b))

typedef int BOOL;
typedef unsigned UINT;
typedef uint32_t DWORD;
typedef int32_t LONG;
typedef uint64_t ULONGLONG;
typedef int64_t LONGLONG;
typedef uintptr_t UINT_PTR, WPARAM;
typedef intptr_t LPARAM, LRESULT;
typedef wchar_t WCHAR;
typedef const wchar_t *LPCWSTR;
typedef void *HANDLE, *HMODULE, *HINSTANCE, *HWND, *HHOOK, *LPVOID;
typedef void *FARPROC;
typedef union { int64_t QuadPart; } LARGE_INTEGER;
typedef struct { DWORD e_lfanew; } IMAGE_DOS_HEADER;
typedef struct { struct { DWORD TimeDateStamp; } FileHeader; struct { DWORD SizeOfImage; } OptionalHeader; } IMAGE_NT_HEADERS64;
typedef DWORD (*LPTHREAD_START_ROUTINE)(void *);

// A crash in the game is a jump back to the guard, as __except would do.
extern jmp_buf crash;
#define __try if (!setjmp(crash))
#define __except(filter) else
#define EXCEPTION_EXECUTE_HANDLER 1

typedef pthread_mutex_t CRITICAL_SECTION;
#define InitializeCriticalSection(l) pthread_mutex_init((l), NULL)
#define EnterCriticalSection(l) pthread_mutex_lock(l)
#define LeaveCriticalSection(l) pthread_mutex_unlock(l)
#define InterlockedExchange(at, value) __sync_lock_test_and_set((at), (value))
#define _strdup strdup

#define INVALID_HANDLE_VALUE ((HANDLE)-1)
#define GENERIC_READ 1u
#define GENERIC_WRITE 2u
#define FILE_SHARE_READ 1
#define FILE_SHARE_WRITE 2
#define OPEN_ALWAYS 4
#define OPEN_EXISTING 3
#define THREAD_PRIORITY_LOWEST (-2)
#define FILE_ATTRIBUTE_NORMAL 128
#define FILE_BEGIN 0
#define FILE_END 2
#define WAIT_TIMEOUT 258
#define INFINITE 0xFFFFFFFFu
#define WH_GETMESSAGE 3
#define WM_NULL 0
#define DLL_PROCESS_ATTACH 1
#define GET_MODULE_HANDLE_EX_FLAG_PIN 1
#define GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS 4

ULONGLONG GetTickCount64(void);
BOOL KillTimer(HWND window, UINT_PTR id);
BOOL WriteFile(HANDLE file, const void *data, DWORD size, DWORD *written, void *unused);
BOOL FlushFileBuffers(HANDLE file);

#define NOTHING(type, name, args) static inline __attribute__((unused)) type name args { return (type)0; }
NOTHING(UINT, GetSystemDirectoryW, (WCHAR *p, UINT n))
NOTHING(WCHAR *, lstrcatW, (WCHAR *a, LPCWSTR b))
NOTHING(WCHAR *, lstrcpyW, (WCHAR *a, LPCWSTR b))
NOTHING(int, lstrcmpW, (LPCWSTR a, LPCWSTR b))
NOTHING(int, lstrcmpiW, (LPCWSTR a, LPCWSTR b))
NOTHING(HMODULE, LoadLibraryW, (LPCWSTR p))
NOTHING(FARPROC, GetProcAddress, (HMODULE m, const char *name))
NOTHING(DWORD, GetFileSize, (HANDLE f, DWORD *high))
NOTHING(DWORD, SetFilePointer, (HANDLE f, LONG to, LONG *high, DWORD from))
NOTHING(HANDLE, CreateFileW, (LPCWSTR p, DWORD a, DWORD s, void *x, DWORD c, DWORD f, HANDLE t))
NOTHING(BOOL, ReadFile, (HANDLE f, void *to, DWORD n, DWORD *got, void *x))
NOTHING(BOOL, SetEndOfFile, (HANDLE f))
NOTHING(BOOL, SetFilePointerEx, (HANDLE f, LARGE_INTEGER to, LARGE_INTEGER *now, DWORD from))
NOTHING(BOOL, GetFileSizeEx, (HANDLE f, LARGE_INTEGER *size))
NOTHING(HANDLE, GetCurrentThread, (void))
NOTHING(BOOL, SetThreadPriority, (HANDLE t, int priority))
NOTHING(int, wsprintfW, (WCHAR *to, LPCWSTR format, ...))
NOTHING(LRESULT, CallNextHookEx, (HHOOK h, int code, WPARAM w, LPARAM l))
NOTHING(DWORD, GetWindowThreadProcessId, (HWND w, DWORD *process))
NOTHING(DWORD, GetCurrentProcessId, (void))
NOTHING(int, GetClassNameW, (HWND w, WCHAR *name, int n))
NOTHING(HMODULE, GetModuleHandleW, (LPCWSTR name))
NOTHING(BOOL, EnumWindows, (BOOL (*each)(HWND, LPARAM), LPARAM l))
NOTHING(HHOOK, SetWindowsHookExW, (int kind, LRESULT (*fn)(int, WPARAM, LPARAM), HINSTANCE m, DWORD thread))
NOTHING(DWORD, GetLastError, (void))
NOTHING(BOOL, PostThreadMessageW, (DWORD t, UINT m, WPARAM w, LPARAM l))
NOTHING(BOOL, UnhookWindowsHookEx, (HHOOK h))
NOTHING(UINT_PTR, SetTimer, (HWND w, UINT_PTR id, UINT ms, void (*fn)(HWND, UINT, UINT_PTR, DWORD)))
NOTHING(HANDLE, CreateThread, (void *s, size_t n, LPTHREAD_START_ROUTINE fn, void *arg, DWORD flags, DWORD *id))
NOTHING(DWORD, WaitForSingleObject, (HANDLE h, DWORD ms))
NOTHING(BOOL, CloseHandle, (HANDLE h))
NOTHING(DWORD, GetEnvironmentVariableA, (const char *name, char *to, DWORD n))
NOTHING(DWORD, GetModuleFileNameW, (HMODULE m, WCHAR *to, DWORD n))
NOTHING(BOOL, GetModuleHandleExW, (DWORD flags, LPCWSTR of, HMODULE *m))
NOTHING(BOOL, DisableThreadLibraryCalls, (HMODULE m))
// Never 0: main.c divides by it, and x86 stops the program where a Mac's ARM gives 0.
static inline BOOL QueryPerformanceFrequency(LARGE_INTEGER *n) { return n->QuadPart = 1000000, 1; }
static inline BOOL QueryPerformanceCounter(LARGE_INTEGER *n) { return n->QuadPart = 0, 1; }
static inline void Sleep(DWORD ms) { (void)ms; }
