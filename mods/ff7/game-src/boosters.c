// See boosters.h. FFNx keeps its boosters in one object, src/gamehacks.h, and reads it for every frame and every step:
//   +3 bool speed is on, +8 double how many times faster, +16 bool random fights wanted, +17 bool attack by itself
// Its own key and gamepad shortcuts only change these, so writing them does the same.
#include "boosters.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

enum { SPEED_ON = 3, SPEED = 8, FIGHTS = 16, ATTACK = 17, SIZE = 20 };

static uint32_t u32(const uint8_t *p) { uint32_t v; memcpy(&v, p, 4); return v; }

typedef struct { uint32_t at, size, flags; } Section;
#define IS_CODE 0x20000000u
#define IS_WRITABLE 0x80000000u

static int sections(const uint8_t *image, Section *out, int most, uint32_t *size) {
    if (image[0] != 'M' || image[1] != 'Z') return 0;
    uint32_t pe = u32(image + 0x3c);
    if (pe > 0x1000 - 0x108 || u32(image + pe) != 0x4550) return 0;
    int n = image[pe + 6] | image[pe + 7] << 8, optional = image[pe + 20] | image[pe + 21] << 8, count = 0;
    *size = u32(image + pe + 24 + 56);
    for (int i = 0; i < n && count < most; i++) {
        uint32_t head = pe + 24 + (uint32_t)optional + 40 * (uint32_t)i;
        if (head + 40 > 0x1000) break; // the headers take one page
        Section s = {u32(image + head + 12), u32(image + head + 8), u32(image + head + 36)};
        if (s.at < *size && s.size <= *size - s.at) out[count++] = s;
    }
    return count;
}

// The three small functions of the object that say where its fields are.
static int is_speed(const uint8_t *f) {
    // return speed_on ? speed : 1.0
    static const uint8_t start[] = {0x55, 0x8b, 0xec, 0x83, 0xec, 0x08, 0x80, 0x79, SPEED_ON, 0x00, 0x74}, then[] = {0xf2, 0x0f, 0x10, 0x41, SPEED};
    return !memcmp(f, start, sizeof start) && !memcmp(f + sizeof start + 1, then, sizeof then);
}
static int is_getter(const uint8_t *f, int field) { return f[0] == 0x8a && f[1] == 0x41 && f[2] == field && f[3] == 0xc3; }

static uint8_t *find_voice(uint8_t *image, uint32_t base, const Section *s, int n, uint32_t size) {
    static const char text[] = "Voice auto text mode: %s";
    uint32_t words = 0, found = 0;
    for (int i = 0; i < n && !words; i++) {
        if (s[i].flags & (IS_CODE | IS_WRITABLE)) continue;
        for (uint32_t a = s[i].at; a + sizeof text <= s[i].at + s[i].size; a++)
            if (image[a] == 'V' && !memcmp(image + a, text, sizeof text)) { words = base + a; break; }
    }
    if (!words) return NULL;
    for (int i = 0; i < n; i++) {
        if (!(s[i].flags & IS_CODE)) continue;
        for (uint32_t a = s[i].at + 64; a + 5 <= s[i].at + s[i].size; a++) {
            if (image[a] != 0x68 || u32(image + a + 1) != words) continue; // push the text
            for (uint32_t back = a - 7; back > a - 48; back--) {
                if (image[back] != 0x80 || image[back + 1] != 0x3d || image[back + 6] != 0) continue; // cmp byte [switch], 0
                uint32_t to = u32(image + back + 2) - base;
                if (to >= size || (found && found != to)) return NULL;
                found = to;
                break;
            }
        }
    }
    for (int i = 0; found && i < n; i++) if (s[i].flags & IS_WRITABLE && found >= s[i].at && found - s[i].at < s[i].size) return image + found;
    return NULL;
}

int boosters_find(uint8_t *image, uint32_t base, Boosters *out, const char **why) {
    Section s[16];
    struct { uint32_t at; int speed, fights, attack; } seen[8];
    uint32_t size = 0;
    int n = sections(image, s, 16, &size), count = 0;
    out->hacks = out->voice = NULL;
    *why = "FFNx looks different";
    for (int i = 0; i < n; i++) {
        if (!(s[i].flags & IS_CODE)) continue;
        uint32_t end = s[i].at + s[i].size;
        for (uint32_t a = s[i].at; a + 10 <= end; a++) {
            if (image[a] != 0xb9 || image[a + 5] != 0xe8) continue; // mov ecx, object; call function
            uint32_t object = u32(image + a + 1) - base, function = a + 10 + u32(image + a + 6);
            if (object >= size || object % 8 || function < s[i].at || function > end - 32) continue;
            const uint8_t *f = image + function;
            int speed = is_speed(f), fights = is_getter(f, FIGHTS), attack = is_getter(f, ATTACK), k = 0;
            if (!speed && !fights && !attack) continue;
            while (k < count && seen[k].at != object) k++;
            if (k == count) {
                if (count == 8) continue;
                memset(&seen[count], 0, sizeof seen[0]);
                seen[count++].at = object;
            }
            seen[k].speed += speed;
            seen[k].fights += fights;
            seen[k].attack += attack;
        }
    }
    uint32_t object = 0;
    for (int k = 0; k < count; k++) {
        if (!seen[k].speed || !seen[k].fights || !seen[k].attack) continue;
        if (object) return 0;
        object = seen[k].at;
    }
    for (int i = 0; object && i < n; i++) {
        if (!(s[i].flags & IS_WRITABLE) || object < s[i].at || s[i].size < SIZE || object - s[i].at > s[i].size - SIZE) continue;
        out->hacks = image + object;
        out->voice = find_voice(image, base, s, n, size);
        *why = "";
        return 1;
    }
    return 0;
}

