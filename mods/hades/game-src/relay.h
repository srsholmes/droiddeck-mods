/* The portable half of the launcher: finds our lines in the game's output, keeps the newest of each
 * topic, and decides what to send next. No threads, files or sockets here, so it can be tested on any
 * machine. The caller holds a lock around every call. */
#ifndef HADESDS_RELAY_H
#define HADESDS_RELAY_H
#include <stddef.h>
#include <stdint.h>

#define RELAY_PREFIX "HADESDS:"
/* A long message comes in pieces, because nobody knows how long a line the game's print takes: lines that begin
 * "HADESDS+" hold the pieces, and "HADESDS=<bytes>" says how long the whole is. Anything lost makes it not fit. */
#define RELAY_MAX_LINE (1024 * 1024 - 1) /* DroidDeck drops anything longer than 1 MiB */
#define RELAY_BEAT_MS 2000
#define RELAY_FILL_MS 60000 /* how long we keep beating for a game that has gone quiet (a loading screen) */

enum {
  SLOT_HELLO,
  SLOT_RULES,
  SLOT_GODS,
  SLOT_CONTEXT,
  SLOT_RUN,
  SLOT_DOORS,
  SLOT_OFFER,
  SLOT_BOSS,
  SLOT_BEAT,
  SLOT_COUNT
};

typedef struct {
  char *text; /* one JSON object, no newline, ends in a 0 that len does not count */
  size_t len;
  uint64_t version; /* order of arrival; 0 = empty */
} relay_slot;

typedef struct {
  relay_slot slot[SLOT_COUNT];
  uint64_t version;
  char session[64];
  int seq; /* the newest line's, for the launcher's own beats */
  /* line assembly */
  char *line;
  size_t used, cap;
  int skipping;
  char *whole; /* the pieces of a long message so far */
  size_t whole_len, whole_cap;
  char told[160]; /* the hello last logged, without its number */
  char build[24]; /* the installed game build, added to hello; empty = unknown */
  /* what the last lines said, for the launcher's own beats */
  int quiet_ok; /* paused, on the title screen, or stopped: silence is expected */
  uint64_t last_line_ms;
  /* counters, for tests and the log */
  uint64_t accepted, rejected;
} relay_store;

typedef struct {
  uint64_t sent[SLOT_COUNT];
  int replay; /* next slot of the first, fixed-order pass; SLOT_COUNT once it is done */
  uint64_t last_sent_ms;
} relay_cursor;

void relay_init(relay_store *s);
void relay_free(relay_store *s);
/* Takes any piece of the game's output. Returns how many of our lines it completed. */
int relay_feed(relay_store *s, const char *data, size_t n, uint64_t now_ms);

/* 1 when the hello says something the log does not have yet. The exporter repeats itself every 10 s; that is no news. */
int relay_hello_is_news(relay_store *s);

/* A new connection: everything stored is owed again, in the protocol's order. */
void relay_rewind(relay_cursor *c, uint64_t now_ms);
/* The next line to send, with its newline, in memory the caller frees. NULL = nothing to send now. */
char *relay_next(relay_store *s, relay_cursor *c, uint64_t now_ms, size_t *len);

/* What the page may ask for: parts of the game's own display to hide. Nothing else it sends means anything. */
enum { HIDE_MONEY = 1, HIDE_BOONS = 2, HIDE_HEALTH = 4 };
#define RELAY_EAR 1024 /* bytes; a longer line from DroidDeck is dropped */

typedef struct {
  char line[RELAY_EAR];
  size_t used;
  int skipping;
} relay_ear;

/* Takes any piece of what DroidDeck sends. Returns 1 when that completed a wish, with all parts wished for in *parts. */
int relay_hear(relay_ear *e, const char *data, size_t n, unsigned *parts);

/* The wish as the exporter reads it from a file: a line of Lua that is only a text, such as `return "7 money"`.
 * The number tells it that the page is still there. Returns the length. */
size_t relay_order(unsigned parts, unsigned long number, char *out, size_t cap);

/* Where the arguments begin in a Windows command line: just past the program's own name. */
const wchar_t *relay_args(const wchar_t *command_line);
#endif
