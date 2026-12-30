/* What the helpers written in C share: a program that starts the game the way Steam would, finds it by its name and
 * reads it from outside, read only unless built with HELPER_WRITES. The game's own part is one table (helper()) and one function (helper_read()).
 * Everything but plat_win.c also builds on the Mac and on Linux, with test/plat_fake.c, for the tests.
 * How to use it: README.md. */
#pragma once
#include "link.h"

/* ---- what the game gives */
typedef struct {
    const char *title, *version;     /* for the log */
    const char *starter;             /* what Steam starts, from the game folder */
    const char *game;                /* the program that is read: "FFX.exe" */
    const char *const *watch;        /* while one of these runs, Steam must think the game runs; ends with NULL, 16 at most.
                                        A '-' in front: only logged, no reason to stay */
    int late;                        /* 1: another launcher starts the game later. Then the helper waits for `game` (ten minutes
                                        at least, an hour at most) and leaves when that is gone, whatever else still runs */
    uint32_t linger_ms;              /* gone for this long: closed */
    const char *log;                 /* in the helper's own folder; the package brings it empty */
    int port;                        /* when DroidDeck gives none */

    const char *const *topics;       /* names in the order they are sent, "hello" first; ends with NULL */
    const char *const *steps;        /* only with steps.c: what has to work, in order; ends with NULL */
    int steps_topic;                 /* its place in topics */

    uint32_t calls, bytes;           /* the most that is read in half a second */
    uint64_t top;                    /* no address lies above it: TOP_32 or TOP_64 */
} Helper;
#define TOP_32 0xFFFFFFFFull
#define TOP_64 0x7FFFFFFFFFFFull
const Helper *helper(void);
#ifdef HELPER_STARTER
const char *helper_starter(void); /* asked once at the start: this instead of `starter`, when the player chose so; if that can't be started, `starter` is */
#endif
/* Reads until plat_quit(). Runs in a process of its own. The folders are UTF-8 and end without a slash. again: an earlier
 * one stopped by itself, so be careful with what may have been the reason. */
void helper_read(const char *game_dir, const char *own_dir, int again);

/* ---- what the platform provides: plat_win.c in the game, test/plat_fake.c in the tests */
void plat_sleep(uint32_t ms);
int plat_quit(void);                           /* the game is over, or whoever started us is gone */
uint32_t plat_find(const char *exe);           /* the running program of this name, 0 if none */
uint64_t plat_module(uint32_t pid, const char *name); /* where one of its modules starts, 0 if it is not there (yet) */
int plat_open(uint32_t pid);                   /* for reading only; with HELPER_WRITES also for plat_write */
int plat_read(uint64_t va, void *out, uint32_t n); /* unlimited: use mem_read */
#ifdef HELPER_WRITES
int plat_write(uint64_t va, const void *in, uint32_t n); /* only what the player asked for, a few bytes at a time */
#endif
int plat_alive(void);
void plat_close(void);
int plat_thread(void (*fn)(void));             /* at the lowest priority */
void *plat_file(const char *path);             /* from the game folder, for reading; NULL if it is not there */
int64_t plat_file_size(void *f);
int plat_file_read(void *f, uint64_t at, void *out, uint32_t n);
void plat_file_close(void *f);
int plat_own(const char *name, uint64_t at, void *out, uint32_t n); /* reads one of the helper's own files */
int plat_save(const char *name, const uint8_t *data, size_t n);     /* fills one the package brought; its first 8 bytes last */

#ifdef _WIN32
/* A function of a library that came with the game, loaded into the helper only; NULL if that fails. */
void *plat_function(const char *library, const char *name);
#endif

/* ---- topics.c: text and the messages to the page */
typedef struct { char *p; size_t n, cap; } Buf;
void put(Buf *b, const char *fmt, ...) __attribute__((format(printf, 2, 3)));
void put_text(Buf *b, const char *s);          /* as a JSON string */

#define MAX_TOPICS 16
#define MAX_LINE (512u << 10)
typedef struct { char *body; size_t n, cap; uint32_t sent_at; int dirty, sent; } Topic;
extern Topic topic[MAX_TOPICS];
Buf begin(void);                               /* one at a time: put the fields, without the outer braces, then set() */
void set(int t, const Buf *b);                 /* the full state of a topic; the same as before is not sent again */
void forget(int t);
void flush(int fresh);                         /* sends what changed; fresh: everything, for a new link. Beats when nothing else goes out */
void session_new(void);                        /* the page starts from nothing: forget() what is no longer true first */

/* ---- reads.c: reading within a budget */
int mem_read(uint64_t va, void *out, uint32_t n); /* waits when the half second's budget is used up, so no path can go over it */
int mem_u32(uint64_t va, uint32_t *v);
/* The program loaded at `base`: 1 with its build stamp and size, 0 if it can't be read. */
int mem_program(uint64_t base, uint32_t *stamp, uint32_t *size);
/* A whole file from the game folder, to be freed; NULL if it can't be read or is larger than max. */
uint8_t *file_whole(const char *path, size_t max, size_t *n);

typedef struct { uint32_t calls, kb, slowest; } Rate; /* a second; ms */
extern Rate rate;                              /* zeros until known */
int rate_look(uint32_t every_ms);              /* 1 when `rate` is new */
/* A read may hold up the game while it lasts, so what counts is the share of the time spent in reads: over a tenth for two
 * windows in a row, or over half of one, and the reading should stop for good. Then it gives the words for it, else NULL. */
const char *too_slow_look(void);
void slow_from_now(void);                      /* call it when reading starts again after a pause */

static inline uint32_t g8(const uint8_t *p) { return p[0]; }
static inline uint32_t g16(const uint8_t *p) { return p[0] | (uint32_t)p[1] << 8; }
static inline uint32_t g32(const uint8_t *p) { return g16(p) | g16(p + 2) << 16; }
static inline uint64_t g64(const uint8_t *p) { return g32(p) | (uint64_t)g32(p + 4) << 32; }

/* ---- steps.c: what worked so far, for the Setup screen. Leave it out if the game has its own way */
#define MAX_STEPS 8
extern int step[MAX_STEPS];                    /* 0 waiting, 1 ok, 2 failed */
extern char why_stopped[80];                   /* says why nothing is read any more; replaces the single reasons */
void steps(void);
void step_to(int s, int v, const char *why);
void steps_clear(void);

/* ---- stay.c: how long the starter stays, because Steam takes the game for closed when it ends */
typedef struct { uint32_t start, alone, quiet; int seen; } Stay; /* start: when the game was started */
enum { STAY, GONE, NEVER_CAME };
/* game: it runs. chain: something of `watch` runs. first_gone: the program we started has ended. */
int stay_look(Stay *s, const Helper *h, uint32_t now, int game, int chain, int first_gone);
