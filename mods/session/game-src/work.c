#include "work.h"
#include "fields.h"
#include "texts.h"
#include "things.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifndef HEAD_MS
#define HEAD_MS 1000u      /* so often it is looked whether a list is another one */
#endif
#ifndef TURN_MS
#define TURN_MS 400u       /* and one string read again, in turn: it may have changed in its place */
#endif
#ifndef RETRY_MS
#define RETRY_MS 3000u     /* what could not be read is tried again after this long */
#endif
#define TRIES 3            /* before the page hears that it was not found. It is still tried after that */
#define SAVES_MOST 16
#define ROWS_MOST 4000     /* definitions of one kind */
#define AT_ONCE 8

Mission missions[MISSIONS_MOST];
Classic classics[CLASSICS_MOST];
Kept kept[CLASSICS_MOST];
int nmissions, missions_state, nclassics, nkept, classics_state, kept_state;
const char *missions_note, *classics_note, *kept_note;

/* ------------------------------------------------------------------ a string of JSON, as far as it matters here */
static char json[JSON_MOST + 1];
static int json_read(const uint8_t *s) {
    static uint8_t w[2 * JSON_MOST];
    uint32_t n = g32(s + 8);
    json[0] = 0;
    if (n < 3 || n > JSON_MOST || n > g32(s + 12) || !ue_ptr(g64(s)) || !mem_read(g64(s), w, 2 * n) || g16(w + 2 * (n - 1))) return 0;
    for (uint32_t i = 0; i < n; i++) json[i] = g16(w + 2 * i) < 128 ? (char)g16(w + 2 * i) : '?';
    return json[0] == '{' && strrchr(json, '}') != NULL;
}
/* Goes through all strings, numbers and words behind a key, whatever they are in. `s` stands at the next; 0: no more */
typedef struct { const char *s; char key[40], value[64]; int text; } Walk;
static int quoted(const char **s, char *out, size_t room) {
    size_t n = 0;
    const char *p = *s + 1;
    for (; *p && *p != '"'; p++) {
        if (*p == '\\' && p[1]) p++;
        if (n + 1 < room) out[n++] = *p;
    }
    out[n] = 0;
    if (!*p) return 0;
    return *s = p + 1, 1;
}
static int next_value(Walk *w) {
    for (;;) {
        w->s += strspn(w->s, " \t\r\n,:{}[]");
        if (!*w->s) return 0;
        if (*w->s != '"') {
            size_t n = strcspn(w->s, " \t\r\n,:{}[]\"");
            if (!n) return 0;
            snprintf(w->value, sizeof w->value, "%.*s", (int)(n < 63 ? n : 63), w->s);
            return w->s += n, w->text = 0, 1;
        }
        if (!quoted(&w->s, w->value, sizeof w->value)) return 0;
        const char *after = w->s + strspn(w->s, " \t\r\n");
        if (*after != ':') return w->text = 1, 1;
        snprintf(w->key, sizeof w->key, "%s", w->value), w->s = after + 1;
    }
}
static int is_name(const char *s) { return s[0] && strcmp(s, "None"); }

static void route_add(char route[ROUTE_MOST][2][48], int *n, const char *from, const char *to) {
    if (!is_name(from)) from = to;
    if (!is_name(from) || *n == ROUTE_MOST) return;
    for (int i = 0; i < *n; i++) if (!strcmp(route[i][0], from)) return;
    ue_copy(route[*n][0], 48, from), ue_copy(route[(*n)++][1], 48, is_name(to) ? to : from);
}
static int kept_from(Kept *k) {
    Walk w = { json, "", "", 0 };
    char from[64] = "";
    memset(k, 0, sizeof *k);
    while (next_value(&w)) {
        if (!strcmp(w.key, "_definitionName") && !k->id[0]) ue_copy(k->id, sizeof k->id, w.value);
        else if (!strcmp(w.key, "isCompleted")) k->done |= !strcmp(w.value, "true") || !strcmp(w.value, "1");
        else if (!w.text) continue;
        else if (!strcmp(w.key, "startLocationName")) route_add(k->route, &k->nroute, from, from), ue_copy(from, sizeof from, w.value);
        else if (!strcmp(w.key, "endLocationName")) route_add(k->route, &k->nroute, from, w.value), from[0] = 0;
        else if (!strcmp(w.key, "locations") || !strcmp(w.key, "validLocations")) route_add(k->route, &k->nroute, w.value, w.value);
    }
    route_add(k->route, &k->nroute, from, from);
    return k->id[0] != 0;
}
static int mission_from(Mission *m) {
    Walk w = { json, "", "", 0 };
    memset(m, 0, sizeof *m), m->at = -1;
    while (next_value(&w)) {
        if (!strcmp(w.key, "_definitionName") && !m->id[0]) ue_copy(m->id, sizeof m->id, w.value);
        else if (!strcmp(w.key, "isTracked")) m->tracked = !strcmp(w.value, "true") || !strcmp(w.value, "1");
        else if (!strcmp(w.key, "completedSteps")) m->done = (uint32_t)strtoul(w.value, NULL, 10);
        else if (!strcmp(w.key, "questStepIndex")) m->at = atoi(w.value);
        else if (!strcmp(w.key, "currentMapTarget") && w.text && is_name(w.value)) ue_copy(m->target, sizeof m->target, w.value);
    }
    return m->id[0] != 0;
}

