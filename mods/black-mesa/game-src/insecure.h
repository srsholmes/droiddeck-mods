/* The game is only read while it runs with "-insecure". With that option its engine does not ask for Valve's anti-cheat and
 * turns down every server that does (engine.dll of 100002: the check before connecting, "#GameUI_ServerInsecure"). So a game
 * that is read can't be on such a server. A ban could not be undone, so this does not rest on the player remembering it:
 *   - insecure_win.c adds the option to whatever game this program starts, and tells the reading copy which process that is
 *   - only that very process is opened for reading, never one found by its name
 *   - and only while its command line, asked from outside, has the option too. Wine has no answer to that question; then
 *     the process is opened, and the first and only thing read is its own copy of the command line. Without the option
 *     there it is closed at once */
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <wchar.h>

#define INSECURE L"-insecure"

/* Whether the option is the first word after the program's name. Anywhere else it does not count. */
int insecure_is_on(const wchar_t *line);
/* The command line with the option right after the program's name, also when the player gave it already. 0: no room, `out` is not to be used. */
int insecure_add(const wchar_t *line, wchar_t *out, size_t cap);

/* How a process is asked. Texts end with a 0. */
typedef struct {
    int (*is_child)(uint32_t pid);                                  /* the one our starter started with the option, and still that one */
    int (*command_line)(uint32_t pid, wchar_t *out, size_t cap);    /* without opening its memory. 1: told, 0: this Windows can't, -1: failed */
    int (*open)(uint32_t pid);
    int (*own_copy)(wchar_t *out, size_t cap);                      /* the command line in the memory of the opened process; 0: failed */
    void (*close)(void);
} Asking;
/* Opens a process only with all of the proof above. 1: it is open. 0: it is not; insecure_refused says why, or is NULL when it
 * could not be opened for another reason. */
int insecure_open(const Asking *ask, uint32_t pid);
extern const char *insecure_refused;

/* The platform's part. */
uint32_t plat_child(void);          /* the game our starter started, while it runs; else 0 */
int plat_open_proven(uint32_t pid); /* plat_open(), by way of insecure_open() */
