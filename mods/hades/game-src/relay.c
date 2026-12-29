#include "relay.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const struct {
  const char *name;
  int slot;
} TOPICS[] = {{"hello", SLOT_HELLO}, {"rules", SLOT_RULES}, {"gods", SLOT_GODS}, {"context", SLOT_CONTEXT},
              {"run", SLOT_RUN},     {"doors", SLOT_DOORS}, {"offer", SLOT_OFFER},
              {"boss", SLOT_BOSS},   {"beat", SLOT_BEAT}};

/* Our exporter always writes the common fields first, so they are looked for only near the start.
 * That keeps a display name further in from ever being mistaken for one. */
#define HEAD 200

static const char *find(const char *text, size_t len, const char *what) {
  size_t n = strlen(what);
  for (size_t i = 0; i + n <= len; i++)
    if (memcmp(text + i, what, n) == 0) return text + i;
  return NULL;
}

static size_t head_of(size_t len) { return len < HEAD ? len : HEAD; }

/* Copies the plain string value of a key such as "\"session\":\"". 0 when missing, too long or odd. */
static int string_field(const char *text, size_t len, const char *key, char *out, size_t cap) {
  const char *at = find(text, head_of(len), key);
  if (!at) return 0;
  at += strlen(key);
  size_t n = 0;
  while (at + n < text + len && at[n] != '"') {
    if (at[n] == '\\' || n + 1 >= cap) return 0;
    out[n] = at[n];
    n++;
  }
  if (at + n >= text + len || n == 0) return 0;
  out[n] = 0;
  return 1;
}

static int number_field(const char *text, size_t len, const char *key) {
  const char *at = find(text, head_of(len), key);
  if (!at) return -1;
  at += strlen(key);
  int value = 0, digits = 0;
  while (at < text + len && *at >= '0' && *at <= '9' && digits < 9) {
    value = value * 10 + (*at++ - '0');
    digits++;
  }
  return digits ? value : -1;
}

static void clear_slot(relay_slot *slot) {
  free(slot->text);
  memset(slot, 0, sizeof *slot);
}

void relay_init(relay_store *s) { memset(s, 0, sizeof *s); }

void relay_free(relay_store *s) {
  for (int i = 0; i < SLOT_COUNT; i++) clear_slot(&s->slot[i]);
  free(s->line);
  free(s->whole);
  memset(s, 0, sizeof *s);
}

static int keep(relay_store *s, const char *text, size_t len, uint64_t now_ms) {
  char topic[16], session[sizeof s->session];
  if (len < 2 || text[0] != '{' || text[len - 1] != '}') return 0;
  /* Two threads writing at once can splice other output into a line. A raw control byte is a sure sign. */
  for (size_t i = 0; i < len; i++)
    if ((unsigned char)text[i] < 0x20) return 0;
  if (!string_field(text, len, "{\"t\":\"", topic, sizeof topic)) return 0;
  if (!string_field(text, len, "\"session\":\"", session, sizeof session)) return 0;
  int seq = number_field(text, len, "\"seq\":");
  if (seq < 0) return 0;
  int slot = -1;
  for (size_t i = 0; i < sizeof TOPICS / sizeof *TOPICS; i++)
    if (strcmp(topic, TOPICS[i].name) == 0) slot = TOPICS[i].slot;
  if (slot < 0) return 0;

  char extra[48] = "";
  /* The game's scripts cannot see which build they are; the launcher can. */
  if (slot == SLOT_HELLO && s->build[0]) snprintf(extra, sizeof extra, ",\"build\":\"%s\"}", s->build);
  size_t more = extra[0] ? strlen(extra) - 1 : 0;
  char *copy = malloc(len + more + 1);
  if (!copy) return 0;
  memcpy(copy, text, len);
  if (more) memcpy(copy + len - 1, extra, more + 1);
  copy[len + more] = 0;

  if (strcmp(session, s->session) != 0) { /* the scripts started afresh: nothing older is true any more */
    for (int i = 0; i < SLOT_COUNT; i++) clear_slot(&s->slot[i]);
    strcpy(s->session, session);
    s->quiet_ok = 0;
  }
  clear_slot(&s->slot[slot]);
  s->slot[slot] = (relay_slot){copy, len + more, ++s->version};
  s->last_line_ms = now_ms;
  s->seq = seq;
  if (slot == SLOT_CONTEXT)
    s->quiet_ok = find(text, len, "\"paused\":true") != NULL || find(text, len, "\"where\":\"menu\"") != NULL;
  if (slot == SLOT_HELLO && !find(text, len, "\"state\":\"ok\"")) s->quiet_ok = 1;
  return 1;
}