/* ------------------------------------------------------------------ the definitions of one kind, by name */
/* state: WAIT, SHOW, FAILED: there was no such list, and it is looked for again. tries: how often in vain. lost: definitions that could not be read */
typedef struct { uint64_t of; uint32_t n, i, again_at; int state, tries, lost, rounds; uint64_t *row; uint64_t *name; } Index;
static Index quest_index, challenge_index;
static void index_clear(Index *x, uint64_t of) { free(x->row), free(x->name), *x = (Index){ .of = of, .state = WAIT }; }
static void index_failed(Index *x, uint32_t now, uint32_t pause) {
    int tries = x->tries + 1;
    index_clear(x, x->of), x->state = FAILED, x->tries = tries, x->again_at = (now + pause) | 1;
}
static int index_due(const Index *x, uint32_t now) { return x->of && x->state != SHOW && !(x->again_at && (int32_t)(now - x->again_at) < 0); }
/* One step. each: what else is done with a definition; WAIT to come to it again at once, FAILED later */
static void index_look(Index *x, int cls, int list, int (*each)(uint64_t), uint32_t now) {
    static uint8_t o[0x1000];
    uint64_t at;
    if (!x->row) {
        int r = ue_object(cls, x->of, o, sizeof o);
        if (r == WAIT) return;
        int n = r == SHOW ? ue_list(AT(o, list), ROWS_MOST, &at) : -1;
        if (n <= 0) { index_failed(x, now, RETRY_MS); return; }
        x->row = malloc(8 * (size_t)n), x->name = calloc((size_t)n, 8);
        if (!x->row || !x->name || !mem_read(at, x->row, 8 * (uint32_t)n)) { index_failed(x, now, RETRY_MS); return; }
        x->n = (uint32_t)n, x->i = 0;
        return;
    }
    for (int k = 0; k < AT_ONCE && x->i < x->n; k++, x->i++) {
        uint8_t b[8];
        uint64_t p = g64((const uint8_t *)&x->row[x->i]);
        if (x->name[x->i] || !ue_ptr(p)) continue;
        int r = ue_still(p + OBJ_NAME, b, 8) ? each ? each(p) : SHOW : FAILED;
        if (r == WAIT) return;
        if (r == SHOW) x->name[x->i] = g64(b);
        else x->lost++;
    }
    if (x->i < x->n) return;
    if (x->lost && ++x->rounds < TRIES) { x->i = 0, x->lost = 0, x->again_at = (now + RETRY_MS) | 1; return; }
    x->state = SHOW, x->tries = 0;
}
/* A text for what is shown. 1: its table is not read yet, and it has to be asked for again. What was there stays until there is another */
static int text_into(const uint8_t *ftext, char *to, size_t room) {
    char s[700];
    int r = texts_get(ftext, s, sizeof s);
    if (r == SHOW) ue_copy(to, room, s);
    return r == WAIT;
}
/* ------------------------------------------------------------------ what people in the level have to give */
#define PAST_MOST 1000
Chance chances[OFFERS_MOST];
int nchances;
static Chance chance[OFFERS_MOST];
static uint64_t past[PAST_MOST], past_at;
static uint32_t npast;
static int nchance, in_offer, offers_open, offers_owe; /* open: they are gone through; owe: some words are not read yet */
int chances_known;
static uint32_t offers_news, offers_asked;
static uint64_t offers_of;  /* a number out of all that decides about them */

static int was_done(const char *id) {
    char s[64];
    for (uint32_t i = 0; i < npast; i++) if (ue_name((const uint8_t *)&past[i], s) && !strcmp(s, id)) return 1;
    return 0;
}
/* What a mission needs is a struct whose fields are not known here: missions in it, alone or as a list of them or of their names.
 * They have to be done. Anything else it points at is not understood, and then the mission is better left out */
