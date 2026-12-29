/* HadesDS.exe: starts the untouched Hades.exe beside it and passes the companion's lines to DroidDeck.
 *
 * The game's Lua has no sockets, but what it prints reaches standard output. One thread does nothing but
 * empty that pipe, so the game can never wait inside print. Another thread owns the socket. They share
 * only the store in relay.c, which keeps the newest line of each topic.
 *
 * The other way there is one small file, HadesDS-hide.lua, in the game's folder. It names the parts of the game's
 * own display that the page wants hidden, and is there only while the page wants that and the link is up.
 *
 * It writes a short log, HadesDS.log, in the game's folder: how far things got, never the token.
 *
 * Starting the game and capturing its output is adapted from live/launcher.c in Underworld Companion,
 * Copyright (c) 2026 gbppimentel-dev, MIT licence: see ../licenses/underworld-companion-MIT.txt. */
#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0A00
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <wchar.h>
#include "relay.h"

#define DEFAULT_PORT 27451
#define RETRY_MS 2000
#define IDLE_MS 250
#define PATH_CAP 32768

static relay_store store;
static CRITICAL_SECTION lock;
static HANDLE news; /* set when a line arrives */
static HANDLE pipe_read;

static wchar_t *order_file, *order_draft; /* what the exporter reads, and where it is written first */

static HANDLE log_file = INVALID_HANDLE_VALUE;
static volatile LONG log_lines;
static ULONGLONG began;

/* One line in HadesDS.log. Never says anything about the token but its absence. */
static void write_note(const char *text, unsigned long code) {
  char line[200];
  DWORD written;
  if (log_file == INVALID_HANDLE_VALUE) return;
  int n = snprintf(line, sizeof line, "%5us  %s (%lu)\r\n", (unsigned)((GetTickCount64() - began) / 1000), text, code);
  if (n > 0 && (size_t)n < sizeof line) WriteFile(log_file, line, (DWORD)n, &written, NULL);
}

/* The link can close and open all evening, so the log stops growing at some point. */
static void note(const char *text, unsigned long code) {
  if (InterlockedIncrement(&log_lines) <= 200) write_note(text, code);
}

/* The first line of each kind, so the log shows which part of the game spoke. Called with the lock held. */
static void note_firsts(void) {
  static const struct {
    int slot;
    const char *text;
  } firsts[] = {{SLOT_HELLO, "the exporter in the game said hello"}, {SLOT_CONTEXT, "first message: where the player is"},
                {SLOT_RULES, "first message: the boon list, bytes"}, {SLOT_RUN, "first message: the run"},
                {SLOT_OFFER, "first message: an offer"},             {SLOT_DOORS, "first message: doors"},
                {SLOT_BOSS, "first message: a boss"}};
  static unsigned seen;
  for (unsigned i = 0; i < sizeof firsts / sizeof *firsts; i++) {
    const relay_slot *slot = &store.slot[firsts[i].slot];
    if (seen & (1u << i) || !slot->version) continue;
    seen |= 1u << i;
    note(firsts[i].text, (unsigned long)slot->len);
  }
  const relay_slot *hello = &store.slot[SLOT_HELLO];
  if (relay_hello_is_news(&store)) {
    char line[160];
    snprintf(line, sizeof line, "%.*s", hello->len < 150 ? (int)hello->len : 150, hello->text);
    note(line, (unsigned long)hello->len);
  }
}

/* Where the player is, whenever that changes: it shows whether quitting to the title screen was seen. */
static void note_place(void) {
  static const char *const places[] = {"menu", "house", "run"};
  static int last = -1;
  const relay_slot *context = &store.slot[SLOT_CONTEXT];
  char field[24], line[40];
  for (int i = 0; context->version && i < 3; i++) {
    snprintf(field, sizeof field, "\"where\":\"%s\"", places[i]);
    if (i == last || !strstr(context->text, field)) continue;
    last = i;
    snprintf(line, sizeof line, "the player is now in: %s", places[i]);
    note(line, 0);
  }
}

/* Steam's own note beside the game's folder says which build is installed. `path` ends in the folder's backslash. */
static void read_build(const wchar_t *folder) {
  static wchar_t path[PATH_CAP];
  static char text[8192];
  DWORD count = 0;
  if (wcslen(folder) + 40 > PATH_CAP) return;
  wcscpy(path, folder);
  wcscat(path, L"..\\..\\..\\appmanifest_1145360.acf");
  HANDLE file = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_EXISTING, 0, NULL);
  if (file == INVALID_HANDLE_VALUE) return;
  BOOL ok = ReadFile(file, text, sizeof text - 1, &count, NULL);
  CloseHandle(file);
  if (!ok) return;
  text[count] = 0;
  const char *at = strstr(text, "\"buildid\"");
  if (!at) return;
  at += 9;
  while (*at == ' ' || *at == '\t' || *at == '"') at++;
  size_t n = strspn(at, "0123456789");
  if (n && n < sizeof store.build) memcpy(store.build, at, n);
}

