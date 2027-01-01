#include "pictures.h"

#include <stdlib.h>
#include <string.h>

// Unity's archive, version 17 (Unity 2018.4), without type descriptions: a head in big-endian numbers, the list of
// types, the list of objects, then the objects. Everything after the head is little-endian, as is this machine.
#define VERSION 17
#define TEXTURE 28
#define SCRIPT 114
#define PIECE (1 << 20)

struct reader {
    const uint8_t *at, *end;
    const uint8_t *start;
    int bad;
};
static const uint8_t *take(struct reader *r, size_t n) {
    static const uint8_t zero[64];
    if (r->bad || (size_t)(r->end - r->at) < n) {
        r->bad = 1;
        return zero;
    }
    r->at += n;
    return r->at - n;
}
static uint32_t u32(struct reader *r) {
    uint32_t value;
    memcpy(&value, take(r, 4), 4);
    return value;
}
static void align(struct reader *r) { take(r, (size_t)(-(r->at - r->start) & 3)); }
static uint32_t big(const uint8_t *p) { return (uint32_t)p[0] << 24 | (uint32_t)p[1] << 16 | (uint32_t)p[2] << 8 | p[3]; }

static uint32_t bytes_of(int width, int height, int format) {
    uint32_t blocks = (uint32_t)((width + 3) / 4) * (uint32_t)((height + 3) / 4);
    return blocks * (format == 10 ? 8 : 16);
}

// One Texture2D whose data lies in the .resS file. Returns 1 when it is one of the pictures and can be used.
static int texture(struct reader r, struct picture *list, int count) {
    uint32_t length = u32(&r);
    if (length == 0 || length >= NAME_MAX_) return 0;
    const char *name = (const char *)take(&r, length);
    struct picture *p = NULL;
    for (int i = 0; i < count && !r.bad; i++)
        if (!list[i].size && strlen(list[i].name) == length && !memcmp(list[i].name, name, length)) p = &list[i];
    if (!p) return 0;
    align(&r);
    take(&r, 8); // fallback format, downscale fallback
    uint32_t width = u32(&r), height = u32(&r);
    u32(&r); // size of the whole picture
    uint32_t format = u32(&r);
    take(&r, 4 + 4 + 4 + 4 + 4 + 24 + 4 + 4); // mips, two flags, priority, count, dimension, settings, light map, colour space
    if (u32(&r)) return 0;                    // the data is in the archive itself
    uint32_t at = u32(&r), size = u32(&r);
    if (r.bad || !width || !height || width > 8192 || height > 8192 || (format != 10 && format != 12)) return 0;
    if (size < bytes_of((int)width, (int)height, (int)format)) return 0;
    uint64_t from = at;
    uint32_t left = size;
    int w = (int)width, h = (int)height;
    while ((w > p->most || h > p->most) && w > 4 && h > 4) {
        uint32_t skip = bytes_of(w, h, (int)format);
        if (left < skip + bytes_of(w / 2, h / 2, (int)format)) break; // no smaller copies
        from += skip;
        left -= skip;
        w /= 2;
        h /= 2;
    }
    p->width = w, p->height = h, p->format = (int)format, p->at = from, p->size = bytes_of(w, h, (int)format);
    return 1;
}

