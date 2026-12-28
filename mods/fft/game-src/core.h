/* Everything that does not depend on Windows, so it also builds and runs on the Mac for the tests. */
#pragma once
#include <stddef.h>
#include <stdint.h>

/* ---- what the platform provides (plat_win.c in the game, test/plat_fake.c in the tests) */
uint32_t plat_ms(void);
void plat_sleep(uint32_t ms);
int plat_quit(void);
/* The running process of this name, 0 if none. */
uint32_t plat_find(const char *exe);
/* Opens it for reading only and gives where its main module starts. */
int plat_open(uint32_t pid, const char *exe, uint64_t *base);
int plat_read(uint64_t va, void *out, uint32_t n);
int plat_alive(void);
void plat_close(void);
/* The game's whole program file, to be freed. NULL if it can't be read. */
uint8_t *plat_program(size_t *n);
/* Whether the game brings this file. Only looked for; the page reads it. */
int plat_has(const char *path);
void plat_log(const char *fmt, ...) __attribute__((format(printf, 1, 2)));

/* ---- text building */
typedef struct { char *p; size_t n, cap; } Buf;
void put(Buf *b, const char *fmt, ...) __attribute__((format(printf, 2, 3)));
void put_text(Buf *b, const char *s); /* a JSON string */

/* ---- link.c: the line link to DroidDeck */
void link_setup(const char *token, int port);
int link_poll(void); /* connects when due, notices a closed link; 1 while connected, 2 when new */
int link_line(const char *s, size_t n);
int link_token_missing(void);

/* ---- find.c: proves that the addresses in addr.h belong to this program file */
int find_check(const uint8_t *exe, size_t n); /* how many patterns failed; 0 is good. Logs each one */

/* ---- game.c */
void game_run(void);