/* Adds one piece. A piece that starts an object starts over. */
static void join(relay_store *s, const char *text, size_t len) {
  if (len >= 6 && memcmp(text, "{\"t\":\"", 6) == 0) s->whole_len = 0;
  else if (!s->whole_len) return; /* its beginning was lost */
  if (s->whole_len + len > RELAY_MAX_LINE) {
    s->whole_len = 0;
    return;
  }
  if (s->whole_len + len > s->whole_cap) {
    char *grown = realloc(s->whole, (s->whole_len + len) * 2);
    if (!grown) {
      s->whole_len = 0;
      return;
    }
    s->whole = grown;
    s->whole_cap = (s->whole_len + len) * 2;
  }
  memcpy(s->whole + s->whole_len, text, len);
  s->whole_len += len;
}

static int end_line(relay_store *s, uint64_t now_ms) {
  size_t prefix = sizeof RELAY_PREFIX - 1, len = s->used;
  int skipped = s->skipping;
  s->used = 0;
  s->skipping = 0;
  if (skipped || len < prefix) return 0; /* a short line can still be a piece of the prefix */
  while (len > prefix && s->line[len - 1] == '\r') len--;
  const char *text = s->line + prefix;
  len -= prefix;
  int ok;
  if (s->line[prefix - 1] == '+') {
    join(s, text, len);
    return 0;
  }
  if (s->line[prefix - 1] == '=') {
    int want = number_field(text, len, "");
    ok = s->whole_len && want >= 0 && (size_t)want == s->whole_len && keep(s, s->whole, s->whole_len, now_ms);
    s->whole_len = 0;
  } else {
    ok = keep(s, text, len, now_ms);
  }
  if (ok) s->accepted++;
  else s->rejected++;
  return ok;
}

int relay_feed(relay_store *s, const char *data, size_t n, uint64_t now_ms) {
  static const char prefix[] = RELAY_PREFIX;
  int count = 0;
  for (size_t i = 0; i < n; i++) {
    char c = data[i];
    if (c == '\n') {
      count += end_line(s, now_ms);
      continue;
    }
    if (s->skipping) continue;
    /* The game's own output is dropped as soon as it stops looking like ours. */
    int mark = s->used == sizeof prefix - 2 && (c == '+' || c == '=');
    if (s->used < sizeof prefix - 1 && c != prefix[s->used] && !mark) {
      s->skipping = 1;
      continue;
    }
    if (s->used >= RELAY_MAX_LINE + sizeof prefix - 1) {
      s->skipping = 1;
      s->rejected++;
      continue;
    }
    if (s->used == s->cap) {
      size_t cap = s->cap ? s->cap * 2 : 8192;
      char *grown = realloc(s->line, cap);
      if (!grown) {
        s->skipping = 1;
        continue;
      }
      s->line = grown;
      s->cap = cap;
    }
    s->line[s->used++] = c;
  }
  return count;
}

int relay_hello_is_news(relay_store *s) {
  const relay_slot *hello = &s->slot[SLOT_HELLO];
  if (!hello->version) return 0;
  const char *at = find(hello->text, head_of(hello->len), "\"game\":"); /* the first field after the number */
  size_t skip = at ? (size_t)(at - hello->text) : 0;
  char now[sizeof s->told];
  /* The session is short, and a hello that differs only far in is a new session or a new state. */
  snprintf(now, sizeof now, "%s %.*s", s->session, (int)(hello->len - skip), hello->text + skip);
  if (strcmp(now, s->told) == 0) return 0;
  strcpy(s->told, now);
  return 1;
}

void relay_rewind(relay_cursor *c, uint64_t now_ms) {
  memset(c, 0, sizeof *c);
  c->last_sent_ms = now_ms;
}

static char *with_newline(const char *text, size_t n, size_t *len) {
  char *out = malloc(n + 1);
  if (!out) return NULL;
  memcpy(out, text, n);
  out[n] = '\n';
  *len = n + 1;
  return out;
}

