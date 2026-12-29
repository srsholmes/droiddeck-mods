/* Tests for the launcher's portable half. Built and run by tests/run.py with the sanitizers on. */
#include <assert.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>
#include "../game-src/relay.h"

static relay_store s;
static relay_cursor c;

static void feed(const char *text) { relay_feed(&s, text, strlen(text), 0); }

static void expect(uint64_t now, const char *want) {
  size_t len = 0;
  char *got = relay_next(&s, &c, now, &len);
  if (!want) {
    if (got) fprintf(stderr, "unexpected: %.*s", (int)len, got);
    assert(!got);
    return;
  }
  if (!got) fprintf(stderr, "missing: %s\n", want);
  assert(got && got[len - 1] == '\n');
  if (len - 1 != strlen(want) || memcmp(got, want, len - 1)) {
    fprintf(stderr, "want %s\n got %.*s", want, (int)len, got);
    abort();
  }
  free(got);
}

static void reset(void) {
  relay_free(&s);
  relay_init(&s);
  relay_rewind(&c, 0);
}

#define L(topic, seq, rest) "{\"t\":\"" topic "\",\"v\":1,\"session\":\"a1\",\"seq\":" seq rest "}"
#define P RELAY_PREFIX

static void order_and_replay(void) {
  reset();
  feed("engine noise\n" P L("run", "3", ",\"hp\":1") "\r\n" P L("hello", "1", ",\"state\":\"ok\"") "\n");
  feed(P L("gods", "5", "") "\n" P L("rules", "4", ",\"req\":{}") "\n");
  const char *order[] = {L("hello", "1", ",\"state\":\"ok\""), L("rules", "4", ",\"req\":{}"),
                         L("gods", "5", ""), L("run", "3", ",\"hp\":1")};
  for (int pass = 0; pass < 2; pass++) { /* the second pass is a reconnect */
    for (int i = 0; i < 4; i++) expect(0, order[i]);
    expect(0, NULL);
    relay_rewind(&c, 0);
  }
  for (int i = 0; i < 4; i++) expect(0, order[i]);
  /* live: in order of arrival, and only the newest of a topic */
  feed(P L("run", "6", ",\"hp\":2") "\n" P L("doors", "7", "") "\n" P L("run", "8", ",\"hp\":3") "\n");
  expect(0, L("doors", "7", ""));
  expect(0, L("run", "8", ",\"hp\":3"));
  expect(0, NULL);
}

static void long_messages(void) {
  const char *want = L("rules", "4", ",\"traits\":{},\"req\":{}");
  char size[32];
  snprintf(size, sizeof size, "HADESDS=%d\r\n", (int)strlen(want));
  reset();
  for (int pass = 0; pass < 2; pass++) { /* the second pass starts over after an unfinished one */
    feed("HADESDS+{\"t\":\"rules\",\"v\":1,\"session\":\"a1\"\n");
    if (pass) feed("HADESDS+{\"t\":\"rules\",\"v\":1,\"session\":\"a1\"\n");
    feed("noise\nHADESDS+,\"seq\":4,\"traits\":{},\"re\r\n" P L("run", "5", "") "\nHADESDS+q\":{}}\n");
    assert(!pass == !s.slot[SLOT_RULES].text);
    feed(size);
    relay_rewind(&c, 0);
    expect(0, want);
    expect(0, L("run", "5", ""));
  }
  assert(s.rejected == 0);
  /* a lost piece, a lost beginning, an end without a message: nothing is kept */
  reset();
  feed("HADESDS+{\"t\":\"rules\",\"v\":1,\"session\":\"a1\"\nHADESDS+q\":{}}\n");
  feed(size);
  feed("HADESDS+,\"seq\":4,\"traits\":{},\"re\nHADESDS+q\":{}}\n");
  feed(size);
  feed(size);
  feed("HADESDS=\nHADESDS=x\n");
  assert(s.accepted == 0 && !s.slot[SLOT_RULES].text);
}

static void build_number(void) {
  reset();
  strcpy(s.build, "123");
  feed(P L("hello", "1", ",\"state\":\"ok\"") "\n" P L("run", "2", "") "\n");
  expect(0, L("hello", "1", ",\"state\":\"ok\",\"build\":\"123\""));
  expect(0, L("run", "2", ""));
}

static void new_session_forgets(void) {
  reset();
  feed(P L("boss", "9", "") "\n");
  feed(P "{\"t\":\"hello\",\"v\":1,\"session\":\"b2\",\"seq\":1,\"state\":\"ok\"}\n");
  assert(!s.slot[SLOT_BOSS].text);
  expect(0, "{\"t\":\"hello\",\"v\":1,\"session\":\"b2\",\"seq\":1,\"state\":\"ok\"}");
  expect(0, NULL);
}

