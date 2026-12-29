/* Stands in for Hades.exe: notes how it was started, prints whatever is added to feed.txt, and ends with 7 once stop.txt is there. */
#include <windows.h>
#include <stdio.h>
#include <string.h>

static char folder[MAX_PATH];

static HANDLE open_beside(const char *name, DWORD access, DWORD how) {
  char path[MAX_PATH + 16];
  snprintf(path, sizeof path, "%s%s", folder, name);
  return CreateFileA(path, access, FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, how, 0, NULL);
}

int main(void) {
  char chunk[4096];
  DWORD n, written;
  GetModuleFileNameA(NULL, folder, MAX_PATH);
  strrchr(folder, '\\')[1] = 0;
  HANDLE args = open_beside("args.txt", GENERIC_WRITE, CREATE_ALWAYS);
  WriteFile(args, GetCommandLineA(), (DWORD)strlen(GetCommandLineA()), &written, NULL);
  CloseHandle(args);
  HANDLE feed = open_beside("feed.txt", GENERIC_READ, OPEN_EXISTING);
  for (;;) {
    HANDLE stop = open_beside("stop.txt", GENERIC_READ, OPEN_EXISTING);
    while (ReadFile(feed, chunk, sizeof chunk, &n, NULL) && n) WriteFile(GetStdHandle(STD_OUTPUT_HANDLE), chunk, n, &written, NULL);
    if (stop != INVALID_HANDLE_VALUE) return 7;
    Sleep(5);
  }
}