static char *take(relay_store *s, relay_cursor *c, int slot, uint64_t now_ms, size_t *len) {
  char *out = with_newline(s->slot[slot].text, s->slot[slot].len, len);
  if (!out) return NULL;
  c->sent[slot] = s->slot[slot].version;
  c->last_sent_ms = now_ms;
  return out;
}

char *relay_next(relay_store *s, relay_cursor *c, uint64_t now_ms, size_t *len) {
  while (c->replay < SLOT_COUNT) {
    int slot = c->replay++;
    if (s->slot[slot].version > c->sent[slot]) return take(s, c, slot, now_ms, len);
  }
  int oldest = -1;
  for (int i = 0; i < SLOT_COUNT; i++)
    if (s->slot[i].version > c->sent[i] && (oldest < 0 || s->slot[i].version < s->slot[oldest].version)) oldest = i;
  if (oldest >= 0) return take(s, c, oldest, now_ms, len);

  /* The game's scripts stand still while it is paused or loading, but the game is not gone. */
  if (!s->version || now_ms - c->last_sent_ms < RELAY_BEAT_MS) return NULL;
  if (!s->quiet_ok && now_ms - s->last_line_ms > RELAY_FILL_MS) return NULL;
  char beat[160];
  int n = snprintf(beat, sizeof beat, "{\"t\":\"beat\",\"v\":1,\"session\":\"%s\",\"seq\":%d,\"by\":\"launcher\"}", s->session, s->seq);
  c->last_sent_ms = now_ms;
  return n > 0 && (size_t)n < sizeof beat ? with_newline(beat, (size_t)n, len) : NULL;
}

static const struct {
  const char *word;
  unsigned part;
} PARTS[] = {{"money", HIDE_MONEY}, {"boons", HIDE_BOONS}, {"health", HIDE_HEALTH}};

static const char *past(const char *at, char wanted) {
  if (!at) return NULL;
  at += strspn(at, " \t");
  return *at == wanted ? at + 1 + strspn(at + 1, " \t") : NULL;
}

/* Just past "key" and its colon. */
static const char *value_of(const char *line, const char *key) {
  const char *at = strstr(line, key);
  return at ? past(at + strlen(key), ':') : NULL;
}

/* {"c":"hide","v":1,"id":7,"args":{"parts":["money"]}}. The whole wish every time; words it does not know are left out. */
static int wish(const char *line, unsigned *parts) {
  const char *command = value_of(line, "\"c\"");
  const char *at = past(value_of(line, "\"parts\""), '[');
  if (line[0] != '{' || !command || strncmp(command, "\"hide\"", 6) != 0 || !at) return 0;
  const char *end = strchr(at, ']');
  if (!end) return 0;
  unsigned found = 0;
  while ((at = memchr(at, '"', (size_t)(end - at)))) {
    at++;
    const char *close = memchr(at, '"', (size_t)(end - at));
    if (!close) return 0;
    for (size_t i = 0; i < sizeof PARTS / sizeof *PARTS; i++)
      if ((size_t)(close - at) == strlen(PARTS[i].word) && memcmp(at, PARTS[i].word, (size_t)(close - at)) == 0) found |= PARTS[i].part;
    at = close + 1;
  }
  *parts = found;
  return 1;
}

int relay_hear(relay_ear *e, const char *data, size_t n, unsigned *parts) {
  int heard = 0;
  for (size_t i = 0; i < n; i++) {
    if (data[i] == '\n') {
      e->line[e->used] = 0;
      if (!e->skipping && wish(e->line, parts)) heard = 1;
      e->used = 0;
      e->skipping = 0;
    } else if (e->used + 1 < sizeof e->line && data[i]) {
      e->line[e->used++] = data[i];
    } else {
      e->skipping = 1;
    }
  }
  return heard;
}

size_t relay_order(unsigned parts, unsigned long number, char *out, size_t cap) {
  int n = snprintf(out, cap, "return \"%lu%s%s%s\"\n", number, parts & HIDE_MONEY ? " money" : "", parts & HIDE_BOONS ? " boons" : "",
                   parts & HIDE_HEALTH ? " health" : "");
  return n > 0 && (size_t)n < cap ? (size_t)n : 0;
}

const wchar_t *relay_args(const wchar_t *p) {
  /* The program name follows its own simple rule: quotes toggle, backslashes mean nothing. */
  int quoted = 0;
  while (*p && (quoted || (*p != L' ' && *p != L'\t'))) {
    if (*p == L'"') quoted = !quoted;
    p++;
  }
  return p;
}