static int needs_met(const uint8_t *s) {
    for (uint32_t at = 0; at + 8 <= 56; at += 8) {
        uint64_t p = g64(s + at), rows[32];
        uint32_t n = at + 16 <= 56 ? g32(s + at + 8) : 0, room = at + 16 <= 56 ? g32(s + at + 12) : 0;
        char id[64];
        uint8_t name[8];
        if (!ue_ptr(p)) continue;
        if (ue_is(p, "QuestDefinition")) {
            if (!mem_read(p + OBJ_NAME, name, 8) || !ue_name(name, id) || !was_done(id)) return 0;
            continue;
        }
        if (n > room || n > 32 || room > 1000 || (n && !mem_read(p, rows, 8 * n))) return 0;
        for (uint32_t i = 0; i < n; i++) {
            if (ue_ptr(rows[i])) { if (!ue_is(rows[i], "QuestDefinition") || !mem_read(rows[i] + OBJ_NAME, name, 8)) return 0; }
            else memcpy(name, &rows[i], 8);
            if (!ue_name(name, id) || !was_done(id)) return 0;
        }
        at += 8;
    }
    return 1;
}
static uint64_t offers_now(void) {
    uint64_t h = 1469598103934665603ull;
    for (int i = 0; i < noffers; i++) h = (h ^ offers[i].quest) * 1099511628211ull;
    for (int i = 0; i < nmissions; i++) for (const char *c = missions[i].id; *c; c++) h = (h ^ (uint8_t)*c) * 1099511628211ull;
    for (uint32_t i = 0; i < npast; i++) h = (h ^ past[i]) * 1099511628211ull;
    return h | 1;
}
void work_level(void) { nchances = nchance = in_offer = offers_open = offers_owe = chances_known = 0, offers_of = 0, texts_again(); }
static void name_or_none(const uint8_t *at, char *out, size_t room);
/* One of them. 1: there is something to tell */
static int offer_look(void) {
    static uint8_t o[0x1000];
    if (in_offer < noffers) {
        const Offer *f = &offers[in_offer];
        Chance *c = &chance[nchance];
        int r = ue_kept(DEMAND, f->quest, o, sizeof o), skip;
        if (r == WAIT) return 0;
        memset(c, 0, sizeof *c);
        skip = r != SHOW || !ue_name(o + OBJ_NAME, c->id) || was_done(c->id) || !needs_met(AT(o, QUEST_NEEDS));
        for (int i = 0; i < nmissions && !skip; i++) skip = !strcmp(missions[i].id, c->id);
        for (int i = 0; i < nchance && !skip; i++) skip = !strcmp(chance[i].id, c->id);
        if (!skip) {
            if ((r = ue_kept(QUEST_DEF, f->quest, o, sizeof o)) == WAIT) return 0;
            if (r == SHOW) {
                offers_owe |= text_into(AT(o, QUEST_NAME), c->title, sizeof c->title) | text_into(AT(o, QUEST_ABOUT), c->about, sizeof c->about);
                name_or_none(AT(o, QUEST_LEVEL), c->level, sizeof c->level);
            }
            ue_copy(c->giver, sizeof c->giver, f->giver), nchance++;
        }
        in_offer++;
        return 0;
    }
    offers_open = 0;
    if (chances_known && nchance == nchances && !memcmp(chance, chances, sizeof *chance * (size_t)nchance)) return 0;
    return memcpy(chances, chance, sizeof *chance * (size_t)nchance), nchances = nchance, chances_known = 1;
}
static uint64_t defined(const Index *x, const char *id) {
    char s[64];
    for (uint32_t i = 0; i < x->n; i++) if (x->name[i] && ue_name((const uint8_t *)&x->name[i], s) && !strcmp(s, id)) return x->row[i];
    return 0;
}

/* ------------------------------------------------------------------ the tricks of others */
static uint64_t classic_at[CLASSICS_MOST];
static uint8_t classic_owes[CLASSICS_MOST]; /* 1: its words are not read, or not yet */
static int in_classic;
static uint32_t classics_news;
int classics_listed;
static int test_only(const char *id) { return strstr(id, "TEST") || strstr(id, "Debug"); }

