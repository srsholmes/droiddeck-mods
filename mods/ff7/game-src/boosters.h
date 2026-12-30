// The boosters of FFNx, the game's graphics driver that 7th Heaven brings: speed, no random fights, attack by itself.
// No Windows calls in here, so test/boosters.c can run it on made-up memory. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
#pragma once
#include <stddef.h>
#include <stdint.h>

typedef struct {
    uint8_t *hacks; // FFNx's object "gamehacks"; NULL when not found
    uint8_t *voice; // its switch for spoken lines that go on alone; NULL when not found
} Boosters;

/// Looks for both in the loaded driver. `base` is the address the driver was loaded at, `image` where to read it.
/// Returns 0, and says why, unless exactly one object is used the way we know.
int boosters_find(uint8_t *image, uint32_t base, Boosters *out, const char **why);

/// The JSON fields of the topic. `keys`: the game's window is in front, so it can be sent a key.
size_t boosters_state(const Boosters *b, int keys, char *out, size_t cap);
#define BOOSTERS_OFF ",\"state\":\"off\",\"on\":[],\"can\":[]"

/// What a line of the page asks for. Only the exact lines the page kit writes count.
enum { ASK_NOTHING, ASK_DONE, ASK_SKIP_FILM, ASK_MUSIC, ASK_RESET };
/// Does what can be done by writing, and returns ASK_DONE; or returns the key to press. `line` ends with 0, without a newline.
int boosters_do(const Boosters *b, const char *line);
