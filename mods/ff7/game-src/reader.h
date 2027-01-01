// Turns the game's memory into the messages of src/protocol.ts. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
// No Windows calls in here, so test/harness.c can run it on made-up memory.
#pragma once
#include <stddef.h>
#include <stdint.h>

enum { T_HELLO, T_MODE, T_KERNEL, T_PARTY, T_VARS, T_FIELD, T_BATTLE, T_SCENE_A, T_SCENE_B, T_BOOSTERS, T_NAMES, T_COUNT };
extern const char *const TOPIC_NAMES[T_COUNT];

typedef struct {
    // Fixed addresses inside the exe: returns where that address is in this process.
    const uint8_t *(*fixed)(uint32_t address);
    // Anything behind a pointer: copies, or returns 0 when it cannot be read. Must never fault.
    int (*copy)(uint32_t address, void *out, size_t n);
    // The new state of a topic: the JSON fields after the envelope, without the closing brace.
    void (*publish)(int topic, const char *body, size_t n);
    void (*log)(const char *text);
} ReaderHost;

int reader_init(const ReaderHost *host); // 0 when out of memory
int reader_build_checks(void);           // how many of BUILD_CHECKS match
void reader_sample(uint32_t now_ms);     // call twice a second