static double speed_of(const Boosters *b) { double v; memcpy(&v, b->hacks + SPEED, sizeof v); return v; }

/// FFNx has started, and the bytes are what they should be.
static int sane(const Boosters *b) {
    const uint8_t *h = b->hacks;
    double v = speed_of(b);
    return h && h[SPEED_ON] <= 1 && h[FIGHTS] <= 1 && h[ATTACK] <= 1 && isfinite(v) && v >= 0.25 && v <= 64 && (!b->voice || *b->voice <= 1);
}

size_t boosters_state(const Boosters *b, int keys, char *out, size_t cap) {
    if (!b->hacks) return (size_t)snprintf(out, cap, "%s", BOOSTERS_OFF);
    if (!sane(b)) return (size_t)snprintf(out, cap, ",\"state\":\"waiting\",\"on\":[],\"can\":[]");
    const uint8_t *h = b->hacks;
    char on[64] = "";
    if (!h[FIGHTS]) strcat(on, ",\"calm\"");
    if (h[ATTACK]) strcat(on, ",\"attack\"");
    if (b->voice && *b->voice) strcat(on, ",\"voice\"");
    return (size_t)snprintf(out, cap, ",\"state\":\"ok\",\"speed\":%g,\"on\":[%s],\"can\":[\"speed\",\"calm\",\"attack\"%s%s]", h[SPEED_ON] ? speed_of(b) : 1.0,
                            *on ? on + 1 : "", b->voice ? ",\"voice\"" : "", keys ? ",\"film\",\"music\",\"reset\"" : "");
}

static void set_speed(uint8_t *h, double times) {
    // Eight bytes in one go: the game's own thread may read them at any moment.
    union { double d; long long bits; } v = {times};
    if (times == 1) *(volatile uint8_t *)(h + SPEED_ON) = 0;
    __atomic_store_n((long long *)(void *)(h + SPEED), v.bits, __ATOMIC_SEQ_CST);
    if (times != 1) *(volatile uint8_t *)(h + SPEED_ON) = 1;
}

/// The args when the line is {"c":"<name>","v":1,"id":<number>,"args":<args>}, cut off behind them; or NULL.
static const char *args_of(char *line, const char *name) {
    char head[48];
    size_t n = (size_t)snprintf(head, sizeof head, "{\"c\":\"%s\",\"v\":1,\"id\":", name), end = strlen(line);
    if (end && line[end - 1] == '\r') line[--end] = 0;
    if (strncmp(line, head, n)) return NULL;
    size_t digits = strspn(line + n, "0123456789");
    const char *args = line + n + digits;
    if (!digits || strncmp(args, ",\"args\":", 8) || line[end - 1] != '}') return NULL;
    line[end - 1] = 0;
    return args + 8;
}

int boosters_do(const Boosters *b, const char *text) {
    static const struct { const char *args; double times; } speeds[] = {
        {"{\"times\":1}", 1}, {"{\"times\":1.5}", 1.5}, {"{\"times\":2}", 2}, {"{\"times\":3}", 3}, {"{\"times\":4}", 4}, {"{\"times\":8}", 8}};
    static const struct { const char *args; int ask; } keys[] = {{"{\"what\":\"film\"}", ASK_SKIP_FILM}, {"{\"what\":\"music\"}", ASK_MUSIC}, {"{\"what\":\"reset\"}", ASK_RESET}};
    char line[160];
    const char *args;
    if (!b->hacks || !sane(b) || strlen(text) >= sizeof line) return ASK_NOTHING;
    strcpy(line, text);
    if ((args = args_of(line, "speed"))) {
        for (size_t i = 0; i < sizeof speeds / sizeof *speeds; i++) if (!strcmp(args, speeds[i].args)) { set_speed(b->hacks, speeds[i].times); return ASK_DONE; }
    } else if ((args = args_of(line, "press"))) {
        for (size_t i = 0; i < sizeof keys / sizeof *keys; i++) if (!strcmp(args, keys[i].args)) return keys[i].ask;
    } else if ((args = args_of(line, "boost"))) {
        for (int on = 0; on < 2; on++) {
            const char *end = on ? "\",\"on\":true}" : "\",\"on\":false}";
            static const char *const names[] = {"calm", "attack", "voice"};
            for (int i = 0; i < 3; i++) {
                char want[64];
                snprintf(want, sizeof want, "{\"name\":\"%s%s", names[i], end);
                if (strcmp(args, want)) continue;
                uint8_t *to = i == 0 ? b->hacks + FIGHTS : i == 1 ? b->hacks + ATTACK : b->voice;
                if (!to) return ASK_NOTHING;
                *(volatile uint8_t *)to = (uint8_t)(i == 0 ? !on : on);
                return ASK_DONE;
            }
        }
    }
    return ASK_NOTHING;
}
