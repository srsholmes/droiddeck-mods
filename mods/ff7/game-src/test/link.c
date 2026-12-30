// Runs main.c, the DLL's start and its link to DroidDeck, without Windows and without the game. The reader is a stand-in
// that says something new for its first three samples. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
// link <name of the exe> <entry point, hexadecimal> <how many build checks match>
// FFNX in the environment: "yes" loads a made-up driver, "behind" too, with another window in front of the game.
// The log goes to stdout. Time runs 25 times as fast.
#include "../main.c"
#include "ffnx.h"
#include <signal.h>
#include <sys/mman.h>

static const char *exe_name;
static uint8_t *image;
static int matching;
static DWORD clock_ms = 1000;

// ---- the reader ----
static ReaderHost host;
const char *const TOPIC_NAMES[T_COUNT] = {"hello", "mode", "kernel", "party", "vars", "field", "battle", "sceneA", "sceneB", "boosters"};
int reader_init(const ReaderHost *h) { host = *h; return 1; }
int reader_build_checks(void) { return matching; }
void reader_sample(uint32_t now) {
    static int n;
    char text[32];
    (void)now;
    if (n < 3) n++;
    host.publish(T_PARTY, text, (size_t)snprintf(text, sizeof text, ",\"gil\":%d", n));
    host.publish(T_MODE, ",\"mode\":\"field\"", 15);
}

// ---- Windows ----
void GetLocalTime(SYSTEMTIME *t) { memset(t, 0, sizeof *t); }
void GetSystemTimeAsFileTime(FILETIME *t) { t->dwHighDateTime = 0x1234; t->dwLowDateTime = 0x5678; }
DWORD GetTickCount(void) { return clock_ms; }
void Sleep(DWORD ms) { clock_ms += ms; usleep((unsigned)ms * 40); }
BOOL QueryPerformanceFrequency(LARGE_INTEGER *v) { v->QuadPart = 1000; return 1; }
BOOL QueryPerformanceCounter(LARGE_INTEGER *v) { v->QuadPart = 0; return 1; }
DWORD GetEnvironmentVariableA(const char *name, char *out, DWORD size) {
    const char *v = getenv(name);
    if (!v) return 0;
    if (strlen(v) >= size) return strlen(v) + 1;
    strcpy(out, v);
    return strlen(v);
}
DWORD GetModuleFileNameA(HINSTANCE m, char *out, DWORD size) { (void)m; return (DWORD)snprintf(out, size, "C:\\FF7\\ff7\\workingdir\\%s", exe_name); }
static uint8_t *driver;
HANDLE GetModuleHandleA(const char *name) { return !name ? image : strcmp(name, "AF3DN.P") ? NULL : driver; }
HWND GetForegroundWindow(void) { return image; }
DWORD GetCurrentProcessId(void) { return 7; }
DWORD GetWindowThreadProcessId(HWND w, DWORD *process) { (void)w; *process = driver && strcmp(getenv("FFNX"), "behind") ? 7 : 8; return 1; }
unsigned MapVirtualKeyA(unsigned key, unsigned how) { (void)how; return key + 100; }
unsigned SendInput(unsigned count, INPUT *in, int size) {
    (void)size;
    printf("keys:");
    for (unsigned i = 0; i < count; i++) printf(" %s%c", in[i].ki.dwFlags ? "-" : "+", in[i].ki.wVk == VK_CONTROL ? '^' : in[i].ki.wVk);
    printf("\n");
    fflush(stdout);
    return count;
}
// On this disk "data" is written "Data", and there is no menu file.
HANDLE FindFirstFileA(const char *path, WIN32_FIND_DATAA *found) {
    static const char *const disk[] = {"Data", "lang-en", "kernel", "kernel2.bin"};
    const char *last = path;
    for (const char *p = path; *p; p++) if (*p == '/' || *p == '\\') last = p + 1;
    for (int i = 0; i < 4; i++) if (!strcasecmp(last, disk[i])) { strcpy(found->cFileName, disk[i]); return found; }
    return INVALID_HANDLE_VALUE;
}
BOOL FindClose(HANDLE h) { (void)h; return 1; }
HANDLE CreateFileA(const char *p, DWORD a, DWORD s, void *x, DWORD h, DWORD f, HANDLE l) { (void)p, (void)a, (void)s, (void)x, (void)h, (void)f, (void)l; return stdout; }
BOOL WriteFile(HANDLE f, const void *d, DWORD n, DWORD *done, void *o) { (void)o; *done = fwrite(d, 1, n, f); fflush(f); return 1; }
BOOL CloseHandle(HANDLE h) { (void)h; return 1; }
HANDLE CreateThread(void *s, SIZE_T k, DWORD (*start)(LPVOID), void *arg, DWORD f, DWORD *id) { (void)s, (void)k, (void)f, (void)id; start(arg); return NULL; }
HANDLE GetCurrentThread(void) { return NULL; }
HANDLE GetCurrentProcess(void) { return NULL; }
BOOL SetThreadPriority(HANDLE t, int p) { (void)t, (void)p; return 1; }
BOOL DisableThreadLibraryCalls(HINSTANCE m) { (void)m; return 1; }
BOOL ReadProcessMemory(HANDLE p, const void *from, void *to, SIZE_T n, SIZE_T *done) { (void)p, (void)from, (void)to, (void)n; *done = 0; return 0; }

int main(int argc, char **argv) {
    if (argc != 4) return 2;
    signal(SIGPIPE, SIG_IGN); // Windows has none
    exe_name = argv[1];
    matching = atoi(argv[3]);
    // main.c looks at the lower 32 bits of the address, so any place that ends in the exe's will do
    image = mmap((void *)(uintptr_t)(0x200000000000u + EXE_BASE), 65536, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON, -1, 0);
    if (image == MAP_FAILED || (uint32_t)(uintptr_t)image != EXE_BASE) return 3;
    IMAGE_DOS_HEADER *dos = (IMAGE_DOS_HEADER *)image;
    dos->e_magic = IMAGE_DOS_SIGNATURE;
    dos->e_lfanew = 0x80;
    IMAGE_NT_HEADERS32 *nt = (IMAGE_NT_HEADERS32 *)(image + 0x80);
    nt->OptionalHeader.AddressOfEntryPoint = (uint32_t)strtoul(argv[2], NULL, 16) - EXE_BASE;
    nt->OptionalHeader.SizeOfImage = EXE_END - EXE_BASE;
    if (getenv("FFNX")) {
        driver = mmap((void *)(uintptr_t)0x210000000000u, FFNX_SIZE, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON, -1, 0);
        if (driver == MAP_FAILED) return 3;
        make_ffnx(driver, (uint32_t)(uintptr_t)driver, 17);
        start_ffnx(driver);
    }
    DllMain(NULL, DLL_PROCESS_ATTACH, NULL);
    return 0;
}