static void name_or_none(const uint8_t *at, char *out, size_t room) {
    char s[64];
    out[0] = 0;
    if (ue_name(at, s) && is_name(s)) ue_copy(out, room, s);
}
static int places_of(const uint8_t *o, char route[ROUTE_MOST][2][48], int *nroute) {
    uint8_t rows[PLACE_ROW * ROUTE_MOST];
    uint64_t at;
    char from[64], to[64];
    int n = ue_list(AT(o, PLACES), ROUTE_MOST, &at);
    if (n <= 0 || !ue_still(at, rows, PLACE_ROW * (uint32_t)n)) return n == 0;
    for (int i = 0; i < n; i++) ue_name(rows + PLACE_ROW * i, from), ue_name(rows + PLACE_ROW * i + 8, to), route_add(route, nroute, from, to);
    return 1;
}
static int classic_new(uint64_t p) {
    static uint8_t o[0x1000];
    int r = ue_kept(CHALLENGE_DEF, p, o, sizeof o);
    if (r != SHOW) return r;
    if (g32(AT(o, SCOPE)) != HISTORIC || nclassics == CLASSICS_MOST) return SHOW;
    Classic *c = &classics[nclassics];
    memset(c, 0, sizeof *c);
    if (!ue_name(o + OBJ_NAME, c->id) || test_only(c->id)) return SHOW;
    name_or_none(AT(o, CHALLENGE_LEVEL), c->level, sizeof c->level);
    if (!c->level[0]) return SHOW;
    places_of(o, c->route, &c->nroute);
    return classic_owes[nclassics] = 1, classic_at[nclassics++] = p, SHOW;
}
/* The texts, after all were found. What has to wait for its table is asked for again when there is news of one */
static void classics_texts(void) {
    static uint8_t o[0x1000];
    for (int k = 0; k < AT_ONCE / 2 && in_classic < nclassics; k++, in_classic++) {
        Classic *c = &classics[in_classic];
        if (!classic_owes[in_classic]) continue;
        int r = ue_kept(CHALLENGE_DEF, classic_at[in_classic], o, sizeof o);
        if (r == WAIT) return;
        classic_owes[in_classic] = r == SHOW && (text_into(AT(o, CHALLENGE_NAME), c->title, sizeof c->title) | text_into(AT(o, CHALLENGE_SHORT), c->about, sizeof c->about));
    }
}
static int classics_owe(void) {
    for (int i = 0; i < nclassics; i++) if (classic_owes[i]) return 1;
    return 0;
}

/* ------------------------------------------------------------------ the profile */
static struct { uint64_t at; uint32_t n; int met; } done_list, save[SAVES_MOST];
static uint8_t (*done_rows)[16]; /* the strings as they were when they were read */
static uint32_t done_count, head_at, turn_at, turn, rounds;
static uint8_t active_rows[MISSIONS_MOST][16];
static int nactive, active_pass, nsaves, save_is, head_good, head_bad;
static uint8_t kept_due[CLASSICS_MOST];
static uint32_t kept_begin, kept_again_at, kept_rounds; /* the one to begin with, and when all that are left could not be read */
int kept_once;
static uint32_t missions_news;   /* of the tables, when the texts were last asked for */
static int missions_listed;      /* the page has them, though some words are missing */

static void lists_clear(void) { /* of the profile */
    nsaves = save_is = head_good = head_bad = npast = 0, past_at = 0, memset(save, 0, sizeof save);
    done_list.at = 0, done_list.n = 0;
}
void work_clear(void) {
    nmissions = nclassics = nkept = in_classic = classics_listed = missions_listed = kept_once = 0;
    missions_state = classics_state = kept_state = WORK_WAITING, missions_note = classics_note = kept_note = NULL;
    index_clear(&quest_index, 0), index_clear(&challenge_index, 0);
    done_count = head_at = turn_at = turn = kept_begin = kept_again_at = kept_rounds = 0;
    nactive = active_pass = 0, memset(kept_due, 0, sizeof kept_due);
    lists_clear(), texts_clear(), work_level();
}
void work_pause(void) { /* what was done meanwhile is no news when it is found */
    memset(kept_due, 1, done_list.n), kept_again_at = 0;
    if (kept_state == WORK_DONE && done_list.n) kept_state = WORK_READING;
}
int work_other_save(void) { return nsaves > 1; }