/* The exporter says hello again every 10 s; the log wants it once, and again when it says something else. */
static void hello_once(void) {
  reset();
  assert(!relay_hello_is_news(&s));
  feed(P L("hello", "1", ",\"game\":\"hades\",\"state\":\"ok\"") "\n");
  assert(relay_hello_is_news(&s));
  for (int i = 0; i < 300; i++) {
    feed(P L("hello", "20", ",\"game\":\"hades\",\"state\":\"ok\"") "\n" P L("hello", "300", ",\"game\":\"hades\",\"state\":\"ok\"") "\n");
    assert(!relay_hello_is_news(&s));
  }
  feed(P L("hello", "301", ",\"game\":\"hades\",\"state\":\"stopped\"") "\n");
  assert(relay_hello_is_news(&s) && !relay_hello_is_news(&s));
  feed(P "{\"t\":\"hello\",\"v\":1,\"session\":\"b3\",\"seq\":1,\"game\":\"hades\",\"state\":\"stopped\"}\n");
  assert(relay_hello_is_news(&s)); /* the scripts were loaded again */
}

static void bad_lines(void) {
  reset();
  feed("x" P L("run", "1", "") "\n");                  /* not at the start of a line */
  feed("HADES\n" "\n" P "\n" P "{}\n" P "nonsense\n");
  feed(P L("run", "1", "") "tail\n");                  /* does not end the object */
  feed(P L("wat", "1", "") "\n");                      /* no such topic */
  feed(P "{\"t\":\"run\",\"v\":1,\"seq\":1}\n");       /* no session */
  feed(P L("run", "x", "") "\n");                      /* no number */
  feed(P "{\"t\":\"run\",\"v\":1,\"session\":\"a\\\"1\",\"seq\":1}\n");
  feed(P L("run", "1", ",\"x\":\"a\tb\"") "\n");       /* spliced output */
  assert(s.accepted == 0);
  /* a line that never ends is given up, and the next one is fine */
  char *big = malloc(3 << 20);
  memset(big, 'z', 3 << 20);
  feed(P "{\"t\":\"run\"");
  relay_feed(&s, big, 3 << 20, 0);
  assert(s.cap <= 2 << 20);
  free(big);
  feed("}\n" P L("run", "2", "") "\n");
  assert(s.accepted == 1);
}

/* The game left a line unfinished: the exporter's leading newline keeps ours whole. */
static void after_an_unfinished_line(void) {
  reset();
  feed("Loading map..." P L("hello", "1", "") "\n");
  assert(s.accepted == 0);
  feed("Loading map...\n" P L("hello", "1", "") "\n\n" P L("run", "2", "") "\n");
  expect(0, L("hello", "1", ""));
  expect(0, L("run", "2", ""));
}

static void one_byte_at_a_time(void) {
  reset();
  const char *text = "noise HADESDS:\n" P L("offer", "4", ",\"name\":\"Z\xc3\xa9us\"") "\r\nHAD\n" P L("beat", "5", "") "\n";
  for (const char *p = text; *p; p++) relay_feed(&s, p, 1, 0);
  assert(s.accepted == 2);
  expect(0, L("offer", "4", ",\"name\":\"Z\xc3\xa9us\""));
}

static void beats(void) {
  const char *own = "{\"t\":\"beat\",\"v\":1,\"session\":\"a1\",\"seq\":2,\"by\":\"launcher\"}";
  reset();
  expect(5000, NULL); /* the game has not spoken yet */
  feed(P L("context", "2", ",\"where\":\"run\",\"paused\":false") "\n");
  expect(5000, L("context", "2", ",\"where\":\"run\",\"paused\":false"));
  expect(6999, NULL);
  expect(7000, own);
  expect(8000, NULL);
  expect(RELAY_FILL_MS, own);
  expect(RELAY_FILL_MS + 9000, NULL); /* quiet too long in a run: let the page say so */
  feed(P L("context", "2", ",\"where\":\"run\",\"paused\":true") "\n");
  expect(RELAY_FILL_MS + 9000, L("context", "2", ",\"where\":\"run\",\"paused\":true"));
  expect(RELAY_FILL_MS * 9, own); /* paused: silence is expected */
  feed(P L("context", "2", ",\"where\":\"run\",\"paused\":false") "\n");
  expect(RELAY_FILL_MS * 9, L("context", "2", ",\"where\":\"run\",\"paused\":false"));
  expect(RELAY_FILL_MS * 10, NULL);
  feed(P L("hello", "2", ",\"state\":\"stopped\"") "\n");
  expect(RELAY_FILL_MS * 11, L("hello", "2", ",\"state\":\"stopped\""));
  expect(RELAY_FILL_MS * 12, own);
}

static void arguments(void) {
  assert(!wcscmp(relay_args(L"\"C:\\a b\\HadesDS.exe\" /DebugKeys=1 \"x y\""), L" /DebugKeys=1 \"x y\""));
  assert(!wcscmp(relay_args(L"HadesDS.exe  -a"), L"  -a"));
  assert(!wcscmp(relay_args(L"C:\\\"Program Files\"\\HadesDS.exe -a"), L" -a"));
  assert(!wcscmp(relay_args(L"\"C:\\a b\\HadesDS.exe\""), L""));
  assert(!wcscmp(relay_args(L""), L""));
}