int pictures_find(const struct store *assets, struct picture *list, int count, breather rest) {
    uint8_t head[20];
    if (!assets->read(assets->file, 0, head, sizeof head)) return -1;
    uint32_t size = big(head), data = big(head + 12);
    if (big(head + 8) != VERSION || head[16] || size < 64 || size > 16 << 20 || data > assets->size) return -1;
    uint8_t *meta = malloc(size);
    if (!meta) return -1;
    int found = -1;
    // Alignment counts from the start of the file, and the head is 20 bytes: a multiple of four.
    struct reader r = {meta, meta + size, meta, 0};
    if (!assets->read(assets->file, sizeof head, meta, size) ) goto done;
    while (!r.bad && *take(&r, 1)) {} // Unity's version as text
    u32(&r);                          // platform
    if (*take(&r, 1)) goto done;      // with type descriptions
    uint32_t types = u32(&r);
    if (r.bad || types > 2000) goto done;
    uint8_t is_texture[2000] = {0};
    for (uint32_t i = 0; i < types; i++) {
        uint32_t kind = u32(&r);
        take(&r, 3);
        if (kind == SCRIPT) take(&r, 16);
        take(&r, 16);
        is_texture[i] = kind == TEXTURE;
    }
    uint32_t objects = u32(&r);
    found = 0;
    for (uint32_t i = 0, seen = 0; i < objects && found < count; i++) {
        align(&r);
        take(&r, 8);
        uint32_t at = u32(&r), length = u32(&r), type = u32(&r);
        if (r.bad || type >= types) {
            found = -1;
            break;
        }
        if (!is_texture[type]) continue;
        uint8_t object[256];
        if (length > sizeof object) length = sizeof object;
        if (!assets->read(assets->file, (uint64_t)data + at, object, length)) continue;
        found += texture((struct reader){object, object + length, object, 0}, list, count);
        if (++seen % 32 == 0 && !rest()) {
            found = -1;
            break;
        }
    }
done:
    free(meta);
    return found;
}

static void set32(uint8_t *to, uint32_t value) { memcpy(to, &value, 4); }

int pictures_copy(const struct store *data, const struct store *out, const struct picture *list, int count, uint32_t stamp, breather rest) {
    uint8_t head[PICTURES_HEAD] = {0};
    if (!out->write(out->file, 0, head, sizeof head)) return 0; // from here on not complete
    uint8_t *piece = malloc(PIECE);
    if (!piece) return 0;
    uint32_t used = 0, entry_at = PICTURES_HEAD, at = 0;
    for (int i = 0; i < count; i++) used += list[i].size > 0;
    at = PICTURES_HEAD + used * PICTURES_ENTRY;
    int ok = used > 0;
    for (int i = 0; i < count && ok; i++) {
        const struct picture *p = &list[i];
        if (!p->size) continue;
        uint8_t entry[PICTURES_ENTRY] = {0};
        uint16_t sides[2] = {(uint16_t)p->width, (uint16_t)p->height};
        memcpy(entry, p->name, strlen(p->name));
        memcpy(entry + 40, sides, 4);
        set32(entry + 44, (uint32_t)p->format);
        set32(entry + 48, at);
        set32(entry + 52, p->size);
        ok = out->write(out->file, entry_at, entry, sizeof entry);
        entry_at += PICTURES_ENTRY;
        for (uint32_t done = 0; ok && done < p->size;) {
            uint32_t n = p->size - done < PIECE ? p->size - done : PIECE;
            ok = data->read(data->file, p->at + done, piece, n) && out->write(out->file, at, piece, n) && rest();
            done += n;
            at += n;
        }
    }
    free(piece);
    if (!ok) return 0;
    memcpy(head, "ORIPICT1", 8);
    set32(head + 8, stamp);
    set32(head + 12, used);
    set32(head + 16, at);
    return out->write(out->file, 0, head, sizeof head);
}

uint32_t pictures_stamp(uint32_t build, const struct picture *list, int count) {
    uint32_t hash = 2166136261u ^ build;
    for (int i = 0; i < count; i++) {
        for (const char *c = list[i].name; *c; c++) hash = (hash ^ (uint8_t)*c) * 16777619u;
        hash = (hash ^ (uint32_t)list[i].most) * 16777619u;
    }
    return hash;
}

int pictures_ready(const struct store *file, uint32_t stamp) {
    uint8_t head[PICTURES_HEAD];
    uint32_t was, size;
    if (file->size < sizeof head || !file->read(file->file, 0, head, sizeof head) || memcmp(head, "ORIPICT1", 8)) return 0;
    memcpy(&was, head + 8, 4);
    memcpy(&size, head + 16, 4);
    return was == stamp && size == file->size;
}