static int is_version(const uint8_t *s) {
    uint8_t w[2 * 16];
    uint32_t n = g32(s + 8);
    if (n < 2 || n > 16 || !ue_ptr(g64(s)) || !mem_read(g64(s), w, 2 * n)) return 0;
    for (uint32_t i = 0; i + 1 < n; i++) if (!((g16(w + 2 * i) >= '0' && g16(w + 2 * i) <= '9') || g16(w + 2 * i) == '.')) return 0;
    return 1;
}
static void profile_off(const char *why) {
    if (++head_bad < 5) return; /* it may be loading */
    if (missions_state <= WORK_READING) missions_state = WORK_OFF, missions_note = why, nmissions = 0;
    if (kept_state <= WORK_READING) kept_state = WORK_OFF, kept_note = why, nkept = 0;
}
/* Which of the strings are others than those that were read */
static void strings_mark(const uint8_t *rows, uint32_t n, int all) {
    for (uint32_t i = 0; i < n; i++) if (all || memcmp(done_rows[i], rows + 16 * i, 16)) kept_due[i] = 1;
    memcpy(done_rows, rows, 16 * n);
}
/* What the lists are now. Most often nothing else is new */
static int head_look(uint64_t inst) {
    static uint8_t o[0x1000], h[WORK_AT + WORK_SAVES + 16 - DONE_AT], rows[16 * CLASSICS_MOST];
    static uint64_t profile_was;
    int r = ue_object(HOME, inst, o, sizeof o), news = 0;
    if (r == WAIT) return 0;
    if (ue_odd(HOME, HOME)) return head_bad = 5, profile_off("the profile is not where this was made for"), NEW_MISSIONS | NEW_KEPT;
    uint64_t profile = r == SHOW ? PTR(o, HOME_PROFILE) : 0;
    if (!ue_ptr(profile)) return 0; /* not loaded yet */
    if (profile != profile_was || !head_good) {
        if (!ue_is(profile, PROFILE_CLASS)) return profile_off("the profile is not built as expected"), NEW_MISSIONS | NEW_KEPT;
        if (profile != profile_was) lists_clear();
        profile_was = profile;
    }
    if (!mem_read(profile + DONE_AT, h, sizeof h)) return profile_off("the profile could not be read"), NEW_MISSIONS | NEW_KEPT;
    const uint8_t *work = h + (WORK_AT - DONE_AT);
    if (!head_good && (!is_version(h) || !is_version(work))) return profile_off("the profile is not built as expected"), NEW_MISSIONS | NEW_KEPT;
    head_good = 1, head_bad = 0;
    if (missions_state == WORK_OFF) missions_state = WORK_WAITING, missions_note = NULL, news |= NEW_MISSIONS;
    if (kept_state == WORK_OFF) kept_state = WORK_WAITING, kept_note = NULL, done_list.n = 0, news |= NEW_KEPT;

    uint64_t at;
    int n = ue_list(h + DONE_HISTORIC, CLASSICS_MOST, &at);
    uint32_t count = g32(h + DONE_COUNT);
    if (n > 0 && mem_read(at, rows, 16 * (uint32_t)n)) {
        if (!done_rows) done_rows = calloc(CLASSICS_MOST, 16);
        if (done_rows) {
            strings_mark(rows, (uint32_t)n, at != done_list.at || (uint32_t)n != done_list.n || count != done_count);
            if ((uint32_t)n != done_list.n) nkept = n, memset(kept, 0, sizeof kept), news |= kept_state == WORK_DONE ? NEW_KEPT : 0, kept_state = WORK_READING, kept_rounds = 0;
            done_list.at = at, done_list.n = (uint32_t)n, done_count = count;
        }
    } else if (n == 0 && kept_state != WORK_DONE) nkept = 0, done_list.n = 0, kept_once = 1, kept_state = WORK_DONE, news |= NEW_KEPT;

    /* the saves: the one whose missions change is the one that is played */
    static uint8_t saves[SAVES_MOST * WORK_ROW];
    n = ue_list(work + WORK_SAVES, SAVES_MOST, &at);
    if (n < 0 || (n && !mem_read(at, saves, (uint32_t)n * WORK_ROW))) return news;
    int found = 0, first = -1;
    for (int i = 0; i < n; i++) {
        char key[64];
        uint64_t to;
        const uint8_t *s = saves + i * WORK_ROW;
        int many = ue_name(s, key) ? ue_list(s + WORK_VALUE + WORK_ACTIVE, MISSIONS_MOST, &to) : -1;
        if (many < 0) { save[i].met = 0; continue; } /* an empty row of the map */
        if (first < 0) first = i;
        /* a list nothing was ever in lies nowhere. And a save that was not there before is a new one */
        if (nsaves && (save[i].met ? save[i].at != to || save[i].n != (uint32_t)many : many > 0)) save_is = i;
        save[i].at = to, save[i].n = (uint32_t)many, save[i].met = 1, found++;
    }
    if (!found) return n == 0 && missions_state != WORK_DONE ? missions_state = WORK_DONE, nmissions = 0, news | NEW_MISSIONS : news;
    if (!nsaves || save_is >= n) save_is = first;
    nsaves = found;
    const uint8_t *gone = saves + save_is * WORK_ROW + WORK_VALUE + WORK_PAST;
    int many = ue_list(gone, PAST_MOST, &at);
    if (many >= 0 && (at != past_at || (uint32_t)many != npast)) {
        static uint64_t rows_now[PAST_MOST];
        if (!many || mem_read(at, rows_now, 8 * (uint32_t)many)) memcpy(past, rows_now, 8 * (size_t)many), past_at = at, npast = (uint32_t)many;
    }
    uint8_t now[MISSIONS_MOST][16];
    n = (int)save[save_is].n;
    if (n && !mem_read(save[save_is].at, now, 16 * (uint32_t)n)) return news;
    if (n != nactive || memcmp(now, active_rows, 16 * (size_t)n) || missions_state == WORK_WAITING) memcpy(active_rows, now, 16 * (size_t)n), nactive = n, active_pass = 1;
    return news;
}