static DWORD WINAPI drain(LPVOID arg) {
  static char chunk[65536];
  DWORD count;
  (void)arg;
  while (ReadFile(pipe_read, chunk, sizeof chunk, &count, NULL)) {
    if (!count) continue; /* an empty write, not the end */
    EnterCriticalSection(&lock);
    int ours = relay_feed(&store, chunk, count, GetTickCount64());
    if (ours) note_firsts(), note_place();
    LeaveCriticalSection(&lock);
    if (ours) SetEvent(news);
  }
  /* The pipe ends with the game, just as main leaves with the game's exit code. Under Wine a thread that returns at
   * that moment can make the code 0, so this one waits for ExitProcess. */
  Sleep(INFINITE);
  return 0;
}

static int send_all(SOCKET s, const char *data, size_t len) {
  while (len) {
    int n = send(s, data, len > 65536 ? 65536 : (int)len, 0);
    if (n <= 0) return 0;
    data += n;
    len -= (size_t)n;
  }
  return 1;
}

/* Written beside it and then swapped in, so the game never reads half a file. */
static void pass_on(unsigned parts) {
  static unsigned long number;
  static unsigned told;
  char text[64];
  DWORD written = 0;
  if (!order_file) return;
  if (parts != told) note("the page wants hidden: money 1, boons 2, health 4", parts);
  told = parts;
  if (!parts) {
    DeleteFileW(order_file);
    return;
  }
  size_t len = relay_order(parts, ++number, text, sizeof text);
  HANDLE file = CreateFileW(order_draft, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
  if (file == INVALID_HANDLE_VALUE) return;
  BOOL ok = WriteFile(file, text, (DWORD)len, &written, NULL) && written == len;
  CloseHandle(file);
  /* The game may have the old one open for a moment. */
  for (int i = 0; ok && i < 5 && !MoveFileExW(order_draft, order_file, MOVEFILE_REPLACE_EXISTING); i++) Sleep(5);
}

/* DroidDeck closes the link whenever the page goes away. A little is read at a time, so that sending always gets its turn. */
static int still_open(SOCKET s, relay_ear *ear) {
  char piece[512];
  unsigned parts;
  for (int i = 0; i < 8; i++) {
    fd_set readable;
    struct timeval now = {0, 0};
    FD_ZERO(&readable);
    FD_SET(s, &readable);
    int ready = select(0, &readable, NULL, NULL, &now);
    if (ready == 0) return 1;
    int n = ready < 0 ? 0 : recv(s, piece, sizeof piece, 0);
    if (n <= 0) return 0;
    if (relay_hear(ear, piece, (size_t)n, &parts)) pass_on(parts);
  }
  return 1;
}

static void talk(SOCKET s, const char *token) {
  relay_cursor cursor;
  relay_ear ear = {0};
  if (!send_all(s, token, strlen(token))) return;
  relay_rewind(&cursor, GetTickCount64());
  while (still_open(s, &ear)) {
    size_t len = 0;
    EnterCriticalSection(&lock);
    char *line = relay_next(&store, &cursor, GetTickCount64(), &len);
    LeaveCriticalSection(&lock);
    if (!line) {
      WaitForSingleObject(news, IDLE_MS);
      continue;
    }
    int ok = send_all(s, line, len);
    free(line);
    if (!ok) return;
  }
}

static DWORD WINAPI link_up(LPVOID arg) {
  char token[514], number[16];
  int port = DEFAULT_PORT, told = 0;
  WSADATA wsa;
  (void)arg;
  DWORD n = GetEnvironmentVariableA("DROIDDECK_COMPANION_TOKEN", token, 512);
  if (!n || n >= 512) {
    note("no companion token, so nothing is sent", n);
    return 0;
  }
  token[n] = '\n';
  token[n + 1] = 0;
  n = GetEnvironmentVariableA("DROIDDECK_COMPANION_PORT", number, sizeof number);
  if (n && n < sizeof number && atoi(number) >= 1024 && atoi(number) <= 65535) port = atoi(number);
  int failed = WSAStartup(MAKEWORD(2, 2), &wsa);
  if (failed) {
    note("no sockets", (unsigned long)failed);
    return 0;
  }
  struct sockaddr_in to = {0};
  to.sin_family = AF_INET;
  to.sin_port = htons((u_short)port);
  to.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  for (;;) {
    SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (s != INVALID_SOCKET) {
      if (connect(s, (struct sockaddr *)&to, sizeof to) == 0) {
        BOOL on = TRUE;
        setsockopt(s, IPPROTO_TCP, TCP_NODELAY, (const char *)&on, sizeof on);
        note("connected to DroidDeck, port", (unsigned long)port);
        told = 0;
        talk(s, token);
        pass_on(0);
        note("the link closed; trying again", 0);
      } else if (!told) {
        told = 1;
        note("DroidDeck is not listening yet; trying every 2 s", (unsigned long)WSAGetLastError());
      }
      closesocket(s);
    }
    Sleep(RETRY_MS);
  }
}

/* A file left over from a crash would hide things nobody asked for. */
static void prepare_order(const wchar_t *folder) {
  size_t room = wcslen(folder) + 32;
  order_draft = malloc(room * sizeof *order_draft);
  wchar_t *file = malloc(room * sizeof *file);
  if (!order_draft || !file) return;
  wcscat(wcscpy(order_draft, folder), L"..\\HadesDS-hide.tmp");
  wcscat(wcscpy(file, folder), L"..\\HadesDS-hide.lua");
  DeleteFileW(order_draft);
  DeleteFileW(file);
  order_file = file;
}

static DWORD fail(const char *what) {
  DWORD error = GetLastError();
  note(what, error);
  return error ? error : 1;
}

int WINAPI wWinMain(HINSTANCE self, HINSTANCE previous, PWSTR arguments, int show) {
  (void)self, (void)previous, (void)arguments, (void)show;
  wchar_t *game = malloc(PATH_CAP * sizeof *game), *command = malloc(PATH_CAP * sizeof *command);
  if (!game || !command) return 1;
  began = GetTickCount64();
  DWORD n = GetModuleFileNameW(NULL, game, PATH_CAP);
  wchar_t *slash = n && n < PATH_CAP ? wcsrchr(game, L'\\') : NULL;
  if (!slash || slash - game + 16 > PATH_CAP) return (int)fail("cannot tell which folder this is");
  InitializeCriticalSection(&lock);
  relay_init(&store);
  wcscpy(slash + 1, L"..\\HadesDS.log");
  log_file = CreateFileW(game, GENERIC_WRITE, FILE_SHARE_READ, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
  slash[1] = 0;
  read_build(game);
  prepare_order(game);
  note("HadesDS 0.1.7; installed game build", strtoul(store.build, NULL, 10));
  wcscpy(slash + 1, L"Hades.exe");
  const wchar_t *args = relay_args(GetCommandLineW());
  if (wcslen(game) + wcslen(args) + 3 > PATH_CAP) return (int)fail("the command line is too long");
  wcscpy(command, L"\"");
  wcscat(command, game);
  wcscat(command, L"\"");
  wcscat(command, args);

  news = CreateEventW(NULL, FALSE, FALSE, NULL);

  SECURITY_ATTRIBUTES inherit = {sizeof inherit, NULL, TRUE};
  HANDLE pipe_write = NULL;
  STARTUPINFOW start = {0};
  start.cb = sizeof start;
  /* A roomy pipe rides out a moment in which the drain thread is not scheduled. */
  if (news && CreatePipe(&pipe_read, &pipe_write, &inherit, 1 << 20)) {
    SetHandleInformation(pipe_read, HANDLE_FLAG_INHERIT, 0);
    start.dwFlags = STARTF_USESTDHANDLES;
    start.hStdInput = GetStdHandle(STD_INPUT_HANDLE);
    start.hStdOutput = pipe_write;
    start.hStdError = GetStdHandle(STD_ERROR_HANDLE);
  } else {
    note("no pipe: the game starts without the companion", GetLastError());
    pipe_read = pipe_write = NULL;
  }

  PROCESS_INFORMATION child = {0};
  if (!CreateProcessW(game, command, NULL, NULL, TRUE, 0, NULL, NULL, &start, &child)) return (int)fail("could not start Hades.exe");
  if (pipe_write) CloseHandle(pipe_write); /* or the drain thread would never see the end */
  CloseHandle(child.hThread);
  free(game);
  free(command);
  note("started Hades.exe", child.dwProcessId);

  if (pipe_read) {
    HANDLE drainer = CreateThread(NULL, 0, drain, NULL, 0, NULL);
    /* Without a reader a full pipe would freeze the game; with the pipe closed, print just fails. */
    if (!drainer) CloseHandle(pipe_read);
    else CloseHandle(drainer);
    HANDLE sender = drainer ? CreateThread(NULL, 0, link_up, NULL, 0, NULL) : NULL;
    if (sender) CloseHandle(sender);
  }

  WaitForSingleObject(child.hProcess, INFINITE);
  DWORD code = 1;
  GetExitCodeProcess(child.hProcess, &code);
  if (order_file) DeleteFileW(order_file);
  write_note("Hades.exe ended with", code); /* always, however full the log is */
  ExitProcess(code); /* ends both threads, whatever they are waiting for */
}