/* 10 MB of output against a reader that comes and goes: what is left must be the newest of each topic. */
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static int done;
static void *produce(void *arg) {
  static const char *topics[] = {"run", "boss", "doors", "offer"};
  char line[512];
  (void)arg;
  for (int i = 1; i <= 60000; i++) {
    int n = snprintf(line, sizeof line, "log line %d\n" P "{\"t\":\"%s\",\"v\":1,\"session\":\"a1\",\"seq\":%d,\"pad\":\"%0100d\"}\n", i, topics[i % 4], i, i);
    pthread_mutex_lock(&lock);
    relay_feed(&s, line, (size_t)n, 0);
    pthread_mutex_unlock(&lock);
  }
  pthread_mutex_lock(&lock);
  done = 1;
  pthread_mutex_unlock(&lock);
  return NULL;
}

static void stress(void) {
  pthread_t producer;
  int last = 0, count = 0, finished = 0, seen = 0;
  reset();
  pthread_create(&producer, NULL, produce, NULL);
  while (!finished) {
    size_t len;
    pthread_mutex_lock(&lock);
    finished = done;
    pthread_mutex_unlock(&lock);
    for (;;) {
      pthread_mutex_lock(&lock);
      char *line = relay_next(&s, &c, 0, &len);
      int replaying = c.replay < SLOT_COUNT;
      pthread_mutex_unlock(&lock);
      if (!line) break;
      int seq = atoi(strstr(line, "\"seq\":") + 6);
      if (!replaying && seen) assert(seq > last);
      seen = !replaying;
      last = seq;
      free(line);
      if (++count % 1000 == 0) relay_rewind(&c, 0), seen = 0;
    }
  }
  pthread_join(producer, NULL);
  assert(s.accepted == 60000 && s.rejected == 0);
  relay_rewind(&c, 0);
  int left = 0;
  size_t len;
  for (char *line; (line = relay_next(&s, &c, 0, &len)); left++) {
    assert(atoi(strstr(line, "\"seq\":") + 6) > 59996);
    free(line);
  }
  assert(left == 4);
  printf("relay: stress sent %d of 60000 lines, the rest were replaced by newer ones\n", count);
}

static unsigned heard(const char *text) {
  static relay_ear ear;
  unsigned parts = 99, last = 99;
  for (const char *p = text; *p; p++) /* one byte at a time, the hardest way */
    if (relay_hear(&ear, p, 1, &parts)) last = parts;
  return last;
}

static void what_the_page_says(void) {
#define HIDE(parts) "{\"c\":\"hide\",\"v\":1,\"id\":7,\"args\":{\"parts\":[" parts "]}}\n"
  const unsigned nothing = 99;
  assert(heard(HIDE("\"money\"")) == HIDE_MONEY);
  assert(heard(HIDE("\"money\",\"health\", \"boons\"")) == (HIDE_MONEY | HIDE_BOONS | HIDE_HEALTH));
  assert(heard(HIDE("")) == 0);
  assert(heard("{ \"c\" : \"hide\", \"args\" : { \"parts\" : [ \"boons\" ] } }\r\n") == HIDE_BOONS);
  assert(heard(HIDE("\"boss\",\"Money\",\"moneybag\",\"\",\"health\"")) == HIDE_HEALTH);
  assert(heard(HIDE("\"money")) == nothing);
  assert(heard("{\"c\":\"other\",\"args\":{\"parts\":[\"money\"]}}\n") == nothing);
  assert(heard("{\"c\":\"hide\",\"args\":{\"parts\":[\"money\"\n") == nothing);
  assert(heard("{\"c\":\"hide\"}\n\n{\n\"parts\":[]\n") == nothing);
  char junk[4000];
  memset(junk, ' ', sizeof junk);
  memcpy(junk, HIDE("\"money\""), sizeof HIDE("\"money\"") - 2); /* too long, however it begins */
  junk[sizeof junk - 2] = '\n';
  junk[sizeof junk - 1] = 0;
  assert(heard(junk) == nothing);
  assert(heard(HIDE("\"money\"")) == HIDE_MONEY);

  char out[64];
  assert(relay_order(HIDE_MONEY | HIDE_HEALTH, 12, out, sizeof out) && strcmp(out, "return \"12 money health\"\n") == 0);
  assert(relay_order(HIDE_BOONS, 1, out, 8) == 0);
}

int main(void) {
  relay_init(&s);
  order_and_replay();
  long_messages();
  build_number();
  new_session_forgets();
  hello_once();
  bad_lines();
  after_an_unfinished_line();
  one_byte_at_a_time();
  beats();
  arguments();
  what_the_page_says();
  stress();
  relay_free(&s);
  puts("relay: ok");
  return 0;
}