/* All strings of the missions, at once: there are few */
static int missions_look(void) {
    static Mission next[MISSIONS_MOST];
    static int failed;
    int n = 0;
    active_pass = 0;
    for (int i = 0; i < nactive; i++) {
        if (!json_read(active_rows[i]) || !mission_from(&next[n])) continue; /* it may be written just now */
        for (int k = 0; k < nmissions; k++) { /* its texts are known */
            Mission *m = &missions[k];
            if (strcmp(m->id, next[n].id)) continue;
            Mission was = next[n];
            next[n] = *m, next[n].tracked = was.tracked, next[n].at = was.at, next[n].done = was.done, memcpy(next[n].target, was.target, sizeof was.target);
        }
        n++;
    }
    if (n < nactive && ++failed < 5) return active_pass = missions_state != WORK_DONE, 0;
    if (n == nactive) failed = 0;
    int same = n == nmissions && !memcmp(next, missions, sizeof *next * (size_t)n) && missions_state == WORK_DONE;
    if (same) return 0;
    memcpy(missions, next, sizeof *next * (size_t)n), nmissions = n, missions_state = WORK_READING;
    return NEW_MISSIONS;
}
/* One part of one mission: its own texts, or a step. The words that are not read yet are left for later: nothing waits for them */
static void mission_part(Mission *m) {
    static uint8_t o[0x1000], s[0x1000], c[0x1000];
    uint64_t def = defined(&quest_index, m->id), at;
    uint32_t size;
    int r = def ? ue_kept(QUEST_DEF, def, o, sizeof o) : FAILED;
    if (r == WAIT) return;
    if (r == FAILED) { m->part = 99; return; } /* only its name in the save is known */
    if (!m->part) {
        m->owes = text_into(AT(o, QUEST_NAME), m->title, sizeof m->title) | text_into(AT(o, QUEST_ABOUT), m->about, sizeof m->about);
        name_or_none(AT(o, QUEST_LEVEL), m->level, sizeof m->level);
        m->part = 1;
        return;
    }
    int n = ue_list(AT(o, QUEST_STEPS), STEPS_MOST, &at), i = m->part - 1;
    if (n <= i || ue_row(STEP, QUEST_STEPS, &size) != SHOW || size > sizeof s || !ue_still(at + (uint64_t)size * (uint32_t)i, s, size)) { m->part = 99, m->good = m->title[0] && n == i; return; }
    Stage *to = &m->step[i];
    uint64_t challenge = PTR(s, STEP_CHALLENGE);
    r = ue_ptr(challenge) ? ue_kept(CHALLENGE_DEF, challenge, c, sizeof c) : FAILED;
    if (r == WAIT) return;
    int owes = text_into(AT(s, STEP_ABOUT), to->about, sizeof to->about);
    name_or_none(AT(s, STEP_LEVEL), to->level, 64), name_or_none(AT(s, STEP_GIVER), to->giver, 64), name_or_none(AT(s, STEP_NODE), to->node, 64);
    if (r == SHOW) {
        char route[ROUTE_MOST][2][48];
        int k = 0;
        if (!owes && !to->about[0]) owes = text_into(AT(c, CHALLENGE_TRACK), to->about, sizeof to->about);
        if (!owes && !to->about[0]) owes = text_into(AT(c, CHALLENGE_SHORT), to->about, sizeof to->about);
        if (places_of(c, route, &k) && k) ue_copy(to->place[0], 64, route[0][0]), ue_copy(to->place[1], 64, route[0][1]);
    }
    m->owes |= owes;
    if (m->part > m->nsteps) m->nsteps = m->part;
    m->part++;
}
static Mission *unread(void) {
    for (int i = 0; i < nmissions; i++) if (missions[i].part < 99) return &missions[i];
    return NULL;
}
static int missions_owe(void) {
    for (int i = 0; i < nmissions; i++) if (missions[i].owes) return 1;
    return 0;
}
/* Those without all of their words, or those that wait for a table, are read again */
static void missions_again(int all) {
    for (int i = 0; i < nmissions; i++) if (missions[i].owes || (all && !missions[i].good)) missions[i].part = missions[i].owes = 0;
}
enum { NEWS = WAIT + 1 };
static int kept_look(int i) { /* FAILED: it could not be read, and what it says is not known */
    Kept k;
    uint8_t now[16];
    if (!mem_read(done_list.at + 16ull * (uint32_t)i, now, 16) || memcmp(now, done_rows[i], 16)) return FAILED;
    if (!g32(now + 8)) memset(&k, 0, sizeof k); /* nothing is in it */
    else if (!json_read(now) || !kept_from(&k)) return FAILED;
    if (!memcmp(&k, &kept[i], sizeof k)) return SHOW;
    return kept[i] = k, NEWS;
}
static int kept_next(uint32_t now) {
    if (kept_again_at && (int32_t)(now - kept_again_at) < 0) return -1;
    for (uint32_t k = 0; k < done_list.n; k++) if (kept_due[(kept_begin + k) % done_list.n]) return (int)((kept_begin + k) % done_list.n);
    return -1;
}
/* The next one that is due. One that can't be read stays due, and after all of them were tried there is a pause */
static int kept_step(int i, uint32_t now) {
    int r = kept_look(i), left = 0;
    if (r != FAILED) kept_due[i] = 0;
    kept_begin = (uint32_t)i + 1;
    for (uint32_t k = 0; k < done_list.n; k++) left += kept_due[k];
    int after = 0;
    for (uint32_t k = kept_begin; k < done_list.n; k++) after |= kept_due[k];
    if (left && !after) { /* the last one of this round */
        kept_begin = 0, kept_again_at = (now + HEAD_MS) | 1;
        if (++kept_rounds == 10) { kept_note = "some of what you did could not be read yet"; plat_log("done: %d of %u can't be read", left, done_list.n); return NEW_KEPT; }
    } else if (!left) kept_again_at = kept_rounds = 0, kept_note = NULL;
    if (kept_state != WORK_READING) return r == NEWS ? NEW_KEPT : 0;
    if (left) return 0;
    return kept_state = WORK_DONE, kept_once = 1, NEW_KEPT;
}

