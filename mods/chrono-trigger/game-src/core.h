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
/* Where one of its modules starts, 0 if it is not there (yet). */
uint32_t plat_module(uint32_t pid, const char *name);
/* Opens it for reading only. */
int plat_open(uint32_t pid);
int plat_read(uint32_t va, void *out, uint32_t n);
int plat_alive(void);
void plat_close(void);
void plat_log(const char *fmt, ...) __attribute__((format(printf, 1, 2)));
int plat_thread(void (*fn)(void));

/* ---- text building */
typedef struct { char *p; size_t n, cap; } Buf;
void put(Buf *b, const char *fmt, ...) __attribute__((format(printf, 2, 3)));
void put_text(Buf *b, const char *s); /* a JSON string */

/* ---- link.c: the line link to DroidDeck */
void link_setup(const char *token, int port);
int link_poll(void); /* connects when due, notices a closed link; 1 while connected, 2 when new */
int link_line(const char *s, size_t n);
int link_token_missing(void);

/* ---- arc.c: copies pieces of the player's own resources.bin into the cache files */
void art_setup(const char *game_dir, const char *cache_dir);
void art_start(void);  /* once; copies on a thread of its own */
void art_body(Buf *b); /* the fields of the art topic */
/* unpacks a gzip member; 1 when it gave exactly `want` bytes */
int gunzip(const uint8_t *in, size_t n, uint8_t *out, size_t want);

/* ---- game.c */
void game_run(void);