/* ------------------------------------------------------------------ what is next */
enum { NOTHING, HEAD, PASS, QUESTS_NEW, CHALLENGES_NEW, CHALLENGES_NONE, QUEST_ROWS, MISSION, SETTLE, NEAR_TEXT, AGAIN, FAR_TEXT, KEPT, CHALLENGE_ROWS, CLASSIC, CLASSICS_SETTLE, OFFERS, TURN };
static int offers_due(const Seek *w, uint32_t now) {
    if (!w->searched || quest_index.state != SHOW || missions_state < WORK_READING || missions_state == WORK_OFF || unread() || ue_odd(DEMAND, DEMAND)) return 0;
    return offers_open || now - offers_asked >= HEAD_MS;
}
static int missions_end(const Seek *w, const char **note) { /* where they stand when nothing is left to read: WORK_DONE, and why some of it is missing */
    *note = NULL;
    if (!nmissions) return WORK_DONE;
    if (quest_index.state == SHOW) {
        if (missions_owe()) return WORK_READING;
        if (ue_odd(QUEST_DEF, QUEST_DEF) || ue_odd(STEP, STEP)) *note = "their texts are not kept as expected";
        return WORK_DONE;
    }
    if (quest_index.state == FAILED && quest_index.tries >= TRIES) return *note = "the game's list of missions was not found", WORK_DONE;
    if (w->searched && !w->quests) return *note = "the game's list of missions was not met", WORK_DONE;
    return WORK_WAITING; /* no end yet */
}
static int next_job(const Seek *w, uint32_t now) {
    const char *why;
    uint32_t pace = w->searched ? TURN_MS : 4 * TURN_MS;
    if (!head_at || now - head_at >= HEAD_MS) return HEAD;
    if (active_pass) return PASS;
    if (w->quests && quest_index.of != w->quests) return QUESTS_NEW;                /* another level has other managers, and may hold other definitions */
    if (w->challenges && challenge_index.of != w->challenges && classics_state != WORK_DONE) return CHALLENGES_NEW;
    if (w->searched && !w->challenges && classics_state == WORK_WAITING && challenge_index.state != SHOW) return CHALLENGES_NONE;
    /* the missions first, with what is known of their texts; then what was done, what can be done, and what people here have to give. The
     * tables of texts that have to be searched for share the time with those */
    if (w->quests && index_due(&quest_index, now)) return QUEST_ROWS;
    if (quest_index.state == SHOW && unread()) return MISSION;
    if (missions_state == WORK_READING && !(missions_listed && missions_owe()) && missions_end(w, &why) != WORK_WAITING) return SETTLE;
    if (texts_near()) return NEAR_TEXT;
    if ((missions_owe() && missions_news != texts_news) || (offers_owe && !offers_open && offers_news != texts_news) || (classics_state == WORK_READING && classics_listed && classics_news != texts_news && classics_owe())) return AGAIN;
    if (now - turn_at >= pace) return TURN;
    if (texts_busy() && rounds & 1) return FAR_TEXT;
    if (kept_next(now) >= 0) return KEPT;
    if (classics_state != WORK_DONE && classics_state != WORK_READING && w->challenges && index_due(&challenge_index, now)) return CHALLENGE_ROWS;
    if (classics_state == WORK_READING && in_classic < nclassics) return CLASSIC;
    if (classics_state == WORK_READING && !(classics_listed && classics_owe())) return CLASSICS_SETTLE;
    if (offers_due(w, now)) return OFFERS;
    return texts_busy() ? FAR_TEXT : NOTHING;
}
int work_due(const Seek *w, uint32_t now) { return next_job(w, now) != NOTHING; }
int work_look(const Seek *w, uint32_t now) {
    int job = next_job(w, now), i;
    rounds++;
    switch (job) {
    case HEAD: return head_at = now ? now : 1, head_look(w->inst);
    case PASS: return missions_look();
    case QUESTS_NEW: return index_clear(&quest_index, w->quests), 0;
    case CHALLENGES_NEW:
        index_clear(&challenge_index, w->challenges), nclassics = in_classic = classics_listed = 0;
        i = classics_state, classics_state = WORK_WAITING, classics_note = NULL;
        return i == WORK_OFF ? NEW_CLASSICS : 0;
    case CHALLENGES_NONE: return classics_state = WORK_OFF, classics_note = "the game's list of challenges was not met", NEW_CLASSICS;
    case QUEST_ROWS:
        index_look(&quest_index, QUESTS, QUEST_LIST, NULL, now);
        if (quest_index.state == SHOW) missions_again(1);
        return 0;
    case MISSION:
        missions_state = WORK_READING, missions_listed = 0;
        return mission_part(unread()), 0;
    case SETTLE:
        missions_state = missions_end(w, &missions_note), missions_listed = 1, missions_news = texts_news;
        return NEW_MISSIONS;
    case NEAR_TEXT: case FAR_TEXT: return texts_look(), 0;
    case AGAIN:
        if (missions_news != texts_news) missions_news = texts_news, missions_listed = 0, missions_again(0);
        if (classics_news != texts_news) classics_news = texts_news, in_classic = 0;
        if (offers_owe && offers_news != texts_news) offers_of = 0;
        offers_news = texts_news;
        return 0;
    case KEPT: return kept_step(kept_next(now), now);
    case CHALLENGE_ROWS:
        if (!challenge_index.row) nclassics = in_classic = classics_listed = 0;
        index_look(&challenge_index, CHALLENGES, CHALLENGE_LIST, classic_new, now);
        if (ue_odd(CHALLENGE_DEF, CHALLENGE_DEF)) index_failed(&challenge_index, now, 10 * RETRY_MS), challenge_index.tries = TRIES; /* until the classes are looked up anew */
        if (challenge_index.state == SHOW) return classics_state = WORK_READING, classics_note = NULL, in_classic = 0, classics_news = texts_news, 0; /* a table that comes while they are gone through is news for those before */
        if (challenge_index.state != FAILED || challenge_index.tries < TRIES || classics_state == WORK_OFF) return 0;
        return classics_state = WORK_OFF, classics_note = "the game's list of challenges was not found", NEW_CLASSICS;
    case CLASSIC: return classics_texts(), 0;
    case CLASSICS_SETTLE:
        classics_listed = 1;
        if (!classics_owe()) classics_state = WORK_DONE, plat_log("challenges: %d of others, %d in the profile", nclassics, nkept);
        return NEW_CLASSICS;
    case OFFERS:
        if (!offers_open) { /* somebody came or went, or a mission did */
            uint64_t is = offers_now();
            offers_asked = now;
            if (is == offers_of) return 0;
            offers_of = is, offers_open = 1, in_offer = nchance = offers_owe = 0, offers_news = texts_news;
        }
        return offer_look() ? NEW_MISSIONS : 0;
    case TURN: /* one string after the other again */
        turn_at = now, turn++;
        if (nactive && turn % 2) return missions_look();
        if (!done_list.n || !done_rows || kept_state != WORK_DONE) return 0;
        i = (int)(turn / 2 % done_list.n);
        if (kept_due[i]) return 0;
        if ((i = kept_look(i)) == FAILED) kept_due[turn / 2 % done_list.n] = 1;
        return i == NEWS ? NEW_KEPT : 0;
    default: return 0;
    }
}
